import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Database,
  Edit3,
  Loader2,
  MessageSquare,
  Monitor,
  PawPrint,
  RefreshCw,
  Repeat,
  Save,
  Search,
  Send,
  Smartphone,
  Terminal,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { db } from '../firebase';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { PageViewsPanel } from './PageViewsPanel';
import { MonitorCtatTab } from './MonitorCtatTab';
import { MonitorCtctTab } from './MonitorCtctTab';
import { MonitorCliTab } from './MonitorCliTab';
import { BtTag, OfficialTag } from './OfficialTag';
import { isBtUser, isOfficialCubioUser } from '../services/cubioService';
import {
  FeedbackEntry,
  deleteAllFeedback,
  deleteFeedbackItem,
  listAllFeedback,
} from '../services/feedbackService';
import {
  AdminMapSummary,
  DeviceRecord,
  DeviceWarning,
  MONITORED_COLLECTIONS,
  StorageReport,
  WarningSeverity,
  adminDeleteDoc,
  adminListMaps,
  adminReadDoc,
  adminRenameMapId,
  adminTransferMap,
  adminTransferWorld,
  adminUpdateMapRecords,
  adminWriteDoc,
  buildStorageReport,
  deleteWarning,
  formatBytes,
  isCubioAdmin,
  listRecentDevices,
  listRecentWarnings,
  sendWarning,
} from '../services/adminService';

type Tab = 'storage' | 'views' | 'accounts' | 'data' | 'maps' | 'transfer' | 'warnings' | 'feedback' | 'ctat' | 'ctct' | 'cli';

const card =
  'rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/15 p-4 sm:p-5 shadow-lg';
const input =
  'w-full px-3 py-2 rounded-xl backdrop-blur-xl bg-white/60 dark:bg-slate-900/45 border border-white/75 dark:border-white/20 text-sm font-semibold outline-none focus:ring-2 focus:ring-sky-400';
const btn =
  'px-4 py-2 rounded-xl backdrop-blur-md text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm';

const HIDDEN = '[hidden]';
const SECRET_FIELDS = ['passwordHash'];

function maskSecrets(data: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...data };
  for (const f of SECRET_FIELDS) if (f in copy) copy[f] = HIDDEN;
  return copy;
}

export const MonitorView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const allowed = isCubioAdmin();
  const [tab, setTab] = useState<Tab>('storage');
  const [browseTarget, setBrowseTarget] = useState<{ col: string; id: string } | null>(null);
  const [warnUsername, setWarnUsername] = useState<string>('');

  if (!allowed) {
    // Do not reveal that a monitor exists.
    return (
      <FullScreenGlassShell title="404 - Page Not Found" onBack={onBack} backLabel="Home">
        <div className={card + ' text-sm font-bold'}>404 - Page Not Found.</div>
      </FullScreenGlassShell>
    );
  }

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'storage', label: 'Storage', icon: <Activity className="w-4 h-4" /> },
    { id: 'views', label: 'Page Views', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'accounts', label: 'Accounts & Fetcher', icon: <Users className="w-4 h-4" /> },
    { id: 'data', label: 'Browse & Edit', icon: <Database className="w-4 h-4" /> },
    { id: 'maps', label: 'Maps & Records', icon: <Trophy className="w-4 h-4" /> },
    { id: 'transfer', label: 'Transfer', icon: <Repeat className="w-4 h-4" /> },
    { id: 'warnings', label: 'Warnings', icon: <AlertTriangle className="w-4 h-4" /> },
    { id: 'feedback', label: 'Feedback', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'ctat', label: 'CTAT (Android)', icon: <Smartphone className="w-4 h-4" /> },
    { id: 'ctct', label: 'CTCT (Computer)', icon: <Monitor className="w-4 h-4" /> },
    { id: 'cli', label: 'CLI App', icon: <Terminal className="w-4 h-4" /> },
  ];

  return (
    <FullScreenGlassShell
      title="Monitor"
      subtitle="Cubio & Adrian_: storage, accounts, passwordless edit & transfer, and device warnings"
      badge="Admin"
      icon={<Activity className="w-5 h-5" />}
      onBack={onBack}
      backLabel="Home"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-2xl text-sm font-black inline-flex items-center gap-2 cursor-pointer border backdrop-blur-xl transition ${
                tab === t.id
                  ? 'bg-sky-500/90 text-white border-sky-300 shadow'
                  : 'bg-white/50 dark:bg-white/10 hover:bg-white/70 dark:hover:bg-white/15 border-white/70 dark:border-white/20'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'storage' && <StorageTab />}
        {tab === 'views' && <PageViewsPanel />}
        {tab === 'accounts' && (
          <AccountsTab
            onInspectDoc={(col, id) => {
              setBrowseTarget({ col, id });
              setTab('data');
            }}
            onWarnUser={(username) => {
              setWarnUsername(username);
              setTab('warnings');
            }}
          />
        )}
        {tab === 'data' && <DataTab initialTarget={browseTarget} />}
        {tab === 'maps' && <MapsAndRecordsTab />}
        {tab === 'transfer' && <TransferTab />}
        {tab === 'warnings' && <WarningsTab initialUsername={warnUsername} />}
        {tab === 'feedback' && <FeedbackTab />}
        {tab === 'ctat' && <MonitorCtatTab />}
        {tab === 'ctct' && <MonitorCtctTab />}
        {tab === 'cli' && <MonitorCliTab />}
      </div>
    </FullScreenGlassShell>
  );
};

