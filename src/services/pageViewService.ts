import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AppView } from '../types';
import { getStoredAuthSession } from './authService';
import { getMyProfile } from './profileService';
import {
  PAGE_VIEW_RETENTION_DAYS,
  getPageViewCutoffDayKey,
  getPageViewCutoffDayStartMs,
  getPageViewDayKey,
  getPageViewDayStartMs,
  purgeExpiredPageViews,
} from './pageViewRetention';

export type TrackableView = AppView | 'terms' | 'download' | 'embed-player';

export interface PageDescriptor {
  pageKey: string;
  pageLabel: string;
  lastPath: string;
}

export interface PageViewEntry {
  id: string;
  dayKey: string;
  dayMs: number;
  userId: string;
  userKey: string;
  username: string;
  usernameLower: string;
  pageKey: string;
  pageLabel: string;
  lastPath: string;
  count: number;
  firstViewedAt: string;
  lastViewedAt: string;
}

export interface PageTotalSummary {
  pageKey: string;
  pageLabel: string;
  totalViews: number;
  uniqueUsers: number;
  daysActive: number;
  lastViewedAt: string;
}

export interface UserPerPageBreakdown {
  pageKey: string;
  pageLabel: string;
  totalViews: number;
  daysViewed: number;
  firstViewedAt: string;
  lastViewedAt: string;
}

export interface UserPageViewSummary {
  userKey: string;
  userId: string;
  username: string;
  totalViews: number;
  uniquePages: number;
  daysActive: number;
  firstViewedAt: string;
  lastViewedAt: string;
  pages: UserPerPageBreakdown[];
}

export interface DailyPageViewGroup {
  dayKey: string;
  dayMs: number;
  totalViews: number;
  uniqueUsers: number;
  uniquePages: number;
  entries: PageViewEntry[];
}

export interface PageViewAnalyticsReport {
  grandTotalViews: number;
  uniqueUsersCount: number;
  uniquePagesCount: number;
  activeDaysCount: number;
  retentionDays: number;
  retentionCutoffDayKey: string;
  generatedAt: string;
  pages: PageTotalSummary[];
  users: UserPageViewSummary[];
  days: DailyPageViewGroup[];
  entries: PageViewEntry[];
}

const SEEN_DAY_STORAGE_PREFIX = 'cubio_pv_seen_v1_';
let lastRecordedSignature = '';
let lastRecordedAtMs = 0;

function shortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 5);
}

function sanitizeKey(raw: string, maxLen: number): string {
  const trimmed = raw.trim().toLowerCase();
  const clean = trimmed.replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if (clean && clean === trimmed && clean.length <= maxLen) {
    return clean;
  }
  const suffix = `_${shortHash(trimmed || 'item')}`;
  const head = (clean || 'item').slice(0, Math.max(4, maxLen - suffix.length));
  return `${head}${suffix}`.slice(0, maxLen);
}

