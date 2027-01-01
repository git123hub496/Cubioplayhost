import type { Express, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { getChatDayStartIso } from '../src/services/chatReset.ts';
import { getTodayDailyDayKey } from './dailyMapGenerator.ts';

const AUTH_DOC_COLLECTION = 'cubio';
const AUTH_DOC_ID = 'monitor_cli_auth';
const CUBIO_BROADCAST_ROOM_ID = 'cubio_official_broadcast';

const MONITORED_COLLECTIONS = [
  'maps',
  'worlds',
  'addons',
  'plugins',
  'sound_tracks',
  'accounts',
  'profiles',
  'pet_wallets',
  'chat_rooms',
  'devices',
  'device_warnings',
  'cubio',
  'chat_meta',
  'feedback',
  'page_views',
  'page_view_meta',
] as const;

const MASKED_FIELDS = new Set([
  'passwordHash',
  'passcodeHash',
  'passcodeSalt',
  'tokenEntriesJson',
]);

const VALID_ID_RE = /^[a-zA-Z0-9_.:-]+$/;
const MAX_TOKENS = 20;

interface TokenEntry {
  id: string;
  label: string;
  hash: string;
  createdAt: string;
  lastUsedAt?: string;
}

interface StoredAuthRecord {
  passcodeSalt?: string;
  passcodeHash?: string;
  tokenEntriesJson?: string;
  updatedAt?: string;
  setupSource?: string;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const failedAuthAttempts = new Map<string, RateLimitBucket>();

function getClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = failedAuthAttempts.get(ip);
  if (!bucket || now > bucket.resetAt) {
    failedAuthAttempts.delete(ip);
    return false;
  }
  return bucket.count >= 8;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const bucket = failedAuthAttempts.get(ip);
  if (!bucket || now > bucket.resetAt) {
    failedAuthAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
}

function clearFailedAttempts(ip: string): void {
  failedAuthAttempts.delete(ip);
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 32).toString('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) {
    // Still burn equivalent work to reduce timing signal
    crypto.timingSafeEqual(aBuf, aBuf);
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function parseTokenEntries(raw?: string): TokenEntry[] {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TokenEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.hash === 'string' &&
        typeof item.label === 'string' &&
        typeof item.createdAt === 'string'
    );
  } catch {
    return [];
  }
}

async function readAuthRecord(db: Firestore): Promise<StoredAuthRecord> {
  try {
    const snap = await getDoc(doc(db, AUTH_DOC_COLLECTION, AUTH_DOC_ID));
    if (!snap.exists()) return {};
    return (snap.data() || {}) as StoredAuthRecord;
  } catch {
    return {};
  }
}

async function saveAuthRecord(db: Firestore, next: StoredAuthRecord): Promise<void> {
  const payload: StoredAuthRecord = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(db, AUTH_DOC_COLLECTION, AUTH_DOC_ID), payload, { merge: true });
}

function getEnvPasscode(): string {
  return String(process.env.MONITOR_CLI_PASSCODE || '').trim();
}

async function verifyDownloadPasscode(
  db: Firestore,
  candidate: string
): Promise<{ ok: boolean; configured: boolean; source: 'env' | 'stored' | 'none' }> {
  const cleanCandidate = String(candidate || '').trim();
  const envPass = getEnvPasscode();
  if (envPass) {
    return {
      ok: Boolean(cleanCandidate) && timingSafeTextEqual(cleanCandidate, envPass),
      configured: true,
      source: 'env',
    };
  }
  const record = await readAuthRecord(db);
  if (record.passcodeSalt && record.passcodeHash) {
    const computed = hashPasscode(cleanCandidate, record.passcodeSalt);
    return {
      ok: Boolean(cleanCandidate) && timingSafeHexEqual(computed, record.passcodeHash),
      configured: true,
      source: 'stored',
    };
  }
  return { ok: false, configured: false, source: 'none' };
}

function resolveRequestOrigin(req: Request): string {
  const envUrl = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\/[^/\s]+/i.test(envUrl) && envUrl !== 'MY_APP_URL') {
    return envUrl;
  }
  const fwdHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = fwdHost || String(req.headers.host || 'localhost:3000').trim();
  const cleanHost = host.replace(/[^a-zA-Z0-9.:-]/g, '');
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleanHost);
  const proto = fwdProto === 'https' || fwdProto === 'http' ? fwdProto : isLocal ? 'http' : 'https';
  return `${proto}://${cleanHost}`;
}

function maskRecord(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (MASKED_FIELDS.has(k)) {
      out[k] = '[hidden]';
    } else {
      out[k] = v;
    }
  }
  return out;
}

function approxBytesOf(data: unknown): number {
  try {
    return JSON.stringify(data).length;
  } catch {
    return 0;
  }
}