/* ------------------------------------------------------------------ storage */

const StorageTab: React.FC = () => {
  const [report, setReport] = useState<StorageReport | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await buildStorageReport());
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const max = useMemo(() => Math.max(1, ...(report?.collections.map((c) => c.approxBytes) || [1])), [report]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold opacity-70">
          {report ? `Updated ${new Date(report.generatedAt).toLocaleTimeString()}` : 'Loading...'}
        </div>
        <button type="button" onClick={load} disabled={loading} className={`${btn} bg-sky-500/90 hover:bg-sky-400`}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Refresh
        </button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Documents" value={report.totalDocs.toLocaleString()} />
            <Stat label="Approx. data size" value={formatBytes(report.totalApproxBytes)} />
            <Stat label="Chat messages today" value={report.chatMessagesToday.toLocaleString()} />
            <Stat label="This browser's storage" value={formatBytes(report.browser.localStorageBytes)} />
          </div>

          <div className={card + ' space-y-2'}>
            <div className="text-sm font-black">By collection</div>
            {report.collections.map((c) => (
              <div key={c.name} className="space-y-0.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="font-mono">{c.name}</span>
                  <span>
                    {c.docs.toLocaleString()} docs · {formatBytes(c.approxBytes)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-sky-500" style={{ width: `${(c.approxBytes / max) * 100}%` }} />
                </div>
              </div>
            ))}
            <p className="text-[11px] font-semibold opacity-65 pt-1">
              Sizes are estimates from the stored JSON, not Firebase billing numbers.
            </p>
          </div>
        </>
      )}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className={card}>
    <div className="text-[11px] font-black uppercase tracking-wider opacity-60">{label}</div>
    <div className="text-xl font-black">{value}</div>
  </div>
);

/* ------------------------------------------------------------------ accounts & fetcher summary */

interface AccountRow {
  id: string;
  username: string;
  profileId: string;
  email?: string;
  coins: number;
  petsCount: number;
  mapsCount: number;
  worldsCount: number;
}

