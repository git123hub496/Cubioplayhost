import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import {
  Activity,
  AlertTriangle,
  Database,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Repeat,
  Search,
} from 'lucide-react';
import { db } from '../firebase';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  DeviceRecord,
  DeviceWarning,
  MONITORED_COLLECTIONS,
  StorageReport,
  WarningSeverity,
  adminDeleteDoc,
  adminReadDoc,
  adminTransferMap,
  adminWriteDoc,
  buildStorageReport,
  deleteWarning,
  formatBytes,
  isCubioAdmin,
  listRecentDevices,
  listRecentWarnings,
  sendWarning,
} from '../services/adminService';

type Tab = 'storage' | 'data' | 'transfer' | 'warnings';

const card =
  'rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-4 sm:p-5 shadow-lg';
const input =
  'w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-900/50 border border-white/70 dark:border-white/20 text-sm font-semibold outline-none focus:ring-2 focus:ring-sky-400';
const btn =
  'px-4 py-2 rounded-xl text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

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

  if (!allowed) {
    // Do not reveal that a monitor exists.
    return (
      <FullScreenGlassShell title="Not found" onBack={onBack} backLabel="Home">
        <div className={card + ' text-sm font-bold'}>There is nothing here.</div>
      </FullScreenGlassShell>
    );
  }

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'storage', label: 'Storage', icon: <Activity className="w-4 h-4" /> },
    { id: 'data', label: 'Browse & edit', icon: <Database className="w-4 h-4" /> },
    { id: 'transfer', label: 'Transfer', icon: <Repeat className="w-4 h-4" /> },
    { id: 'warnings', label: 'Warnings', icon: <AlertTriangle className="w-4 h-4" /> },
  ];

  return (
    <FullScreenGlassShell
      title="Monitor"
      subtitle="Cubio only"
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
              className={`px-4 py-2 rounded-2xl text-sm font-black inline-flex items-center gap-2 cursor-pointer border ${
                tab === t.id
                  ? 'bg-sky-500 text-white border-sky-300'
                  : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/20'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'storage' && <StorageTab />}
        {tab === 'data' && <DataTab />}
        {tab === 'transfer' && <TransferTab />}
        {tab === 'warnings' && <WarningsTab />}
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
          {report ? `Updated ${new Date(report.generatedAt).toLocaleTimeString()}` : 'Loading…'}
        </div>
        <button type="button" onClick={load} disabled={loading} className={`${btn} bg-sky-500 hover:bg-sky-400`}>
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
            <p className="text-[11px] font-semibold opacity-60 pt-1">
              Sizes are estimates from the stored JSON, not Firebase's billing numbers. Check the Firebase
              console for exact quota use.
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

/* ------------------------------------------------------------------ browse & edit */

const DataTab: React.FC = () => {
  const [col, setCol] = useState<string>('maps');
  const [rows, setRows] = useState<Array<{ id: string; data: Record<string, unknown> }>>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [editorText, setEditorText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setSelected(null);
    setMsg(null);
    try {
      const snap = await getDocs(query(collection(db, col), limit(500)));
      setRows(snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> })));
    } catch (e) {
      setRows([]);
      setMsg({ ok: false, text: `Could not load ${col}.` });
    } finally {
      setLoading(false);
    }
  }, [col]);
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
      void load();
    } catch {
      setMsg({ ok: false, text: 'Delete failed.' });
    }
  };

  return (
    <div className="grid lg:grid-cols-5 gap-4">
      <div className={card + ' lg:col-span-2 space-y-3'}>
        <select value={col} onChange={(e) => setCol(e.target.value)} className={input}>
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
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold truncate cursor-pointer border ${
                  selected === r.id
                    ? 'bg-sky-500/25 border-sky-300'
                    : 'bg-white/50 dark:bg-white/5 border-transparent hover:bg-white/80 dark:hover:bg-white/10'
                }`}
              >
                <span className="font-mono">{r.id}</span>
                {typeof r.data.title === 'string' || typeof r.data.name === 'string' ? (
                  <span className="opacity-60"> · {String(r.data.title || r.data.name)}</span>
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
              <button type="button" onClick={save} className={`${btn} bg-emerald-500 hover:bg-emerald-400`}>
                <Save className="w-4 h-4" /> Save
              </button>
              <button type="button" onClick={remove} className={`${btn} bg-rose-500 hover:bg-rose-400`}>
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </>
        ) : (
          <div className="text-sm font-bold opacity-70">Pick a document to view or edit it.</div>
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
  const [mapId, setMapId] = useState('');
  const [owner, setOwner] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const name = await adminTransferMap(mapId.trim(), owner.trim());
      setMsg({ ok: true, text: `Map ${mapId.trim()} now belongs to ${name}.` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Transfer failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={card + ' space-y-3 max-w-xl'}>
      <div className="text-sm font-black">Transfer a map to another player</div>
      <p className="text-xs font-semibold opacity-70">
        Works on any map, no password or ownership check. For wallets, pets, or anything else, use
        Browse &amp; edit.
      </p>
      <input value={mapId} onChange={(e) => setMapId(e.target.value)} placeholder="Map code (e.g. CAG-ABC123)" className={input} />
      <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="New owner's username" className={input} />
      <button
        type="button"
        onClick={run}
        disabled={busy || !mapId.trim() || !owner.trim()}
        className={`${btn} bg-violet-500 hover:bg-violet-400`}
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

const WarningsTab: React.FC = () => {
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [history, setHistory] = useState<DeviceWarning[]>([]);
  const [mode, setMode] = useState<'all' | 'user' | 'device'>('user');
  const [username, setUsername] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [severity, setSeverity] = useState<WarningSeverity>('warning');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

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
        <div className="text-sm font-black">Send a warning</div>
        <div className="flex gap-2 flex-wrap">
          {(['user', 'device', 'all'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border ${
                mode === m ? 'bg-sky-500 text-white border-sky-300' : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/20'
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
            <option value="">Choose a device…</option>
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
        <button type="button" onClick={send} disabled={busy || !message.trim()} className={`${btn} bg-amber-500 hover:bg-amber-400`}>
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
            <div key={w.id} className="rounded-xl bg-white/50 dark:bg-white/5 p-2.5 text-xs font-semibold space-y-1">
              <div className="flex justify-between gap-2">
                <span className="font-black uppercase">
                  {w.severity} → {w.targetLabel}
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