async function computeLiveStats(db: Firestore) {
  const collections: Array<{ name: string; docs: number; approxBytes: number }> = [];
  let totalDocs = 0;
  let totalApproxBytes = 0;

  await Promise.all(
    MONITORED_COLLECTIONS.map(async (name) => {
      try {
        const snap = await getDocs(query(collection(db, name), limit(400)));
        let approxBytes = 0;
        snap.forEach((d) => {
          approxBytes += approxBytesOf(d.data());
        });
        collections.push({ name, docs: snap.size, approxBytes });
      } catch {
        collections.push({ name, docs: 0, approxBytes: 0 });
      }
    })
  );

  collections.sort((a, b) => b.approxBytes - a.approxBytes);
  for (const c of collections) {
    totalDocs += c.docs;
    totalApproxBytes += c.approxBytes;
  }

  let chatMessagesToday = 0;
  const dayStartIso = getChatDayStartIso();
  try {
    const roomsSnap = await getDocs(query(collection(db, 'chat_rooms'), limit(60)));
    await Promise.all(
      roomsSnap.docs.map(async (roomDoc) => {
        if (roomDoc.id === CUBIO_BROADCAST_ROOM_ID) return;
        try {
          const cnt = await getCountFromServer(
            query(
              collection(db, 'chat_rooms', roomDoc.id, 'messages'),
              where('createdAt', '>=', dayStartIso)
            )
          );
          chatMessagesToday += cnt.data().count;
        } catch {
          // Ignore individual room errors
        }
      })
    );
  } catch {
    // Non-fatal
  }

  let activeDevices10m = 0;
  let totalDevices = 0;
  try {
    const devSnap = await getDocs(query(collection(db, 'devices'), limit(200)));
    totalDevices = devSnap.size;
    const cutoff = Date.now() - 10 * 60 * 1000;
    devSnap.forEach((d) => {
      const lastSeen = String(d.data()?.lastSeen || '');
      const ms = Date.parse(lastSeen);
      if (Number.isFinite(ms) && ms >= cutoff) {
        activeDevices10m += 1;
      }
    });
  } catch {
    // Non-fatal
  }

  let announcementsCount = 0;
  let latestAnnouncement: { text: string; createdAt: string } | null = null;
  try {
    const annSnap = await getDocs(
      query(
        collection(db, 'chat_rooms', CUBIO_BROADCAST_ROOM_ID, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(50)
      )
    );
    announcementsCount = annSnap.size;
    const first = annSnap.docs[0]?.data();
    if (first) {
      latestAnnouncement = {
        text: String(first.text || ''),
        createdAt: String(first.createdAt || ''),
      };
    }
  } catch {
    // Non-fatal
  }

  let dailyMap: {
    dayKey: string;
    title: string;
    aiVerified: boolean;
    aiBeatable: boolean;
    aiClearCount: number;
    aiAgentCount: number;
    aiBestTimeMs: number | null;
  } | null = null;
  try {
    const todayKey = getTodayDailyDayKey();
    const dSnap = await getDoc(doc(db, 'daily_maps', todayKey));
    if (dSnap.exists()) {
      const dd = dSnap.data() || {};
      const ver = (dd.aiVerification || {}) as Record<string, unknown>;
      dailyMap = {
        dayKey: todayKey,
        title: String(dd.title || 'Daily Cloud Map'),
        aiVerified: Boolean(ver.testedAt || dd.aiTested),
        aiBeatable: Boolean(ver.beatable),
        aiClearCount: Number(ver.clearCount || 0),
        aiAgentCount: Number(ver.agentCount || 20),
        aiBestTimeMs: typeof ver.bestClearTimeMs === 'number' ? ver.bestClearTimeMs : null,
      };
    }
  } catch {
    // Non-fatal
  }

  const countOf = (colName: string) => collections.find((c) => c.name === colName)?.docs || 0;

  return {
    generatedAt: new Date().toISOString(),
    totalDocs,
    totalApproxBytes,
    chatMessagesToday,
    accounts: countOf('accounts'),
    profiles: countOf('profiles'),
    maps: countOf('maps'),
    worlds: countOf('worlds'),
    addons: countOf('addons'),
    feedback: countOf('feedback'),
    warnings: countOf('device_warnings'),
    pageViews: countOf('page_views'),
    totalDevices,
    activeDevices10m,
    announcementsCount,
    latestAnnouncement,
    dailyMap,
    collections,
  };
}

function buildPythonCliSource(): string {
  return String.raw`#!/usr/bin/env python3
"""
cubio-monitor — Command-line Monitor & Official Announcement Studio for Cubio.
Zero external dependencies (Python 3 standard library only).
"""

import json
import os
import select
import shutil
import sys
import textwrap
import time
import urllib.error
import urllib.parse
import urllib.request

try:
    import termios
    import tty
    HAS_TERMIOS = True
except ImportError:
    HAS_TERMIOS = False

CONFIG_PATH = os.path.expanduser("~/.config/cubio-monitor/config.json")

# Pure flat orange ANSI palette (no gradients, no emojis)
RST = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
ORG = "\033[38;5;208m"       # Pure Cubio Orange
ORG_LT = "\033[38;5;215m"    # Light Orange
ORG_DK = "\033[38;5;166m"    # Deep Orange
ORG_BG = "\033[48;5;208;38;5;232m"
ORG_DK_BG = "\033[48;5;166;38;5;230m"
INK = "\033[38;5;230m"
MUTED = "\033[38;5;246m"
ERR = "\033[38;5;196m"
OK = "\033[38;5;214m"


def load_config():
    if not os.path.exists(CONFIG_PATH):
        print(f"{ERR}Config not found at {CONFIG_PATH}. Re-run the installer.{RST}")
        sys.exit(1)
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def api_request(method, path, payload=None):
    cfg = load_config()
    base = cfg["serverUrl"].rstrip("/")
    url = f"{base}{path}"
    data = None
    headers = {
        "Authorization": f"Bearer {cfg['token']}",
        "User-Agent": "cubio-monitor-cli/8.1",
        "Accept": "application/json",
    }
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            err_msg = json.loads(raw).get("error", raw)
        except Exception:
            err_msg = raw or f"HTTP {e.code}"
        if e.code == 401:
            print(f"{ERR}Unauthorized: token was revoked or invalid. Download a fresh installer from /monitor.{RST}")
        else:
            print(f"{ERR}Request failed ({e.code}): {err_msg}{RST}")
        sys.exit(1)
    except urllib.error.URLError as e:
        print(f"{ERR}Could not reach {base}: {e.reason}{RST}")
        sys.exit(1)


def term_width():
    return max(60, min(110, shutil.get_terminal_size((84, 24)).columns))


def clear_screen():
    sys.stdout.write("\033[2J\033[H")
    sys.stdout.flush()


def fmt_bytes(b):
    b = float(b or 0)
    for unit in ("B", "KB", "MB", "GB"):
        if b < 1024 or unit == "GB":
            return f"{b:.0f} {unit}" if unit == "B" else f"{b:.1f} {unit}"
        b /= 1024.0
    return f"{b:.1f} GB"


def draw_box(title, lines, width=None):
    w = width or term_width()
    inner = w - 4
    title_txt = f" {title} "
    pad = max(0, w - 2 - len(title_txt) - 2)
    print(f"{ORG}+--{BOLD}{ORG_LT}{title_txt}{RST}{ORG}{'-' * pad}+{RST}")
    for line in lines:
        print(f"{ORG}|{RST} {line}")
    print(f"{ORG}+{'-' * (w - 2)}+{RST}")


def banner():
    w = term_width()
    print(f"{ORG_BG}{BOLD}{' CUBIO MONITOR // COMMAND CONSOLE '.center(w)}{RST}")
    print(f"{ORG_DK}{'-' * w}{RST}")


def render_stats_view(data, live_mode=False):
    w = term_width()
    if live_mode:
        clear_screen()
    banner()
    gen = data.get("generatedAt", "")
    sub = f"Synced: {gen}   |   Server: {load_config().get('serverUrl', '')}"
    print(f"{MUTED}{sub[:w]}{RST}\n")

    cards = [
        ("TOTAL DOCS", f"{data.get('totalDocs', 0):,}"),
        ("EST. SIZE", fmt_bytes(data.get("totalApproxBytes", 0))),
        ("CHAT TODAY", f"{data.get('chatMessagesToday', 0):,}"),
        ("DEVICES (10m)", f"{data.get('activeDevices10m', 0)}/{data.get('totalDevices', 0)}"),
        ("ACCOUNTS", f"{data.get('accounts', 0):,}"),
        ("MAPS", f"{data.get('maps', 0):,}"),
        ("WORLDS", f"{data.get('worlds', 0):,}"),
        ("FEEDBACK", f"{data.get('feedback', 0):,}"),
        ("WARNINGS", f"{data.get('warnings', 0):,}"),
        ("BROADCASTS", f"{data.get('announcementsCount', 0):,}"),
    ]

    cols = 5 if w >= 88 else 2
    cell_w = max(14, (w - (cols + 1)) // cols)
    for i in range(0, len(cards), cols):
        row = cards[i:i + cols]
        top = "".join([f"{ORG}+{'-' * cell_w}" for _ in row]) + f"+{RST}"
        lbl = "".join([f"{ORG}|{RST} {ORG_LT}{k.ljust(cell_w - 2)[:cell_w - 2]}{RST} " for k, _ in row]) + f"{ORG}|{RST}"
        val = "".join([f"{ORG}|{RST} {BOLD}{INK}{v.ljust(cell_w - 2)[:cell_w - 2]}{RST} " for _, v in row]) + f"{ORG}|{RST}"
        bot = "".join([f"{ORG}+{'-' * cell_w}" for _ in row]) + f"+{RST}"
        print(top)
        print(lbl)
        print(val)
        print(bot)

    dm = data.get("dailyMap")
    print()
    if dm:
        status = "BEATABLE" if dm.get("aiBeatable") else ("NOT TESTED" if not dm.get("aiVerified") else "NEEDS RE-TEST")
        best = f"{dm['aiBestTimeMs'] / 1000:.2f}s" if dm.get("aiBestTimeMs") else "n/a"
        draw_box(
            "DAILY CLOUD MAP (20-CUBIO AI TEST)",
            [
                f"{BOLD}{INK}{dm.get('title', 'Daily Map')}{RST}  ({dm.get('dayKey', '')})",
                f"Status: {ORG_BG} {status} {RST}   Clears: {ORG_LT}{dm.get('aiClearCount', 0)}/{dm.get('aiAgentCount', 20)}{RST}   Best AI Time: {ORG_LT}{best}{RST}",
            ],
            w,
        )

    latest = data.get("latestAnnouncement")
    if latest and latest.get("text"):
        print()
        wrapped = textwrap.wrap(latest["text"], width=max(30, w - 6))[:3]
        lines = [f"{INK}{ln}{RST}" for ln in wrapped]
        lines.append(f"{MUTED}Posted: {latest.get('createdAt', '')}{RST}")
        draw_box("LATEST CUBIO ANNOUNCEMENT", lines, w)

    print()
    col_items = data.get("collections", [])[:10]
    max_bytes = max([c.get("approxBytes", 0) for c in col_items] + [1])
    bar_max = max(12, w - 38)
    lines = []
    for c in col_items:
        name = c.get("name", "").ljust(16)[:16]
        b = c.get("approxBytes", 0)
        filled = int((b / max_bytes) * bar_max)
        bar = f"{ORG}{'#' * filled}{MUTED}{'.' * (bar_max - filled)}{RST}"
        info = f"{c.get('docs', 0):>4} docs  {fmt_bytes(b):>8}"
        lines.append(f"{INK}{name}{RST} [{bar}] {ORG_LT}{info}{RST}")
    draw_box("TOP COLLECTIONS", lines, w)

    if live_mode:
        print(f"\n{ORG_DK_BG}{BOLD} KEYS {RST} {INK}[r]{RST} Refresh now   {INK}[a]{RST} Send Announcement   {INK}[q]{RST} Quit live view   {MUTED}(auto-refresh every 3s){RST}")


def read_key_with_timeout(timeout_sec):
    if not HAS_TERMIOS or not sys.stdin.isatty():
        time.sleep(timeout_sec)
        return None
    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    try:
        tty.setcbreak(fd)
        rlist, _, _ = select.select([sys.stdin], [], [], timeout_sec)
        if rlist:
            return sys.stdin.read(1).lower()
        return None
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)


def cmd_live():
    try:
        while True:
            data = api_request("GET", "/api/monitor-cli/stats")
            render_stats_view(data, live_mode=True)
            ch = read_key_with_timeout(3.0)
            if ch == "q":
                print(f"\n{ORG}Exited live monitor.{RST}")
                return
            if ch == "a":
                cmd_announce(None, None)
                input(f"\n{MUTED}Press Enter to return to live view...{RST}")
    except KeyboardInterrupt:
        print(f"\n{ORG}Exited live monitor.{RST}")


def cmd_stats(as_json=False):
    data = api_request("GET", "/api/monitor-cli/stats")
    if as_json:
        print(json.dumps(data, indent=2))
    else:
        render_stats_view(data, live_mode=False)


def print_announcement_banner():
    art = [
        "  ____ _   _ ____ ___ ___    ____  ____   ___    _    ____   ____    _    ____ _____ ",
        " / ___| | | | __ )_ _/ _ \\  | __ )|  _ \\ / _ \\  / \\  |  _ \\ / ___|  / \\  / ___|_   _|",
        "| |   | | | |  _ \\| | | | | |  _ \\| |_) | | | |/ _ \\ | | | | |     / _ \\ \\___ \\ | |  ",
        "| |___| |_| | |_) | | |_| | | |_) |  _ <| |_| / ___ \\| |_| | |___ / ___ \\ ___) || |  ",
        " \\____|\\___/|____/___\\___/  |____/|_| \\_\\\\___/_/   \\_\\____/ \\____/_/   \\_\\____/ |_|  ",
    ]
    for line in art:
        print(f"{ORG}{BOLD}{line[:term_width()]}{RST}")
    print()


def preview_announcement_box(message, map_id=None):
    w = min(78, term_width())
    inner = w - 6
    lines = [
        f"{ORG_BG}{BOLD} OFFICIAL CUBIO ANNOUNCEMENT {RST}  {MUTED}-> All Users (Replies OFF){RST}",
        "",
    ]
    for ln in textwrap.wrap(message, width=max(24, inner)) or [""]:
        lines.append(f"{BOLD}{INK}{ln}{RST}")
    if map_id:
        lines.append("")
        lines.append(f"{ORG_LT}Attached Map Code: {BOLD}{map_id}{RST}")
    draw_box("BROADCAST PREVIEW", lines, w)


def cmd_announce(text_arg=None, map_id=None):
    clear_screen() if sys.stdout.isatty() and text_arg is None else None
    print_announcement_banner()
    message = (text_arg or "").strip()
    if not message:
        print(f"{INK}Write your official announcement from {BOLD}{ORG}Cubio{RST}{INK} (max 500 chars, empty to cancel):{RST}")
        try:
            message = input(f"{ORG}> {RST}").strip()
        except (KeyboardInterrupt, EOFError):
            print(f"\n{MUTED}Cancelled.{RST}")
            return
        if not message:
            print(f"{MUTED}Cancelled.{RST}")
            return
        if map_id is None:
            try:
                m_in = input(f"{MUTED}Optional map code to attach (Enter to skip): {RST}").strip()
                map_id = m_in or None
            except (KeyboardInterrupt, EOFError):
                map_id = None

    if len(message) > 500:
        print(f"{ERR}Message is {len(message)} chars (max 500). Truncate and try again.{RST}")
        return

    print()
    preview_announcement_box(message, map_id)
    print(f"{MUTED}Length: {len(message)}/500 characters   |   Channel: Cubio Announcements (Permanent){RST}\n")

    if text_arg is None:
        confirm = input(f"{ORG_BG}{BOLD} SEND TO ALL USERS? {RST} Type {BOLD}yes{RST} to broadcast: ").strip().lower()
        if confirm not in ("y", "yes"):
            print(f"{MUTED}Broadcast cancelled.{RST}")
            return

    frames = ["[####................]", "[########............]", "[############........]", "[################....]", "[####################]"]
    for i, fr in enumerate(frames):
        sys.stdout.write(f"\r{ORG}Broadcasting {fr} {int((i + 1) * 20)}%{RST}")
        sys.stdout.flush()
        time.sleep(0.08)

    res = api_request("POST", "/api/monitor-cli/announce", {"text": message, "mapId": map_id or ""})
    sys.stdout.write("\r" + " " * 60 + "\r")
    print(f"{OK}{BOLD}ANNOUNCEMENT DELIVERED TO ALL USERS{RST}")
    print(f"{MUTED}Message ID: {res.get('id', '')}   |   Sent: {res.get('createdAt', '')}{RST}")


def cmd_announcements():
    res = api_request("GET", "/api/monitor-cli/announcements?limit=25")
    items = res.get("items", [])
    banner()
    print(f"{BOLD}{ORG_LT}Official Cubio Announcements ({len(items)}){RST}\n")
    if not items:
        print(f"{MUTED}No announcements yet.{RST}")
        return
    for it in items:
        lines = [f"{INK}{ln}{RST}" for ln in textwrap.wrap(it.get("text", ""), width=max(24, term_width() - 6))]
        if it.get("mapId"):
            lines.append(f"{ORG_LT}Map: {it.get('mapId')} ({it.get('mapTitle', '')}){RST}")
        lines.append(f"{MUTED}ID: {it.get('id')}   |   {it.get('createdAt')}{RST}")
        draw_box("CUBIO BROADCAST", lines)


def cmd_warn(args):
    target_mode = "all"
    target_value = ""
    severity = "warning"
    msg_parts = []
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--all":
            target_mode = "all"
        elif a == "--user" and i + 1 < len(args):
            target_mode = "user"
            target_value = args[i + 1]
            i += 1
        elif a == "--device" and i + 1 < len(args):
            target_mode = "device"
            target_value = args[i + 1]
            i += 1
        elif a == "--severity" and i + 1 < len(args):
            severity = args[i + 1]
            i += 1
        else:
            msg_parts.append(a)
        i += 1
    message = " ".join(msg_parts).strip()
    if not message:
        target_mode = input(f"{ORG}Target (all / user / device) [all]: {RST}").strip().lower() or "all"
        if target_mode in ("user", "device"):
            target_value = input(f"{ORG}Target {target_mode}: {RST}").strip()
        severity = input(f"{ORG}Severity (notice / warning / final) [warning]: {RST}").strip().lower() or "warning"
        message = input(f"{ORG}Warning message: {RST}").strip()
    if not message:
        print(f"{MUTED}Cancelled.{RST}")
        return
    res = api_request("POST", "/api/monitor-cli/warn", {
        "mode": target_mode,
        "targetValue": target_value,
        "severity": severity,
        "message": message,
    })
    print(f"{OK}{BOLD}Warning sent.{RST} ID: {res.get('id', '')} -> {res.get('targetLabel', '')}")


def cmd_warnings():
    res = api_request("GET", "/api/monitor-cli/warnings?limit=30")
    items = res.get("items", [])
    banner()
    print(f"{BOLD}{ORG_LT}Recent Warnings ({len(items)}){RST}\n")
    for w in items:
        print(f"{ORG}[{w.get('severity', '').upper()}]{RST} {BOLD}{INK}{w.get('targetLabel', '')}{RST}  {MUTED}({w.get('id')}, {w.get('createdAt')}){RST}")
        print(f"  {INK}{w.get('message', '')}{RST}\n")


def cmd_warn_delete(warn_id):
    api_request("DELETE", f"/api/monitor-cli/warnings/{urllib.parse.quote(warn_id)}")
    print(f"{OK}Deleted warning {warn_id}.{RST}")


def cmd_feedback(limit_n=25):
    res = api_request("GET", f"/api/monitor-cli/feedback?limit={int(limit_n)}")
    items = res.get("items", [])
    banner()
    print(f"{BOLD}{ORG_LT}Player Feedback ({len(items)}){RST}\n")
    for f in items:
        subj = f" | {f.get('subject')}" if f.get("subject") else ""
        print(f"{ORG_BG} {f.get('category', 'feedback').upper()} {RST} {BOLD}{INK}{f.get('senderName', 'Player')}{RST}{MUTED}{subj} ({f.get('id')}){RST}")
        for ln in textwrap.wrap(f.get("message", ""), width=max(30, term_width() - 4)):
            print(f"  {INK}{ln}{RST}")
        print(f"  {MUTED}{f.get('createdAt', '')}{RST}\n")


def cmd_feedback_delete(fid):
    api_request("DELETE", f"/api/monitor-cli/feedback/{urllib.parse.quote(fid)}")
    print(f"{OK}Deleted feedback {fid}.{RST}")


def cmd_accounts(search=""):
    q = urllib.parse.quote(search)
    res = api_request("GET", f"/api/monitor-cli/accounts?q={q}")
    items = res.get("items", [])
    banner()
    print(f"{BOLD}{ORG_LT}Accounts ({len(items)}){RST}\n")
    print(f"{ORG}{'USERNAME'.ljust(22)} {'COINS'.rjust(9)} {'PETS'.rjust(5)} {'MAPS'.rjust(5)} {'WORLDS'.rjust(6)}  {'PROFILE ID'}{RST}")
    print(f"{ORG_DK}{'-' * term_width()}{RST}")
    for a in items[:60]:
        print(f"{INK}{str(a.get('username','')).ljust(22)[:22]} {str(a.get('coins',0)).rjust(9)} {str(a.get('petsCount',0)).rjust(5)} {str(a.get('mapsCount',0)).rjust(5)} {str(a.get('worldsCount',0)).rjust(6)}  {MUTED}{a.get('profileId','')}{RST}")


def cmd_maps(search=""):
    q = urllib.parse.quote(search)
    res = api_request("GET", f"/api/monitor-cli/maps?q={q}")
    items = res.get("items", [])
    banner()
    print(f"{BOLD}{ORG_LT}Maps & Records ({len(items)}){RST}\n")
    print(f"{ORG}{'ID'.ljust(14)} {'TITLE'.ljust(24)} {'AUTHOR'.ljust(14)} {'LIKES'.rjust(5)} {'WR HOLDER'}{RST}")
    print(f"{ORG_DK}{'-' * term_width()}{RST}")
    for m in items[:60]:
        wr = m.get("worldRecordHolderName") or "-"
        if m.get("worldRecordTimeMs"):
            wr = f"{wr} ({m['worldRecordTimeMs']/1000:.2f}s)"
        print(f"{ORG_LT}{str(m.get('id','')).ljust(14)[:14]}{RST} {INK}{str(m.get('title','')).ljust(24)[:24]} {str(m.get('authorName','')).ljust(14)[:14]} {str(m.get('likesCount',0)).rjust(5)} {MUTED}{wr}{RST}")


def cmd_transfer(kind, item_id, new_owner):
    res = api_request("POST", "/api/monitor-cli/transfer", {
        "kind": kind,
        "itemId": item_id,
        "newOwner": new_owner,
    })
    print(f"{OK}Transferred {kind} {item_id} to {res.get('ownerName', new_owner)}.{RST}")


def cmd_devices():
    res = api_request("GET", "/api/monitor-cli/devices?limit=50")
    items = res.get("items", [])
    banner()
    print(f"{BOLD}{ORG_LT}Recent Devices ({len(items)}){RST}\n")
    for d in items:
        print(f"{ORG_LT}{d.get('username','?').ljust(18)}{RST} {MUTED}{d.get('id','').ljust(20)}{RST} {INK}{d.get('lastSeen','')}{RST}")
        print(f"  {MUTED}{str(d.get('platform',''))[:term_width() - 4]}{RST}")


def cmd_read(col, doc_id):
    res = api_request("GET", f"/api/monitor-cli/doc/{urllib.parse.quote(col)}/{urllib.parse.quote(doc_id)}")
    print(json.dumps(res, indent=2))


def cmd_daily():
    data = api_request("GET", "/api/monitor-cli/stats")
    dm = data.get("dailyMap")
    banner()
    if not dm:
        print(f"{MUTED}No Daily Cloud Map record found for today.{RST}")
        return
    best_str = f"{dm['aiBestTimeMs']/1000:.2f}s" if dm.get("aiBestTimeMs") else "n/a"
    draw_box("DAILY CLOUD MAP STATUS", [
        f"Day Key: {ORG_LT}{dm.get('dayKey')}{RST}",
        f"Title:   {BOLD}{INK}{dm.get('title')}{RST}",
        f"Tested:  {ORG_LT}{dm.get('aiVerified')}{RST}",
        f"Beatable:{ORG_LT} {dm.get('aiBeatable')}{RST}",
        f"Clears:  {ORG_LT}{dm.get('aiClearCount')}/{dm.get('aiAgentCount')} Cubio.AI bots{RST}",
        f"Best:    {ORG_LT}{best_str}{RST}",
    ])


def cmd_status():
    res = api_request("GET", "/api/monitor-cli/ping")
    cfg = load_config()
    print(f"{OK}{BOLD}Connected.{RST} Server: {cfg.get('serverUrl')}   |   Time: {res.get('now')}   |   Version: {res.get('version')}")


def cmd_config():
    cfg = load_config()
    tok = cfg.get("token", "")
    masked = (tok[:6] + "..." + tok[-4:]) if len(tok) > 12 else "[set]"
    print(f"Config Path: {CONFIG_PATH}")
    print(f"Server URL:  {cfg.get('serverUrl')}")
    print(f"Token:       {masked}")


def cmd_uninstall():
    ans = input(f"{ORG}Remove cubio-monitor and local config? (yes/no): {RST}").strip().lower()
    if ans not in ("y", "yes"):
        print(f"{MUTED}Cancelled.{RST}")
        return
    bin_path = os.path.realpath(__file__)
    if os.path.exists(CONFIG_PATH):
        os.remove(CONFIG_PATH)
    cfg_dir = os.path.dirname(CONFIG_PATH)
    if os.path.isdir(cfg_dir) and not os.listdir(cfg_dir):
        os.rmdir(cfg_dir)
    if os.path.exists(bin_path):
        os.remove(bin_path)
    print(f"{OK}cubio-monitor uninstalled.{RST}")


def print_help():
    banner()
    cmds = [
        ("cubio-monitor", "Open interactive orange Monitor console"),
        ("cubio-monitor live", "Real-time live stats dashboard (auto-refresh)"),
        ("cubio-monitor stats [--json]", "Show one-shot stats snapshot"),
        ("cubio-monitor announce [msg] [--map ID]", "Broadcast official Cubio announcement"),
        ("cubio-monitor announcements", "List recent Cubio announcements"),
        ("cubio-monitor warn [--all|--user U|--device D] [--severity S] msg", "Send warning"),
        ("cubio-monitor warnings", "List recent warnings"),
        ("cubio-monitor warn-delete <id>", "Delete / recall a warning"),
        ("cubio-monitor feedback [--limit N]", "View player feedback"),
        ("cubio-monitor feedback-delete <id>", "Delete a feedback entry"),
        ("cubio-monitor accounts [search]", "List or search player accounts"),
        ("cubio-monitor maps [search]", "List or search maps and world records"),
        ("cubio-monitor transfer <map|world> <id> <user>", "Transfer ownership"),
        ("cubio-monitor devices", "List recently active devices"),
        ("cubio-monitor daily", "Check today's Daily Cloud Map & 20-Cubio AI test"),
        ("cubio-monitor read <collection> <docId>", "Inspect a document (secrets masked)"),
        ("cubio-monitor status", "Check connection and token validity"),
        ("cubio-monitor config", "Show local config path and server URL"),
        ("cubio-monitor uninstall", "Remove cubio-monitor from this computer"),
    ]
    for c, desc in cmds:
        print(f"  {ORG_LT}{c.ljust(48)}{RST} {INK}{desc}{RST}")


def cmd_menu():
    while True:
        clear_screen()
        banner()
        options = [
            ("1", "Live Stats Dashboard (auto-refresh)"),
            ("2", "Send Cubio Announcement (all users)"),
            ("3", "View Recent Announcements"),
            ("4", "Send Warning to Player / Device / All"),
            ("5", "View Recent Warnings"),
            ("6", "View Player Feedback"),
            ("7", "Search Accounts"),
            ("8", "Search Maps & World Records"),
            ("9", "Transfer Map or World"),
            ("10", "View Active Devices"),
            ("11", "Daily Cloud Map AI Status"),
            ("q", "Quit"),
        ]
        draw_box("SELECT ACTION", [f"{ORG_BG} {k:>2} {RST}  {INK}{lbl}{RST}" for k, lbl in options], min(68, term_width()))
        try:
            choice = input(f"\n{ORG}cubio-monitor> {RST}").strip().lower()
        except (KeyboardInterrupt, EOFError):
            print()
            return
        if choice in ("q", "quit", "exit"):
            return
        elif choice == "1":
            cmd_live()
        elif choice == "2":
            cmd_announce(None, None)
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "3":
            cmd_announcements()
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "4":
            cmd_warn([])
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "5":
            cmd_warnings()
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "6":
            cmd_feedback(25)
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "7":
            q = input(f"{ORG}Search (Enter for all): {RST}").strip()
            cmd_accounts(q)
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "8":
            q = input(f"{ORG}Search (Enter for all): {RST}").strip()
            cmd_maps(q)
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "9":
            k = input(f"{ORG}Kind (map/world): {RST}").strip().lower()
            iid = input(f"{ORG}Item ID: {RST}").strip()
            owner = input(f"{ORG}New owner username: {RST}").strip()
            if k in ("map", "world") and iid and owner:
                cmd_transfer(k, iid, owner)
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "10":
            cmd_devices()
            input(f"\n{MUTED}Press Enter to continue...{RST}")
        elif choice == "11":
            cmd_daily()
            input(f"\n{MUTED}Press Enter to continue...{RST}")


def main():
    args = sys.argv[1:]
    if not args or args[0] == "menu":
        cmd_menu()
        return
    sub = args[0].lower()
    rest = args[1:]
    if sub in ("help", "-h", "--help"):
        print_help()
    elif sub == "live":
        cmd_live()
    elif sub == "stats":
        cmd_stats("--json" in rest)
    elif sub == "announce":
        map_id = None
        msg_parts = []
        i = 0
        while i < len(rest):
            if rest[i] == "--map" and i + 1 < len(rest):
                map_id = rest[i + 1]
                i += 1
            else:
                msg_parts.append(rest[i])
            i += 1
        cmd_announce(" ".join(msg_parts).strip() or None, map_id)
    elif sub == "announcements":
        cmd_announcements()
    elif sub == "warn":
        cmd_warn(rest)
    elif sub == "warnings":
        cmd_warnings()
    elif sub == "warn-delete" and rest:
        cmd_warn_delete(rest[0])
    elif sub == "feedback":
        lim = 25
        if "--limit" in rest:
            idx = rest.index("--limit")
            if idx + 1 < len(rest):
                try:
                    lim = int(rest[idx + 1])
                except ValueError:
                    lim = 25
        cmd_feedback(lim)
    elif sub == "feedback-delete" and rest:
        cmd_feedback_delete(rest[0])
    elif sub == "accounts":
        cmd_accounts(" ".join(rest))
    elif sub == "maps":
        cmd_maps(" ".join(rest))
    elif sub == "transfer" and len(rest) >= 3:
        cmd_transfer(rest[0].lower(), rest[1], rest[2])
    elif sub == "devices":
        cmd_devices()
    elif sub == "read" and len(rest) >= 2:
        cmd_read(rest[0], rest[1])
    elif sub == "daily":
        cmd_daily()
    elif sub == "status":
        cmd_status()
    elif sub == "config":
        cmd_config()
    elif sub == "uninstall":
        cmd_uninstall()
    else:
        print(f"{ERR}Unknown command: {sub}{RST}\n")
        print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
`;
}

function buildInstallerScript(serverUrl: string, token: string): string {
  const cliSource = buildPythonCliSource();
  const configJson = JSON.stringify({ serverUrl, token }, null, 2);

  return `#!/usr/bin/env bash
set -euo pipefail

ORANGE='\\033[38;5;208m'
LIGHT='\\033[38;5;215m'
BOLD='\\033[1m'
RESET='\\033[0m'

echo -e "\${ORANGE}\${BOLD}+----------------------------------------------------+\${RESET}"
echo -e "\${ORANGE}\${BOLD}|     CUBIO MONITOR LINUX CLI INSTALLER (v8.1)       |\${RESET}"
echo -e "\${ORANGE}\${BOLD}+----------------------------------------------------+\${RESET}"

if ! command -v python3 >/dev/null 2>&1; then
  echo -e "\${ORANGE}Error:\${RESET} python3 is required. Install it with your package manager (e.g. sudo apt install python3)."
  exit 1
fi

CONFIG_DIR="\${HOME}/.config/cubio-monitor"
mkdir -p "\${CONFIG_DIR}"
chmod 700 "\${CONFIG_DIR}"

cat > "\${CONFIG_DIR}/config.json" <<'__CUBIO_CONFIG_EOF__'
${configJson}
__CUBIO_CONFIG_EOF__
chmod 600 "\${CONFIG_DIR}/config.json"

INSTALL_DIR="/usr/local/bin"
if [ ! -w "\${INSTALL_DIR}" ]; then
  INSTALL_DIR="\${HOME}/.local/bin"
  mkdir -p "\${INSTALL_DIR}"
fi

TARGET="\${INSTALL_DIR}/cubio-monitor"
cat > "\${TARGET}" <<'__CUBIO_CLI_EOF__'
${cliSource}
__CUBIO_CLI_EOF__
chmod 755 "\${TARGET}"

if [[ ":\${PATH}:" != *":\${INSTALL_DIR}:"* ]]; then
  EXPORT_LINE="export PATH=\\"\\$HOME/.local/bin:\\$PATH\\""
  for RC in "\${HOME}/.bashrc" "\${HOME}/.zshrc"; do
    if [ -f "\${RC}" ] && ! grep -q ".local/bin" "\${RC}" 2>/dev/null; then
      printf '\\n%s\\n' "\${EXPORT_LINE}" >> "\${RC}"
    fi
  done
  echo -e "\${LIGHT}Added \${INSTALL_DIR} to your shell PATH. Restart your terminal or run: export PATH=\\"\${INSTALL_DIR}:\\$PATH\\"\${RESET}"
fi

echo ""
echo -e "\${ORANGE}\${BOLD}Installed cubio-monitor to \${TARGET}\${RESET}"
echo -e "No sign-in required. Your access token is stored safely in \${CONFIG_DIR}/config.json (chmod 600)."
echo ""
echo -e "\${LIGHT}Try these commands right now:\${RESET}"
echo -e "  cubio-monitor              Open interactive Monitor menu"
echo -e "  cubio-monitor live         Live auto-refreshing stats dashboard"
echo -e "  cubio-monitor announce     Send an official Cubio announcement to all users"
echo -e "  cubio-monitor help         View all commands"
echo ""
`;
}

export function registerMonitorCliRoutes(app: Express, getDb: () => Firestore): void {
  // Public status check: tells /monitor whether a download passcode is already configured
  app.get('/api/monitor-cli/status', async (_req: Request, res: Response) => {
    try {
      const db = getDb();
      const envSet = Boolean(getEnvPasscode());
      const record = await readAuthRecord(db);
      const hasStoredPasscode = Boolean(record.passcodeSalt && record.passcodeHash);
      const tokens = parseTokenEntries(record.tokenEntriesJson);
      res.json({
        configured: envSet || hasStoredPasscode,
        source: envSet ? 'env' : hasStoredPasscode ? 'stored' : 'none',
        activeTokenCount: tokens.length,
        updatedAt: record.updatedAt || null,
      });
    } catch {
      res.status(500).json({ error: 'Could not read Monitor CLI status.' });
    }
  });

  // One-time bootstrap claim when MONITOR_CLI_PASSCODE env var is unset and no hash exists yet.
  app.post('/api/monitor-cli/setup-passcode', async (req: Request, res: Response) => {
    try {
      const db = getDb();
      if (getEnvPasscode()) {
        return res.status(409).json({
          error: 'Download passcode is already configured via server environment.',
        });
      }
      const existing = await readAuthRecord(db);
      if (existing.passcodeSalt && existing.passcodeHash) {
        return res.status(409).json({
          error: 'Download passcode is already claimed and locked on the server.',
        });
      }
      const raw = String(req.body?.passcode || '').trim();
      if (raw.length < 4 || raw.length > 64) {
        return res.status(400).json({ error: 'Passcode must be between 4 and 64 characters.' });
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const passcodeHash = hashPasscode(raw, salt);
      await saveAuthRecord(db, {
        passcodeSalt: salt,
        passcodeHash,
        tokenEntriesJson: existing.tokenEntriesJson || '[]',
        setupSource: 'first-run-claim',
      });
      res.json({ ok: true, configured: true, source: 'stored' });
    } catch {
      res.status(500).json({ error: 'Could not save download passcode.' });
    }
  });

  // Verify passcode -> mint CLI bearer token -> return install-cubio-monitor.sh script
  app.post('/api/monitor-cli/installer', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return res.status(429).json({
        error: 'Too many failed passcode attempts. Please wait a few minutes and try again.',
      });
    }
    try {
      const db = getDb();
      const passcode = String(req.body?.passcode || '').trim();
      const labelRaw = String(req.body?.label || 'Linux CLI').trim().slice(0, 40) || 'Linux CLI';
      const check = await verifyDownloadPasscode(db, passcode);
      if (!check.configured) {
        return res.status(412).json({
          error: 'Set your download passcode first before downloading the installer.',
        });
      }
      if (!check.ok) {
        recordFailedAttempt(ip);
        return res.status(403).json({ error: 'Incorrect download passcode.' });
      }
      clearFailedAttempts(ip);

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenId = `tok_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const record = await readAuthRecord(db);
      const entries = parseTokenEntries(record.tokenEntriesJson);
      entries.push({
        id: tokenId,
        label: labelRaw,
        hash: sha256Hex(rawToken),
        createdAt: new Date().toISOString(),
      });
      const trimmed = entries.slice(-MAX_TOKENS);
      await saveAuthRecord(db, {
        ...record,
        tokenEntriesJson: JSON.stringify(trimmed),
      });

      const serverUrl = resolveRequestOrigin(req);
      const script = buildInstallerScript(serverUrl, rawToken);
      res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="install-cubio-monitor.sh"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(script);
    } catch {
      res.status(500).json({ error: 'Could not generate Monitor CLI installer.' });
    }
  });

  // Revoke all previously downloaded CLI tokens (requires passcode)
  app.post('/api/monitor-cli/revoke-tokens', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return res.status(429).json({
        error: 'Too many failed passcode attempts. Please wait a few minutes and try again.',
      });
    }
    try {
      const db = getDb();
      const passcode = String(req.body?.passcode || '').trim();
      const check = await verifyDownloadPasscode(db, passcode);
      if (!check.ok) {
        recordFailedAttempt(ip);
        return res.status(403).json({ error: 'Incorrect download passcode.' });
      }
      clearFailedAttempts(ip);
      const record = await readAuthRecord(db);
      await saveAuthRecord(db, {
        ...record,
        tokenEntriesJson: '[]',
      });
      res.json({ ok: true, activeTokenCount: 0 });
    } catch {
      res.status(500).json({ error: 'Could not revoke tokens.' });
    }
  });

  // Middleware for Bearer-token-authenticated CLI endpoints
  const requireCliToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = String(req.headers.authorization || '');
      if (!authHeader.toLowerCase().startsWith('bearer ')) {
        return res.status(401).json({ error: 'Missing Bearer token.' });
      }
      const token = authHeader.slice(7).trim();
      if (!token || token.length < 32) {
        return res.status(401).json({ error: 'Invalid Bearer token.' });
      }
      const candidateHash = sha256Hex(token);
      const db = getDb();
      const record = await readAuthRecord(db);
      const entries = parseTokenEntries(record.tokenEntriesJson);
      const matched = entries.find((e) => timingSafeHexEqual(e.hash, candidateHash));
      if (!matched) {
        return res.status(401).json({ error: 'Token not recognized or revoked.' });
      }
      next();
    } catch {
      res.status(500).json({ error: 'Authentication check failed.' });
    }
  };

  app.get('/api/monitor-cli/ping', requireCliToken, (_req: Request, res: Response) => {
    res.json({ ok: true, now: new Date().toISOString(), version: '8.1.0' });
  });

  app.get('/api/monitor-cli/stats', requireCliToken, async (_req: Request, res: Response) => {
    try {
      const stats = await computeLiveStats(getDb());
      res.json(stats);
    } catch {
      res.status(500).json({ error: 'Could not compute live stats.' });
    }
  });

  app.get('/api/monitor-cli/announcements', requireCliToken, async (req: Request, res: Response) => {
    try {
      const lim = Math.max(1, Math.min(100, Number(req.query.limit || 25)));
      const db = getDb();
      const snap = await getDocs(
        query(
          collection(db, 'chat_rooms', CUBIO_BROADCAST_ROOM_ID, 'messages'),
          orderBy('createdAt', 'desc'),
          limit(lim)
        )
      );
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Could not fetch announcements.' });
    }
  });

  app.post('/api/monitor-cli/announce', requireCliToken, async (req: Request, res: Response) => {
    try {
      const db = getDb();
      const text = String(req.body?.text || '').trim().slice(0, 500);
      const mapId = String(req.body?.mapId || '').trim().slice(0, 64);
      if (!text && !mapId) {
        return res.status(400).json({ error: 'Provide an announcement message or map code.' });
      }
      let mapTitle = '';
      let mapAuthor = '';
      if (mapId && VALID_ID_RE.test(mapId)) {
        try {
          const mSnap = await getDoc(doc(db, 'maps', mapId));
          if (mSnap.exists()) {
            const md = mSnap.data() || {};
            mapTitle = String(md.title || '').slice(0, 80);
            mapAuthor = String(md.authorName || '').slice(0, 40);
          }
        } catch {
          // Optional map metadata lookup
        }
      }
      const nowIso = new Date().toISOString();
      const msgId = `msg_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const avatarJson = JSON.stringify({
        name: 'Cubio',
        color: '#f97316',
        eyeStyle: 'happy',
        hat: 'none',
        trail: 'sparkle',
      });
      const msgPayload: Record<string, unknown> = {
        id: msgId,
        roomId: CUBIO_BROADCAST_ROOM_ID,
        senderId: 'cubio',
        senderName: 'Cubio',
        senderAvatarJson: avatarJson,
        text,
        type: mapId ? 'map_share' : 'text',
        createdAt: nowIso,
      };
      if (mapId) {
        msgPayload.mapId = mapId;
        if (mapTitle) msgPayload.mapTitle = mapTitle;
        if (mapAuthor) msgPayload.mapAuthor = mapAuthor;
      }

      const previewText = mapId && mapTitle ? `Map: ${mapTitle}` : text.slice(0, 90);
      await setDoc(doc(db, 'chat_rooms', CUBIO_BROADCAST_ROOM_ID, 'messages', msgId), msgPayload);
      await setDoc(
        doc(db, 'chat_rooms', CUBIO_BROADCAST_ROOM_ID),
        {
          id: CUBIO_BROADCAST_ROOM_ID,
          name: 'Cubio Announcements',
          isGroup: true,
          isBroadcast: true,
          memberIds: ['*'],
          memberNames: ['Everyone'],
          createdById: 'cubio',
          createdByName: 'Cubio',
          createdAt: '2026-01-01T00:00:00.000Z',
          lastMessageText: previewText,
          lastMessageAt: nowIso,
          lastMessageSenderId: 'cubio',
          lastMessageSenderName: 'Cubio',
          updatedAt: nowIso,
        },
        { merge: true }
      );
      res.status(201).json({ ok: true, id: msgId, createdAt: nowIso });
    } catch {
      res.status(500).json({ error: 'Could not send announcement.' });
    }
  });

  app.post('/api/monitor-cli/warn', requireCliToken, async (req: Request, res: Response) => {
    try {
      const db = getDb();
      const mode = String(req.body?.mode || 'all').toLowerCase();
      const targetValue = String(req.body?.targetValue || '').trim().slice(0, 120);
      const sevRaw = String(req.body?.severity || 'warning').toLowerCase();
      const severity = sevRaw === 'notice' || sevRaw === 'final' ? sevRaw : 'warning';
      const message = String(req.body?.message || '').trim().slice(0, 500);
      if (!message) return res.status(400).json({ error: 'Warning message is required.' });

      let target = 'all';
      let targetLabel = 'Everyone';
      if (mode === 'user') {
        if (!targetValue) return res.status(400).json({ error: 'Username is required.' });
        target = `user:${targetValue.toLowerCase()}`;
        targetLabel = targetValue;
      } else if (mode === 'device') {
        if (!targetValue) return res.status(400).json({ error: 'Device ID is required.' });
        target = `device:${targetValue}`;
        targetLabel = targetValue;
      }

      const id = `warn_${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`;
      const payload = {
        id,
        target,
        targetLabel,
        message,
        severity,
        createdAt: new Date().toISOString(),
        from: 'Cubio',
      };
      await setDoc(doc(db, 'device_warnings', id), payload);
      res.status(201).json({ ok: true, ...payload });
    } catch {
      res.status(500).json({ error: 'Could not send warning.' });
    }
  });

  app.get('/api/monitor-cli/warnings', requireCliToken, async (req: Request, res: Response) => {
    try {
      const lim = Math.max(1, Math.min(100, Number(req.query.limit || 30)));
      const snap = await getDocs(
        query(collection(getDb(), 'device_warnings'), orderBy('createdAt', 'desc'), limit(lim))
      );
      res.json({ items: snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })) });
    } catch {
      res.status(500).json({ error: 'Could not list warnings.' });
    }
  });

  app.delete('/api/monitor-cli/warnings/:id', requireCliToken, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!VALID_ID_RE.test(id)) return res.status(400).json({ error: 'Invalid warning ID.' });
      await deleteDoc(doc(getDb(), 'device_warnings', id));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not delete warning.' });
    }
  });

  app.get('/api/monitor-cli/feedback', requireCliToken, async (req: Request, res: Response) => {
    try {
      const lim = Math.max(1, Math.min(100, Number(req.query.limit || 25)));
      const snap = await getDocs(
        query(collection(getDb(), 'feedback'), orderBy('createdAt', 'desc'), limit(lim))
      );
      res.json({ items: snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })) });
    } catch {
      res.status(500).json({ error: 'Could not list feedback.' });
    }
  });

  app.delete('/api/monitor-cli/feedback/:id', requireCliToken, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!VALID_ID_RE.test(id)) return res.status(400).json({ error: 'Invalid feedback ID.' });
      await deleteDoc(doc(getDb(), 'feedback', id));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not delete feedback.' });
    }
  });

  app.get('/api/monitor-cli/accounts', requireCliToken, async (req: Request, res: Response) => {
    try {
      const db = getDb();
      const q = String(req.query.q || '').trim().toLowerCase();
      const [accountsSnap, profilesSnap, walletsSnap, mapsSnap, worldsSnap] = await Promise.all([
        getDocs(query(collection(db, 'accounts'), limit(300))),
        getDocs(query(collection(db, 'profiles'), limit(300))),
        getDocs(query(collection(db, 'pet_wallets'), limit(300))),
        getDocs(query(collection(db, 'maps'), limit(400))),
        getDocs(query(collection(db, 'worlds'), limit(300))),
      ]);

      const mapsByOwner = new Map<string, number>();
      mapsSnap.forEach((d) => {
        const k = String(d.data()?.authorName || d.data()?.authorId || '').trim().toLowerCase();
        if (k) mapsByOwner.set(k, (mapsByOwner.get(k) || 0) + 1);
      });
      const worldsByOwner = new Map<string, number>();
      worldsSnap.forEach((d) => {
        const k = String(d.data()?.authorName || d.data()?.authorId || '').trim().toLowerCase();
        if (k) worldsByOwner.set(k, (worldsByOwner.get(k) || 0) + 1);
      });
      const walletByKey = new Map<string, { coins: number; petsCount: number }>();
      walletsSnap.forEach((d) => {
        const data = d.data() || {};
        let wObj = data as Record<string, unknown>;
        if (typeof data.walletJson === 'string') {
          try {
            wObj = JSON.parse(data.walletJson);
          } catch {}
        }
        const entry = {
          coins: Number(wObj.coins || 0),
          petsCount: Array.isArray(wObj.ownedPets) ? wObj.ownedPets.length : 0,
        };
        walletByKey.set(d.id.toLowerCase(), entry);
        if (data.username) walletByKey.set(String(data.username).trim().toLowerCase(), entry);
      });

      const byKey = new Map<string, Record<string, unknown>>();
      accountsSnap.forEach((d) => {
        const data = d.data() || {};
        const username = String(data.username || data.name || d.id).trim();
        const key = username.toLowerCase();
        const profileId = String(data.profileId || d.id);
        const w = walletByKey.get(key) || walletByKey.get(profileId.toLowerCase()) || { coins: 0, petsCount: 0 };
        byKey.set(key, {
          id: d.id,
          username,
          profileId,
          coins: w.coins,
          petsCount: w.petsCount,
          mapsCount: mapsByOwner.get(key) || 0,
          worldsCount: worldsByOwner.get(key) || 0,
        });
      });
      profilesSnap.forEach((d) => {
        const data = d.data() || {};
        const username = String(data.name || d.id).trim();
        const key = username.toLowerCase();
        if (!byKey.has(key)) {
          const w = walletByKey.get(key) || walletByKey.get(d.id.toLowerCase()) || { coins: 0, petsCount: 0 };
          byKey.set(key, {
            id: d.id,
            username,
            profileId: d.id,
            coins: Number(data.coins || w.coins || 0),
            petsCount: w.petsCount,
            mapsCount: mapsByOwner.get(key) || 0,
            worldsCount: worldsByOwner.get(key) || 0,
          });
        }
      });

      const list = Array.from(byKey.values())
        .filter((r) => !q || String(r.username).toLowerCase().includes(q) || String(r.profileId).toLowerCase().includes(q))
        .sort((a, b) => String(a.username).localeCompare(String(b.username)));
      res.json({ items: list });
    } catch {
      res.status(500).json({ error: 'Could not list accounts.' });
    }
  });

  app.get('/api/monitor-cli/maps', requireCliToken, async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const snap = await getDocs(query(collection(getDb(), 'maps'), limit(250)));
      const items = snap.docs
        .map((d) => {
          const m = d.data() || {};
          return {
            id: d.id,
            title: String(m.title || 'Untitled'),
            authorName: String(m.authorName || ''),
            likesCount: Number(m.likesCount || 0),
            worldRecordHolderName: m.worldRecordHolderName ? String(m.worldRecordHolderName) : null,
            worldRecordTimeMs: typeof m.worldRecordTimeMs === 'number' ? m.worldRecordTimeMs : null,
          };
        })
        .filter(
          (m) =>
            !q ||
            m.id.toLowerCase().includes(q) ||
            m.title.toLowerCase().includes(q) ||
            m.authorName.toLowerCase().includes(q)
        )
        .sort((a, b) => b.likesCount - a.likesCount);
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Could not list maps.' });
    }
  });

  app.post('/api/monitor-cli/transfer', requireCliToken, async (req: Request, res: Response) => {
    try {
      const db = getDb();
      const kind = String(req.body?.kind || '').toLowerCase();
      const itemId = String(req.body?.itemId || '').trim();
      const newOwner = String(req.body?.newOwner || '').trim();
      if ((kind !== 'map' && kind !== 'world') || !VALID_ID_RE.test(itemId) || !newOwner) {
        return res.status(400).json({ error: 'Provide kind (map|world), itemId, and newOwner.' });
      }
      const profilesSnap = await getDocs(
        query(collection(db, 'profiles'), where('nameLower', '==', newOwner.toLowerCase()), limit(1))
      );
      const targetDoc = profilesSnap.docs[0];
      const ownerId = targetDoc ? targetDoc.id : '';
      const ownerName = targetDoc ? String(targetDoc.data()?.name || newOwner) : newOwner;
      const colName = kind === 'map' ? 'maps' : 'worlds';
      const ref = doc(db, colName, itemId);
      const itemSnap = await getDoc(ref);
      if (!itemSnap.exists()) {
        return res.status(404).json({ error: `${kind} ${itemId} not found.` });
      }
      await updateDoc(ref, {
        authorName: ownerName,
        ...(ownerId ? { authorId: ownerId } : {}),
        updatedAt: new Date().toISOString(),
      });
      res.json({ ok: true, ownerName, ownerId });
    } catch {
      res.status(500).json({ error: 'Transfer failed.' });
    }
  });

  app.get('/api/monitor-cli/devices', requireCliToken, async (req: Request, res: Response) => {
    try {
      const lim = Math.max(1, Math.min(100, Number(req.query.limit || 50)));
      const snap = await getDocs(
        query(collection(getDb(), 'devices'), orderBy('lastSeen', 'desc'), limit(lim))
      );
      res.json({ items: snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })) });
    } catch {
      res.status(500).json({ error: 'Could not list devices.' });
    }
  });

  app.get('/api/monitor-cli/doc/:col/:id', requireCliToken, async (req: Request, res: Response) => {
    try {
      const col = String(req.params.col || '');
      const id = String(req.params.id || '');
      if (!(MONITORED_COLLECTIONS as readonly string[]).includes(col) || !VALID_ID_RE.test(id)) {
        return res.status(400).json({ error: 'Invalid collection or document ID.' });
      }
      if (col === AUTH_DOC_COLLECTION && id === AUTH_DOC_ID) {
        return res.status(403).json({ error: 'Restricted document.' });
      }
      const snap = await getDoc(doc(getDb(), col, id));
      if (!snap.exists()) return res.status(404).json({ error: 'Document not found.' });
      res.json({ id: snap.id, collection: col, data: maskRecord((snap.data() || {}) as Record<string, unknown>) });
    } catch {
      res.status(500).json({ error: 'Could not read document.' });
    }
  });
}