const AccountsTab: React.FC<{
  onInspectDoc: (col: string, id: string) => void;
  onWarnUser: (username: string) => void;
}> = ({ onInspectDoc, onWarnUser }) => {
  const [rows, setRows] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [accountsSnap, profilesSnap, walletsSnap, mapsSnap, worldsSnap] = await Promise.all([
        getDocs(query(collection(db, 'accounts'), limit(400))),
        getDocs(query(collection(db, 'profiles'), limit(400))),
        getDocs(query(collection(db, 'pet_wallets'), limit(400))),
        getDocs(query(collection(db, 'maps'), limit(500))),
        getDocs(query(collection(db, 'worlds'), limit(400))),
      ]);

      const mapsByOwner = new Map<string, number>();
      mapsSnap.forEach((d) => {
        const data = d.data();
        const k = String(data.authorName || data.authorId || '').trim().toLowerCase();
        if (k) mapsByOwner.set(k, (mapsByOwner.get(k) || 0) + 1);
      });

      const worldsByOwner = new Map<string, number>();
      worldsSnap.forEach((d) => {
        const data = d.data();
        const k = String(data.authorName || data.authorId || '').trim().toLowerCase();
        if (k) worldsByOwner.set(k, (worldsByOwner.get(k) || 0) + 1);
      });

      const walletByKey = new Map<string, { coins: number; petsCount: number }>();
      walletsSnap.forEach((d) => {
        const data = d.data();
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

      const byKey = new Map<string, AccountRow>();
      accountsSnap.forEach((d) => {
        const data = d.data();
        const username = String(data.username || data.name || d.id).trim();
        const key = username.toLowerCase();
        const profileId = String(data.profileId || d.id);
        const w = walletByKey.get(key) || walletByKey.get(profileId.toLowerCase()) || { coins: 0, petsCount: 0 };
        byKey.set(key, {
          id: d.id,
          username,
          profileId,
          email: data.email ? String(data.email) : undefined,
          coins: w.coins,
          petsCount: w.petsCount,
          mapsCount: mapsByOwner.get(key) || 0,
          worldsCount: worldsByOwner.get(key) || 0,
        });
      });

      profilesSnap.forEach((d) => {
        const data = d.data();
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

      setRows(Array.from(byKey.values()).sort((a, b) => a.username.localeCompare(b.username)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.username.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q)
    );
  }, [rows, search]);

  return (
    <div className={card + ' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-black">Player Accounts ({rows.length})</div>
        <button type="button" onClick={load} disabled={loading} className={`${btn} bg-sky-500/90 hover:bg-sky-400`}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-55" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search username, email, or id..."
          className={input + ' pl-9'}
        />
      </div>

      <div className="max-h-[54vh] overflow-y-auto space-y-2 pr-1">
        {loading && <Loader2 className="w-5 h-5 animate-spin mx-auto my-4" />}
        {!loading &&
          filtered.map((r) => (
            <div
              key={r.id}
              className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/70 dark:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-sm font-black flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{r.username}</span>
                  {isOfficialCubioUser(r.username, r.id) && <OfficialTag size="xs" />}
                  {isBtUser(r.username, r.id) && <BtTag size="xs" />}
                </div>
                <div className="text-[11px] font-semibold opacity-75 truncate">
                  {r.coins.toLocaleString()} coins · {r.petsCount} pets · {r.mapsCount} maps · {r.worldsCount} worlds
                  {r.email ? ` · ${r.email}` : ''}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onInspectDoc('accounts', r.id)}
                  className="px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-[11px] font-black cursor-pointer"
                >
                  Edit Account
                </button>
                <button
                  type="button"
                  onClick={() => onInspectDoc('profiles', r.profileId)}
                  className="px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-[11px] font-black cursor-pointer"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => onWarnUser(r.username)}
                  className="px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-amber-500/85 hover:bg-amber-400 text-white text-[11px] font-black cursor-pointer"
                >
                  Warn
                </button>
              </div>
            </div>
          ))}
        {!loading && filtered.length === 0 && <div className="text-xs font-bold opacity-65">No matching accounts.</div>}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ browse & edit */

const DataTab: React.FC<{ initialTarget?: { col: string; id: string } | null }> = ({ initialTarget }) => {
  const [col, setCol] = useState<string>(initialTarget?.col || 'maps');
  const [rows, setRows] = useState<Array<{ id: string; data: Record<string, unknown> }>>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(initialTarget?.id || null);
  const [editorText, setEditorText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (initialTarget) {
      setCol(initialTarget.col);
      setSelected(initialTarget.id);
    }
  }, [initialTarget]);

  const load = useCallback(async () => {
    setLoading(true);
    setMsg(null);
    try {
      const snap = await getDocs(query(collection(db, col), limit(500)));
      const loaded = snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
      setRows(loaded);
      if (initialTarget && initialTarget.col === col) {
        const hit = loaded.find((r) => r.id === initialTarget.id);
        if (hit) {
          setSelected(hit.id);
          setEditorText(JSON.stringify(maskSecrets(hit.data), null, 2));
        }
      }
    } catch {
      setRows([]);
      setMsg({ ok: false, text: `Could not load ${col}.` });
    } finally {
      setLoading(false);
    }
  }, [col, initialTarget]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = rows.filter((r) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return r.id.toLowerCase().includes(q) || JSON.stringify(maskSecrets(r.data)).toLowerCase().includes(q);
  });

  const open = (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    setSelected(id);
    setEditorText(JSON.stringify(maskSecrets(row.data), null, 2));
    setMsg(null);
  };

  const save = async () => {
    if (!selected) return;
    try {
      const parsed = JSON.parse(editorText) as Record<string, unknown>;
      // Keep secrets untouched when they were masked in the editor.
      const existing = (await adminReadDoc(col, selected)) || {};
      for (const f of SECRET_FIELDS) if (parsed[f] === HIDDEN) parsed[f] = existing[f];
      await adminWriteDoc(col, selected, parsed);
      setMsg({ ok: true, text: `Saved ${col}/${selected}.` });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof SyntaxError ? 'That is not valid JSON.' : 'Save failed.' });
    }
  };

  const remove = async () => {
    if (!selected) return;
    if (!window.confirm(`Delete ${col}/${selected}? This cannot be undone.`)) return;
    try {
      await adminDeleteDoc(col, selected);
      setMsg({ ok: true, text: `Deleted ${col}/${selected}.` });
      setSelected(null);
      setEditorText('');
      void load();
    } catch {
      setMsg({ ok: false, text: 'Delete failed.' });
    }
  };

  return (
    <div className="grid lg:grid-cols-5 gap-4">
      <div className={card + ' lg:col-span-2 space-y-3'}>
        <select
          value={col}
          onChange={(e) => {
            setSelected(null);
            setEditorText('');
            setCol(e.target.value);
          }}
          className={input}
        >
          {MONITORED_COLLECTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-50" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search id or contents"
            className={input + ' pl-9'}
          />
        </div>
        <div className="max-h-[50vh] overflow-y-auto space-y-1">
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            visible.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => open(r.id)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold truncate cursor-pointer border backdrop-blur-md transition ${
                  selected === r.id
                    ? 'bg-sky-500/25 border-sky-300'
                    : 'bg-white/45 dark:bg-white/5 border-transparent hover:bg-white/75 dark:hover:bg-white/10'
                }`}
              >
                <span className="font-mono">{r.id}</span>
                {typeof r.data.title === 'string' || typeof r.data.name === 'string' || typeof r.data.username === 'string' ? (
                  <span className="opacity-65"> · {String(r.data.title || r.data.name || r.data.username)}</span>
                ) : null}
              </button>
            ))
          )}
          {!loading && visible.length === 0 && <div className="text-xs font-bold opacity-60">No documents.</div>}
        </div>
        <div className="text-[11px] font-semibold opacity-60">Showing up to 500 documents.</div>
      </div>

      <div className={card + ' lg:col-span-3 space-y-3'}>
        {selected ? (
          <>
            <div className="text-sm font-black font-mono truncate">
              {col}/{selected}
            </div>
            <textarea
              value={editorText}
              onChange={(e) => setEditorText(e.target.value)}
              spellCheck={false}
              className={input + ' font-mono text-xs h-[45vh]'}
            />
            <div className="flex gap-2">
              <button type="button" onClick={save} className={`${btn} bg-emerald-500/90 hover:bg-emerald-400`}>
                <Save className="w-4 h-4" /> Save
              </button>
              <button type="button" onClick={remove} className={`${btn} bg-rose-500/90 hover:bg-rose-400`}>
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </>
        ) : (
          <div className="text-sm font-bold opacity-70">Pick a document to view or edit it without passwords.</div>
        )}
        {msg && (
          <div className={`text-xs font-black ${msg.ok ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
            {msg.text}
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ transfer */

const TransferTab: React.FC = () => {
  const [kind, setKind] = useState<'map' | 'world'>('map');
  const [itemId, setItemId] = useState('');
  const [owner, setOwner] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const name =
        kind === 'map'
          ? await adminTransferMap(itemId.trim(), owner.trim())
          : await adminTransferWorld(itemId.trim(), owner.trim());
      setMsg({
        ok: true,
        text: `${kind === 'map' ? 'Map' : 'World'} ${itemId.trim()} now belongs to ${name}.`,
      });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Transfer failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={card + ' space-y-3 max-w-xl'}>
      <div className="text-sm font-black">Transfer a Map or World to another player</div>
      <p className="text-xs font-semibold opacity-75">
        Works on any map or world with no password or ownership check. For wallets, pets, or anything else, use Browse &amp; Edit.
      </p>
      <div className="flex gap-2">
        {(['map', 'world'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer border backdrop-blur-md transition ${
              kind === k
                ? 'bg-sky-500/90 text-white border-sky-300'
                : 'bg-white/50 dark:bg-white/10 border-white/70 dark:border-white/20'
            }`}
          >
            {k === 'map' ? 'Transfer Map' : 'Transfer World'}
          </button>
        ))}
      </div>
      <input
        value={itemId}
        onChange={(e) => setItemId(e.target.value)}
        placeholder={kind === 'map' ? 'Map code (e.g. CAG-ABC123)' : 'World code (e.g. WLD-ABC123)'}
        className={input}
      />
      <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="New owner's username" className={input} />
      <button
        type="button"
        onClick={run}
        disabled={busy || !itemId.trim() || !owner.trim()}
        className={`${btn} bg-violet-500/90 hover:bg-violet-400`}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Repeat className="w-4 h-4" />} Transfer
      </button>
      {msg && (
        <div className={`text-xs font-black ${msg.ok ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
          {msg.text}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ warnings */

const WarningsTab: React.FC<{ initialUsername?: string }> = ({ initialUsername }) => {
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [history, setHistory] = useState<DeviceWarning[]>([]);
  const [mode, setMode] = useState<'all' | 'user' | 'device'>('user');
  const [username, setUsername] = useState(initialUsername || '');
  const [deviceId, setDeviceId] = useState('');
  const [severity, setSeverity] = useState<WarningSeverity>('warning');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (initialUsername) {
      setMode('user');
      setUsername(initialUsername);
    }
  }, [initialUsername]);

  const refresh = useCallback(async () => {
    const [d, h] = await Promise.all([listRecentDevices(), listRecentWarnings()]);
    setDevices(d);
    setHistory(h);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'all') {
        await sendWarning({ target: 'all', targetLabel: 'Everyone', message, severity });
      } else if (mode === 'user') {
        if (!username.trim()) throw new Error('Enter a username.');
        await sendWarning({ target: { user: username }, targetLabel: username.trim(), message, severity });
      } else {
        const dev = devices.find((d) => d.id === deviceId);
        if (!dev) throw new Error('Pick a device.');
        await sendWarning({
          target: { device: dev.id },
          targetLabel: `${dev.username} (${dev.id.slice(-6)})`,
          message,
          severity,
        });
      }
      setMessage('');
      setMsg({ ok: true, text: 'Sent. It appears the next time that device is open (right away if it is open now).' });
      void refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not send.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className={card + ' space-y-3'}>
        <div className="text-sm font-black">Send a warning to a device or player</div>
        <div className="flex gap-2 flex-wrap">
          {(['user', 'device', 'all'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border backdrop-blur-md ${
                mode === m ? 'bg-sky-500/90 text-white border-sky-300' : 'bg-white/50 dark:bg-white/10 border-white/70 dark:border-white/20'
              }`}
            >
              {m === 'user' ? 'A player' : m === 'device' ? 'A device' : 'Everyone'}
            </button>
          ))}
        </div>
        {mode === 'user' && (
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" className={input} />
        )}
        {mode === 'device' && (
          <select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} className={input}>
            <option value="">Choose a device...</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.username} · {d.platform.slice(0, 40)} · seen {new Date(d.lastSeen).toLocaleString()}
              </option>
            ))}
          </select>
        )}
        <select value={severity} onChange={(e) => setSeverity(e.target.value as WarningSeverity)} className={input}>
          <option value="notice">Notice</option>
          <option value="warning">Warning</option>
          <option value="final">Final warning</option>
        </select>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 500))}
          placeholder="Message (max 500 characters)"
          className={input + ' h-28'}
        />
        <button type="button" onClick={send} disabled={busy || !message.trim()} className={`${btn} bg-amber-500/90 hover:bg-amber-400`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send
        </button>
        {msg && (
          <div className={`text-xs font-black ${msg.ok ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
            {msg.text}
          </div>
        )}
      </div>

      <div className={card + ' space-y-2'}>
        <div className="flex items-center justify-between">
          <div className="text-sm font-black">Recent warnings</div>
          <button type="button" onClick={refresh} className="p-1.5 rounded-lg hover:bg-white/40 cursor-pointer" title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-[50vh] overflow-y-auto space-y-2">
          {history.map((w) => (
            <div key={w.id} className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/15 p-2.5 text-xs font-semibold space-y-1">
              <div className="flex justify-between gap-2">
                <span className="font-black uppercase">
                  {w.severity} to {w.targetLabel}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteWarning(w.id);
                    void refresh();
                  }}
                  className="text-rose-600 dark:text-rose-300 cursor-pointer"
                  title="Delete (recalls it if not yet seen)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="whitespace-pre-wrap break-words">{w.message}</div>
              <div className="opacity-60">{new Date(w.createdAt).toLocaleString()}</div>
            </div>
          ))}
          {history.length === 0 && <div className="text-xs font-bold opacity-60">Nothing sent yet.</div>}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ feedback */

function formatFeedbackBlock(item: FeedbackEntry): string {
  const when = item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Unknown time';
  const subj = item.subject ? ` | Title: ${item.subject}` : '';
  return `[${item.category}] From: ${item.senderName} | Date: ${when}${subj}\n${item.message}`;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const FeedbackTab: React.FC = () => {
  const [items, setItems] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listAllFeedback();
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (f) =>
        f.senderName.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        (f.subject || '').toLowerCase().includes(q) ||
        f.message.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleCopyAll = async () => {
    const source = filtered.length > 0 ? filtered : items;
    if (source.length === 0) return;
    const text = source.map(formatFeedbackBlock).join('\n\n----------------------------------------\n\n');
    const ok = await copyTextWithFallback(text);
    if (ok) {
      setCopiedAll(true);
      setStatusMsg(`Copied ${source.length} feedback item(s) to clipboard.`);
      setTimeout(() => setCopiedAll(false), 2400);
    } else {
      setStatusMsg('Clipboard blocked by browser. Copy individual items or select text directly.');
    }
  };

  const handleCopyOne = async (item: FeedbackEntry) => {
    const ok = await copyTextWithFallback(formatFeedbackBlock(item));
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
    }
  };

  const handleDeleteOne = async (id: string) => {
    await deleteFeedbackItem(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
    setStatusMsg('Deleted feedback item.');
  };

  const handleDeleteAll = async () => {
    const targetIds = filtered.map((f) => f.id);
    if (targetIds.length === 0) return;
    setDeletingAll(true);
    try {
      await deleteAllFeedback(targetIds);
      const removedSet = new Set(targetIds);
      setItems((prev) => prev.filter((item) => !removedSet.has(item.id)));
      setConfirmDeleteAll(false);
      setStatusMsg(`Deleted ${targetIds.length} feedback item(s).`);
    } finally {
      setDeletingAll(false);
    }
  };

  return (
    <div className={card + ' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-black">Player Feedback ({items.length})</div>
          <div className="text-[11px] font-semibold opacity-70">
            Submitted from /feedback
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={filtered.length === 0}
            className={`${btn} bg-emerald-500/90 hover:bg-emerald-400`}
          >
            {copiedAll ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedAll ? 'Copied All' : `Copy All (${filtered.length})`}</span>
          </button>

          {!confirmDeleteAll ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteAll(true)}
              disabled={filtered.length === 0 || deletingAll}
              className={`${btn} bg-rose-500/90 hover:bg-rose-400`}
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete All</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-300/60">
              <button
                type="button"
                onClick={handleDeleteAll}
                disabled={deletingAll}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer inline-flex items-center gap-1"
              >
                {deletingAll && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Delete ({filtered.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAll(false)}
                disabled={deletingAll}
                className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/55 dark:bg-white/10 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className={`${btn} bg-sky-500/90 hover:bg-sky-400`}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-55" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search feedback by player, category, or message..."
          className={input + ' pl-9'}
        />
      </div>

      {statusMsg && (
        <div className="text-xs font-black text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      <div className="max-h-[56vh] overflow-y-auto space-y-2.5 pr-1">
        {loading && <Loader2 className="w-5 h-5 animate-spin mx-auto my-6" />}

        {!loading &&
          filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/70 dark:border-white/15 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-sky-500/20 border border-sky-300/50 text-[10px] font-black uppercase tracking-wider">
                    {item.category}
                  </span>
                  <span className="text-xs font-black truncate">{item.senderName}</span>
                  {isOfficialCubioUser(item.senderName, item.senderId) && <OfficialTag size="xs" />}
                  {isBtUser(item.senderName, item.senderId) && <BtTag size="xs" />}
                  <span className="text-[11px] opacity-65">
                    {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyOne(item)}
                    className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-300" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteOne(item.id)}
                    className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-rose-500/80 hover:bg-rose-500 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              {item.subject && (
                <div className="text-xs font-black">{item.subject}</div>
              )}

              <div className="text-xs font-semibold whitespace-pre-wrap break-words opacity-90 select-text">
                {item.message}
              </div>
            </div>
          ))}

        {!loading && filtered.length === 0 && (
          <div className="text-xs font-bold opacity-65 py-4 text-center">
            No feedback submissions yet.
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ maps & records */

const MapsAndRecordsTab: React.FC = () => {
  const [maps, setMaps] = useState<AdminMapSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Rename ID form
  const [newIdInput, setNewIdInput] = useState('');

  // World Record form
  const [wrHolderInput, setWrHolderInput] = useState('');
  const [wrTimeSecInput, setWrTimeSecInput] = useState('');

  // Pet World Record form
  const [petHolderInput, setPetHolderInput] = useState('');
  const [petTimeSecInput, setPetTimeSecInput] = useState('');
  const [petLabelInput, setPetLabelInput] = useState('');
  const [markVerified, setMarkVerified] = useState(true);

  const loadMaps = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminListMaps(250);
      setMaps(list);
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to load maps.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMaps();
  }, [loadMaps]);

  const selectedMap = useMemo(
    () => maps.find((m) => m.id === selectedId) || null,
    [maps, selectedId]
  );

  const selectMap = useCallback((m: AdminMapSummary) => {
    setSelectedId(m.id);
    setNewIdInput(m.id);
    setWrHolderInput(m.worldRecordHolderName || '');
    setWrTimeSecInput(
      m.worldRecordTimeMs && m.worldRecordTimeMs > 0
        ? (m.worldRecordTimeMs / 1000).toFixed(2)
        : ''
    );
    setPetHolderInput(m.petWorldRecordHolderName || '');
    setPetTimeSecInput(
      m.petWorldRecordTimeMs && m.petWorldRecordTimeMs > 0
        ? (m.petWorldRecordTimeMs / 1000).toFixed(2)
        : ''
    );
    setPetLabelInput(m.petWorldRecordPetsLabel || '');
    setMarkVerified(true);
    setStatusMsg(null);
  }, []);

  const filteredMaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return maps;
    return maps.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.authorName.toLowerCase().includes(q) ||
        (m.worldRecordHolderName || '').toLowerCase().includes(q) ||
        (m.petWorldRecordHolderName || '').toLowerCase().includes(q)
    );
  }, [maps, search]);

  const handleRenameId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMap || busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const updatedId = await adminRenameMapId(selectedMap.id, newIdInput);
      const oldId = selectedMap.id;
      setMaps((prev) =>
        prev.map((m) => (m.id === oldId ? { ...m, id: updatedId } : m))
      );
      setSelectedId(updatedId);
      setNewIdInput(updatedId);
      setStatusMsg({ kind: 'ok', text: `Map ID changed from "${oldId}" to "${updatedId}".` });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not change map ID.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWorldRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMap || busy) return;
    const sec = Number(wrTimeSecInput);
    if (!wrHolderInput.trim()) {
      setStatusMsg({ kind: 'err', text: 'Enter the World Record holder username.' });
      return;
    }
    if (!Number.isFinite(sec) || sec <= 0) {
      setStatusMsg({ kind: 'err', text: 'Enter a valid World Record time in seconds.' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const updated = await adminUpdateMapRecords(selectedMap.id, {
        worldRecord: { action: 'set', holderName: wrHolderInput.trim(), timeMs: Math.round(sec * 1000) },
        markVerified: !selectedMap.verified && markVerified,
      });
      setMaps((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      selectMap(updated);
      setStatusMsg({
        kind: 'ok',
        text: `Updated World Record to ${updated.worldRecordHolderName} (${(
          (updated.worldRecordTimeMs || 0) / 1000
        ).toFixed(2)}s).`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not update World Record.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClearWorldRecord = async () => {
    if (!selectedMap || busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const updated = await adminUpdateMapRecords(selectedMap.id, {
        worldRecord: { action: 'clear' },
      });
      setMaps((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      selectMap(updated);
      setStatusMsg({ kind: 'ok', text: `Cleared World Record on "${updated.title}".` });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not clear World Record.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePetRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMap || busy) return;
    const sec = Number(petTimeSecInput);
    if (!petHolderInput.trim()) {
      setStatusMsg({ kind: 'err', text: 'Enter the Pet World Record holder username.' });
      return;
    }
    if (!Number.isFinite(sec) || sec <= 0) {
      setStatusMsg({ kind: 'err', text: 'Enter a valid Pet World Record time in seconds.' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const updated = await adminUpdateMapRecords(selectedMap.id, {
        petWorldRecord: {
          action: 'set',
          holderName: petHolderInput.trim(),
          timeMs: Math.round(sec * 1000),
          petsLabel: petLabelInput.trim(),
        },
        markVerified: !selectedMap.verified && markVerified,
      });
      setMaps((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      selectMap(updated);
      setStatusMsg({
        kind: 'ok',
        text: `Updated Pet World Record to ${updated.petWorldRecordHolderName} (${(
          (updated.petWorldRecordTimeMs || 0) / 1000
        ).toFixed(2)}s).`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not update Pet World Record.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClearPetRecord = async () => {
    if (!selectedMap || busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const updated = await adminUpdateMapRecords(selectedMap.id, {
        petWorldRecord: { action: 'clear' },
      });
      setMaps((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      selectMap(updated);
      setStatusMsg({ kind: 'ok', text: `Cleared Pet World Record on "${updated.title}".` });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not clear Pet World Record.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div>
          <div className="text-sm font-black">Maps, IDs &amp; World Records</div>
          <div className="text-xs font-semibold opacity-70">
            Rename any map document ID (e.g. cag-abcde) or change/clear World Records and Pet World Records.
          </div>
        </div>
        <button type="button" onClick={() => void loadMaps()} disabled={loading} className={`${btn} bg-sky-500/90 hover:bg-sky-400 shrink-0`}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Refresh
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-black border ${
            statusMsg.kind === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/50 text-rose-800 dark:text-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Map picker */}
        <div className={`${card} lg:col-span-5 space-y-3`}>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, ID, author, or WR holder..."
              className={`${input} pl-9`}
            />
          </div>

          <div className="max-h-[480px] overflow-y-auto space-y-1.5 pr-1">
            {loading && maps.length === 0 ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs font-bold opacity-70">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading maps...
              </div>
            ) : filteredMaps.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold opacity-65">No matching maps.</div>
            ) : (
              filteredMaps.map((m) => {
                const active = m.id === selectedId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMap(m)}
                    className={`w-full text-left px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/70'
                        : 'bg-white/40 dark:bg-white/5 hover:bg-white/65 dark:hover:bg-white/10 border-white/65 dark:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black truncate">{m.title}</span>
                      <span className="font-mono text-[10px] font-bold opacity-70 shrink-0">{m.id}</span>
                    </div>
                    <div className="text-[11px] font-semibold opacity-70 truncate mt-0.5">
                      by {m.authorName}
                      {m.worldRecordHolderName ? ` · WR: ${m.worldRecordHolderName}` : ''}
                      {m.petWorldRecordHolderName ? ` · Pet WR: ${m.petWorldRecordHolderName}` : ''}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Editor pane */}
        <div className="lg:col-span-7 space-y-4">
          {!selectedMap ? (
            <div className={`${card} p-10 text-center text-xs font-bold opacity-70`}>
              Pick a map from the list to rename its ID or edit its World Records.
            </div>
          ) : (
            <>
              <div className={`${card} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black">{selectedMap.title}</div>
                    <div className="text-xs font-semibold opacity-70">
                      Author: {selectedMap.authorName} · {selectedMap.verified ? 'Verified' : 'Unverified'}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-white/60 dark:bg-white/10">
                    {selectedMap.id}
                  </div>
                </div>

                {/* Change Map ID */}
                <form onSubmit={(e) => void handleRenameId(e)} className="pt-2 border-t border-white/50 dark:border-white/10 space-y-2">
                  <div className="text-xs font-black inline-flex items-center gap-1.5">
                    <Edit3 className="w-3.5 h-3.5 text-sky-500" />
                    Change Map ID
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newIdInput}
                      onChange={(e) => setNewIdInput(e.target.value)}
                      placeholder="cag-abcde"
                      className={`${input} font-mono`}
                    />
                    <button
                      type="submit"
                      disabled={busy || !newIdInput.trim() || newIdInput.trim() === selectedMap.id}
                      className={`${btn} bg-sky-500/90 hover:bg-sky-400 shrink-0 justify-center`}
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Rename ID
                    </button>
                  </div>
                  <p className="text-[11px] font-semibold opacity-65">
                    Copies the map to the new ID, deletes the old ID, and updates the owner&apos;s map list, collab doc, and Cubio showcase if referenced.
                  </p>
                </form>
              </div>

              {/* World Record */}
              <form onSubmit={(e) => void handleSaveWorldRecord(e)} className={`${card} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black inline-flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    World Record
                  </div>
                  {selectedMap.worldRecordTimeMs ? (
                    <span className="text-[11px] font-bold opacity-75">
                      Current: {selectedMap.worldRecordHolderName || 'Player'} ({(selectedMap.worldRecordTimeMs / 1000).toFixed(2)}s)
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold opacity-55">None set</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={wrHolderInput}
                    onChange={(e) => setWrHolderInput(e.target.value)}
                    placeholder="Holder username"
                    className={input}
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={wrTimeSecInput}
                    onChange={(e) => setWrTimeSecInput(e.target.value)}
                    placeholder="Time in seconds (e.g. 12.34)"
                    className={input}
                  />
                </div>

                {!selectedMap.verified && (
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markVerified}
                      onChange={(e) => setMarkVerified(e.target.checked)}
                    />
                    Mark map verified (required to count on Leaderboards)
                  </label>
                )}

                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={busy} className={`${btn} bg-amber-500/90 hover:bg-amber-400`}>
                    <Save className="w-4 h-4" />
                    Save World Record
                  </button>
                  {selectedMap.worldRecordTimeMs ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleClearWorldRecord()}
                      className={`${btn} bg-rose-500/85 hover:bg-rose-500`}
                    >
                      <Trash2 className="w-4 h-4" />
                      Clear
                    </button>
                  ) : null}
                </div>
              </form>

              {/* Pet World Record */}
              <form onSubmit={(e) => void handleSavePetRecord(e)} className={`${card} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black inline-flex items-center gap-1.5">
                    <PawPrint className="w-4 h-4 text-violet-500" />
                    Pet World Record
                  </div>
                  {selectedMap.petWorldRecordTimeMs ? (
                    <span className="text-[11px] font-bold opacity-75">
                      Current: {selectedMap.petWorldRecordHolderName || 'Player'} ({(selectedMap.petWorldRecordTimeMs / 1000).toFixed(2)}s)
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold opacity-55">None set</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={petHolderInput}
                    onChange={(e) => setPetHolderInput(e.target.value)}
                    placeholder="Holder username"
                    className={input}
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={petTimeSecInput}
                    onChange={(e) => setPetTimeSecInput(e.target.value)}
                    placeholder="Time (sec)"
                    className={input}
                  />
                  <input
                    type="text"
                    value={petLabelInput}
                    onChange={(e) => setPetLabelInput(e.target.value)}
                    placeholder="Pet label (optional)"
                    className={input}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={busy} className={`${btn} bg-violet-500/90 hover:bg-violet-400`}>
                    <Save className="w-4 h-4" />
                    Save Pet Record
                  </button>
                  {selectedMap.petWorldRecordTimeMs ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleClearPetRecord()}
                      className={`${btn} bg-rose-500/85 hover:bg-rose-500`}
                    >
                      <Trash2 className="w-4 h-4" />
                      Clear
                    </button>
                  ) : null}
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};