export function resolvePageViewDescriptor(
  view: TrackableView,
  opts?: { exploreSection?: 'maps' | 'worlds'; path?: string; hash?: string }
): PageDescriptor {
  const rawPath =
    opts?.path ??
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.hash}` : '/');
  const cleanPath = (rawPath || '/').slice(0, 160);

  switch (view) {
    case 'title':
      return { pageKey: 'home', pageLabel: 'Home', lastPath: cleanPath || '/' };
    case 'explore':
      return opts?.exploreSection === 'worlds'
        ? { pageKey: 'explore-worlds', pageLabel: 'Explore Worlds', lastPath: '/explore/worlds' }
        : { pageKey: 'explore', pageLabel: 'Explore Maps', lastPath: '/explore' };
    case 'play':
      return { pageKey: 'play', pageLabel: 'Play Map', lastPath: cleanPath || '/play' };
    case 'world-play':
      return { pageKey: 'world-play', pageLabel: 'Play World', lastPath: cleanPath || '/world' };
    case 'editor':
      return { pageKey: 'editor', pageLabel: 'Map Editor', lastPath: cleanPath || '/edit' };
    case 'world-editor':
      return { pageKey: 'world-editor', pageLabel: 'World Editor', lastPath: cleanPath || '/world/edit' };
    case 'workshop':
      return { pageKey: 'workshop', pageLabel: 'Workshop', lastPath: '/workshop' };
    case 'survive':
      return { pageKey: 'survive', pageLabel: '2D Survival', lastPath: '/survive' };
    case 'sound-editor':
      return { pageKey: 'sound-editor', pageLabel: 'Sound Editor', lastPath: '/sound-editor' };
    case 'chat':
      return { pageKey: 'chat', pageLabel: 'Chat', lastPath: '/chat' };
    case 'pets':
      return { pageKey: 'pets', pageLabel: 'Pets', lastPath: '/pets' };
    case 'market':
      return { pageKey: 'market', pageLabel: 'Pet Market', lastPath: '/market' };
    case 'shacks':
      return { pageKey: 'shacks', pageLabel: 'Shacks', lastPath: '/shacks' };
    case 'addon':
      return { pageKey: 'addon', pageLabel: 'Add-Ons', lastPath: '/Addon' };
    case 'addon-studio':
      return { pageKey: 'addon-studio', pageLabel: 'Add-On Studio', lastPath: '/Addon/studio' };
    case 'plugins':
      return { pageKey: 'plugins', pageLabel: 'Plugins', lastPath: '/Plugins' };
    case 'plugin-studio':
      return { pageKey: 'plugin-studio', pageLabel: 'Plugin Studio', lastPath: '/Plugins/studio' };
    case 'leaderboards':
      return { pageKey: 'leaderboards', pageLabel: 'Leaderboards', lastPath: '/leaderboards' };
    case 'cubio':
      return { pageKey: 'cubio', pageLabel: 'Cubio Showcase', lastPath: '/cubio' };
    case 'cubiomas':
      return { pageKey: 'cubiomas', pageLabel: 'Cubiofest', lastPath: '/cubiofest' };
    case 'ai':
      return { pageKey: 'ai', pageLabel: 'Cubio.ai', lastPath: '/ai' };
    case 'ai-lab':
      return { pageKey: 'ai-lab', pageLabel: 'Cubio AI Lab', lastPath: '/ai/lab' };
    case 'fetcher':
      return { pageKey: 'fetcher', pageLabel: 'Fetcher', lastPath: '/fetcher' };
    case 'mashups':
      return { pageKey: 'mashups', pageLabel: 'Mashups', lastPath: '/mashups' };
    case 'wifi-party':
      return { pageKey: 'wifi-party', pageLabel: 'Party Room', lastPath: cleanPath || '/room' };
    case 'split-screen':
      return { pageKey: 'split-screen', pageLabel: 'Split Screen', lastPath: '/split-screen' };
    case 'feedback':
      return { pageKey: 'feedback', pageLabel: 'Feedback', lastPath: '/feedback' };
    case 'forums':
      return { pageKey: 'forums', pageLabel: 'Forums', lastPath: '/forums' };
    case 'servers':
      return { pageKey: 'servers', pageLabel: 'Cubio Servers', lastPath: '/servers' };
    case 'retro':
      return { pageKey: 'retro', pageLabel: 'Cubio Retro', lastPath: '/retro' };
    case 'zubio':
      return { pageKey: 'zubio', pageLabel: 'Zubio World', lastPath: '/Zubio' };
    case 'minigames':
      return { pageKey: 'minigames', pageLabel: 'Cubio Mini Games', lastPath: '/minigames' };
    case 'achievements':
      return { pageKey: 'achievements', pageLabel: 'Achievements', lastPath: '/achievements' };
    case 'monitor':
      return { pageKey: 'monitor', pageLabel: 'Monitor', lastPath: '/monitor' };
    case 'views':
      return { pageKey: 'views', pageLabel: 'Page Views', lastPath: '/views' };
    case 'embed':
      return { pageKey: 'embed', pageLabel: 'Embed Portal', lastPath: '/embed' };
    case 'embed-player':
      return { pageKey: 'embed-player', pageLabel: 'Embedded Map', lastPath: cleanPath || '/embed' };
    case 'terms':
      return { pageKey: 'terms', pageLabel: 'Terms of Service', lastPath: '/terms' };
    case 'download':
      return { pageKey: 'download', pageLabel: 'Download', lastPath: '/download' };
    case 'not-found':
      return { pageKey: 'not-found', pageLabel: '404 Not Found', lastPath: cleanPath || '/404' };
    default:
      return {
        pageKey: sanitizeKey(String(view), 48),
        pageLabel: String(view).slice(0, 80),
        lastPath: cleanPath || '/',
      };
  }
}

function resolveCurrentViewerIdentity(): {
  userId: string;
  userKey: string;
  username: string;
  usernameLower: string;
} {
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const username =
    String(session?.username || profile?.name || 'Visitor')
      .trim()
      .slice(0, 64) || 'Visitor';
  const usernameLower = username.toLowerCase();
  const userId =
    String(session?.profileId || profile?.id || `visitor_${shortHash(usernameLower)}`)
      .trim()
      .slice(0, 128) || 'visitor';
  const userKey = sanitizeKey(usernameLower || userId, 48);
  return { userId, userKey, username, usernameLower };
}

function hasSeenKeyTodayLocally(dayKey: string, compositeKey: string): boolean {
  try {
    const raw = localStorage.getItem(`${SEEN_DAY_STORAGE_PREFIX}${dayKey}`);
    if (!raw) return false;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.includes(compositeKey);
  } catch {
    return false;
  }
}

function markSeenKeyTodayLocally(dayKey: string, compositeKey: string): void {
  try {
    // Prune older local marker keys so localStorage stays tiny
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(SEEN_DAY_STORAGE_PREFIX) && k !== `${SEEN_DAY_STORAGE_PREFIX}${dayKey}`) {
        localStorage.removeItem(k);
      }
    }
    const storageKey = `${SEEN_DAY_STORAGE_PREFIX}${dayKey}`;
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: string[] = Array.isArray(parsed) ? parsed.map(String) : [];
    if (!list.includes(compositeKey)) {
      list.push(compositeKey);
      localStorage.setItem(storageKey, JSON.stringify(list.slice(-120)));
    }
  } catch {}
}

/**
 * Records a page view for the current user on the current day (`YYYY-MM-DD`).
 * Uses a single atomic `increment(1)` write (zero reads) into `page_views/{dayKey}__{userKey}__{pageKey}`.
 */
export async function recordPageView(
  view: TrackableView,
  opts?: { exploreSection?: 'maps' | 'worlds'; path?: string; hash?: string }
): Promise<void> {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  const descriptor = resolvePageViewDescriptor(view, opts);
  const viewer = resolveCurrentViewerIdentity();
  const signature = `${viewer.userKey}|${descriptor.pageKey}|${descriptor.lastPath}`;

  if (signature === lastRecordedSignature && now - lastRecordedAtMs < 1500) {
    return;
  }
  lastRecordedSignature = signature;
  lastRecordedAtMs = now;

  const dayKey = getPageViewDayKey(now);
  const dayMs = getPageViewDayStartMs(now);
  const nowIso = new Date(now).toISOString().slice(0, 40);
  const docId = `${dayKey}__${viewer.userKey}__${descriptor.pageKey}`.slice(0, 128);
  const seenComposite = `${viewer.userKey}|${descriptor.pageKey}`;
  const seenToday = hasSeenKeyTodayLocally(dayKey, seenComposite);

  const payload: Record<string, unknown> = {
    id: docId,
    dayKey: dayKey.slice(0, 16),
    dayMs,
    userId: viewer.userId,
    userKey: viewer.userKey.slice(0, 64),
    username: viewer.username,
    usernameLower: viewer.usernameLower.slice(0, 64),
    pageKey: descriptor.pageKey.slice(0, 64),
    pageLabel: descriptor.pageLabel.slice(0, 80),
    lastPath: descriptor.lastPath.slice(0, 160),
    count: increment(1),
    lastViewedAt: nowIso,
  };

  if (!seenToday) {
    payload.firstViewedAt = nowIso;
    markSeenKeyTodayLocally(dayKey, seenComposite);
  }

  try {
    await setDoc(doc(db, 'page_views', docId), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `page_views/${docId}`);
  }
}

/**
 * Fetches page view records within the last `rangeDays` (capped at 365 days),
 * purges any expired (> 1 year) records via the daily sweep, and returns totals.
 */
export async function fetchPageViewAnalytics(
  rangeDays: number = PAGE_VIEW_RETENTION_DAYS
): Promise<PageViewAnalyticsReport> {
  const clampedDays = Math.max(1, Math.min(PAGE_VIEW_RETENTION_DAYS, Math.floor(rangeDays)));
  const now = Date.now();
  const retentionCutoffMs = getPageViewCutoffDayStartMs(now, PAGE_VIEW_RETENTION_DAYS);
  const retentionCutoffDayKey = getPageViewCutoffDayKey(now, PAGE_VIEW_RETENTION_DAYS);
  const rangeCutoffMs =
    clampedDays === 1
      ? getPageViewDayStartMs(now)
      : getPageViewCutoffDayStartMs(now, clampedDays);

  // Trigger daily 1-year purge check in the background
  void purgeExpiredPageViews(db).catch(() => {});

  const entries: PageViewEntry[] = [];
  try {
    const q = query(
      collection(db, 'page_views'),
      where('dayMs', '>=', Math.max(retentionCutoffMs, rangeCutoffMs)),
      orderBy('dayMs', 'desc'),
      limit(3000)
    );
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data() || {};
      const dayMs = Number(data.dayMs || 0);
      if (dayMs < retentionCutoffMs || dayMs < rangeCutoffMs) return;
      const count = Math.max(0, Number(data.count || 0));
      if (count <= 0) return;
      const lastViewedAt = String(data.lastViewedAt || '');
      const firstViewedAt = String(data.firstViewedAt || lastViewedAt);
      entries.push({
        id: d.id,
        dayKey: String(data.dayKey || getPageViewDayKey(dayMs)),
        dayMs,
        userId: String(data.userId || ''),
        userKey: String(data.userKey || sanitizeKey(String(data.username || d.id), 48)),
        username: String(data.username || 'Visitor'),
        usernameLower: String(data.usernameLower || String(data.username || 'visitor').toLowerCase()),
        pageKey: String(data.pageKey || 'unknown'),
        pageLabel: String(data.pageLabel || data.pageKey || 'Unknown'),
        lastPath: String(data.lastPath || '/'),
        count,
        firstViewedAt,
        lastViewedAt,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'page_views');
    throw err;
  }

  entries.sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt));

  let grandTotalViews = 0;
  const uniqueUsersSet = new Set<string>();
  const uniquePagesSet = new Set<string>();
  const uniqueDaysSet = new Set<string>();

  const pageMap = new Map<
    string,
    {
      pageKey: string;
      pageLabel: string;
      totalViews: number;
      users: Set<string>;
      days: Set<string>;
      lastViewedAt: string;
    }
  >();

  const userMap = new Map<
    string,
    {
      userKey: string;
      userId: string;
      username: string;
      totalViews: number;
      days: Set<string>;
      firstViewedAt: string;
      lastViewedAt: string;
      pages: Map<
        string,
        {
          pageKey: string;
          pageLabel: string;
          totalViews: number;
          days: Set<string>;
          firstViewedAt: string;
          lastViewedAt: string;
        }
      >;
    }
  >();

  const dayMap = new Map<
    string,
    {
      dayKey: string;
      dayMs: number;
      totalViews: number;
      users: Set<string>;
      pages: Set<string>;
      entries: PageViewEntry[];
    }
  >();

  for (const e of entries) {
    grandTotalViews += e.count;
    uniqueUsersSet.add(e.userKey);
    uniquePagesSet.add(e.pageKey);
    uniqueDaysSet.add(e.dayKey);

    // Aggregate by page
    const existingPage = pageMap.get(e.pageKey);
    if (!existingPage) {
      pageMap.set(e.pageKey, {
        pageKey: e.pageKey,
        pageLabel: e.pageLabel,
        totalViews: e.count,
        users: new Set([e.userKey]),
        days: new Set([e.dayKey]),
        lastViewedAt: e.lastViewedAt,
      });
    } else {
      existingPage.totalViews += e.count;
      existingPage.users.add(e.userKey);
      existingPage.days.add(e.dayKey);
      if (e.lastViewedAt > existingPage.lastViewedAt) {
        existingPage.lastViewedAt = e.lastViewedAt;
      }
    }

    // Aggregate per user -> per page
    let existingUser = userMap.get(e.userKey);
    if (!existingUser) {
      existingUser = {
        userKey: e.userKey,
        userId: e.userId,
        username: e.username,
        totalViews: 0,
        days: new Set(),
        firstViewedAt: e.firstViewedAt,
        lastViewedAt: e.lastViewedAt,
        pages: new Map(),
      };
      userMap.set(e.userKey, existingUser);
    }
    existingUser.totalViews += e.count;
    existingUser.days.add(e.dayKey);
    if (e.firstViewedAt && (!existingUser.firstViewedAt || e.firstViewedAt < existingUser.firstViewedAt)) {
      existingUser.firstViewedAt = e.firstViewedAt;
    }
    if (e.lastViewedAt > existingUser.lastViewedAt) {
      existingUser.lastViewedAt = e.lastViewedAt;
      existingUser.username = e.username;
    }

    const userPage = existingUser.pages.get(e.pageKey);
    if (!userPage) {
      existingUser.pages.set(e.pageKey, {
        pageKey: e.pageKey,
        pageLabel: e.pageLabel,
        totalViews: e.count,
        days: new Set([e.dayKey]),
        firstViewedAt: e.firstViewedAt,
        lastViewedAt: e.lastViewedAt,
      });
    } else {
      userPage.totalViews += e.count;
      userPage.days.add(e.dayKey);
      if (e.firstViewedAt && (!userPage.firstViewedAt || e.firstViewedAt < userPage.firstViewedAt)) {
        userPage.firstViewedAt = e.firstViewedAt;
      }
      if (e.lastViewedAt > userPage.lastViewedAt) {
        userPage.lastViewedAt = e.lastViewedAt;
      }
    }

    // Aggregate by calendar day
    let existingDay = dayMap.get(e.dayKey);
    if (!existingDay) {
      existingDay = {
        dayKey: e.dayKey,
        dayMs: e.dayMs,
        totalViews: 0,
        users: new Set(),
        pages: new Set(),
        entries: [],
      };
      dayMap.set(e.dayKey, existingDay);
    }
    existingDay.totalViews += e.count;
    existingDay.users.add(e.userKey);
    existingDay.pages.add(e.pageKey);
    existingDay.entries.push(e);
  }

  const pages: PageTotalSummary[] = Array.from(pageMap.values())
    .map((p) => ({
      pageKey: p.pageKey,
      pageLabel: p.pageLabel,
      totalViews: p.totalViews,
      uniqueUsers: p.users.size,
      daysActive: p.days.size,
      lastViewedAt: p.lastViewedAt,
    }))
    .sort((a, b) => b.totalViews - a.totalViews || a.pageLabel.localeCompare(b.pageLabel));

  const users: UserPageViewSummary[] = Array.from(userMap.values())
    .map((u) => ({
      userKey: u.userKey,
      userId: u.userId,
      username: u.username,
      totalViews: u.totalViews,
      uniquePages: u.pages.size,
      daysActive: u.days.size,
      firstViewedAt: u.firstViewedAt,
      lastViewedAt: u.lastViewedAt,
      pages: Array.from(u.pages.values())
        .map((up) => ({
          pageKey: up.pageKey,
          pageLabel: up.pageLabel,
          totalViews: up.totalViews,
          daysViewed: up.days.size,
          firstViewedAt: up.firstViewedAt,
          lastViewedAt: up.lastViewedAt,
        }))
        .sort((a, b) => b.totalViews - a.totalViews || a.pageLabel.localeCompare(b.pageLabel)),
    }))
    .sort((a, b) => b.totalViews - a.totalViews || a.username.localeCompare(b.username));

  const days: DailyPageViewGroup[] = Array.from(dayMap.values())
    .map((d) => ({
      dayKey: d.dayKey,
      dayMs: d.dayMs,
      totalViews: d.totalViews,
      uniqueUsers: d.users.size,
      uniquePages: d.pages.size,
      entries: d.entries.sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt)),
    }))
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey));

  return {
    grandTotalViews,
    uniqueUsersCount: uniqueUsersSet.size,
    uniquePagesCount: uniquePagesSet.size,
    activeDaysCount: uniqueDaysSet.size,
    retentionDays: PAGE_VIEW_RETENTION_DAYS,
    retentionCutoffDayKey,
    generatedAt: new Date(now).toISOString(),
    pages,
    users,
    days,
    entries,
  };
}
