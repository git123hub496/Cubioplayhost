import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  HardDrive,
  Laptop,
  Loader2,
  Lock,
  Monitor,
  Play,
  RefreshCw,
  Server,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';

type TargetPlatform = 'windows' | 'macos' | 'linux' | 'all';
type PackageMode = 'portable' | 'electron';

interface CtctConfig {
  appName: string;
  appId: string;
  versionName: string;
  versionCode: number;
  targetPlatform: TargetPlatform;
  packageMode: PackageMode;
  windowWidth: number;
  windowHeight: number;
  fullscreen: boolean;
  hardwareAccelerated: boolean;
  backgroundColor: string;
}

interface CtctEnvStatus {
  platform: string;
  node: { ok: boolean; version: string };
  npm: { ok: boolean; version: string };
  zipPackager: { ok: boolean; version: string };
  tarPackager: { ok: boolean; version: string };
  hasDist: boolean;
  readyForBuild: boolean;
}

interface CtctServerArtifact {
  fileName: string;
  platform: 'windows' | 'macos' | 'linux' | 'json';
  sizeBytes: number;
  updatedAt: string;
  downloadUrl: string;
}

interface CtctProgressInfo {
  percent: number;
  stage: string;
  startedAt: number | null;
  finishedAt: number | null;
  lastActivityAt: number | null;
  elapsedMs: number;
}

interface CtctStatusResponse {
  ok: boolean;
  running: boolean;
  lastStatus: 'idle' | 'building' | 'done' | 'error';
  progress?: CtctProgressInfo;
  logs: string[];
  lastReport: {
    versionName?: string;
    versionCode?: number;
    artifacts?: Array<{
      platform: 'windows' | 'macos' | 'linux';
      mode?: string;
      fileName: string;
      sizeBytes: number;
      sha256: string;
      builtAt?: string;
    }>;
  } | null;
  lastError: string | null;
  env?: CtctEnvStatus;
  artifacts?: CtctServerArtifact[];
}

interface CtctHistoryEntry {
  id: string;
  platform: 'windows' | 'macos' | 'linux';
  mode?: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  versionName?: string;
  addedAt: string;
}

const FIXED_PACKAGE_ID = 'com.cubio.play';
const STORAGE_CONFIG_KEY = 'cag_ctct_config_v1';
const STORAGE_HISTORY_KEY = 'cag_ctct_history_v1';

const DEFAULT_CONFIG: CtctConfig = {
  appName: 'Cubio',
  appId: FIXED_PACKAGE_ID,
  versionName: '7.0.0',
  versionCode: 70,
  targetPlatform: 'all',
  packageMode: 'portable',
  windowWidth: 1280,
  windowHeight: 720,
  fullscreen: false,
  hardwareAccelerated: true,
  backgroundColor: '#0f172a',
};

const card =
  'rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/15 p-4 sm:p-5 shadow-lg';
const input =
  'w-full px-3 py-2 rounded-xl backdrop-blur-xl bg-white/60 dark:bg-slate-900/45 border border-white/75 dark:border-white/20 text-sm font-semibold outline-none focus:ring-2 focus:ring-sky-400';
const btn =
  'px-4 py-2 rounded-xl backdrop-blur-md text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm';

function loadSavedConfig(): CtctConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return {
      ...DEFAULT_CONFIG,
      ...(JSON.parse(raw) as Partial<CtctConfig>),
      appId: FIXED_PACKAGE_ID,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadSavedHistory(): CtctHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const CopyCommandRow: React.FC<{ label: string; command: string }> = ({ label, command }) => {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(command).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };
  return (
    <div className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 p-2.5 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-[10px] font-black uppercase tracking-wider opacity-65">{label}</div>
        <div className="text-xs font-mono font-semibold truncate">{command}</div>
      </div>
      <button
        type="button"
        onClick={copy}
        className="px-2.5 py-1.5 rounded-xl bg-sky-500/85 hover:bg-sky-400 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
};

export const MonitorCtctTab: React.FC = () => {
  const [config, setConfig] = useState<CtctConfig>(loadSavedConfig);
  const [history, setHistory] = useState<CtctHistoryEntry[]>(loadSavedHistory);
  const [skipWebBuild, setSkipWebBuild] = useState(true);

  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [backendChecking, setBackendChecking] = useState(false);
  const [env, setEnv] = useState<CtctEnvStatus | null>(null);
  const [serverArtifacts, setServerArtifacts] = useState<CtctServerArtifact[]>([]);
  const [building, setBuilding] = useState(false);
  const [buildState, setBuildState] = useState<'idle' | 'building' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState<CtctProgressInfo>({
    percent: 0,
    stage: 'Idle',
    startedAt: null,
    finishedAt: null,
    lastActivityAt: null,
    elapsedMs: 0,
  });
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [logs, setLogs] = useState<string[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);
  const [backendMsg, setBackendMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showConfig, setShowConfig] = useState(true);
  const lastReportRef = useRef<string>('');
  const pollErrorsRef = useRef(0);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify({ ...config, appId: FIXED_PACKAGE_ID }));
    } catch {}
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history.slice(0, 20)));
    } catch {}
  }, [history]);

  const appendHistory = useCallback((entries: CtctHistoryEntry[]) => {
    if (entries.length === 0) return;
    setHistory((prev) => {
      const seen = new Set(prev.map((e) => e.id));
      const fresh = entries.filter((e) => !seen.has(e.id));
      return [...fresh, ...prev].slice(0, 20);
    });
  }, []);

  const pollBackend = useCallback(
    async (silent = false) => {
      if (!silent) setBackendChecking(true);
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/ctct/status', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as CtctStatusResponse;
        pollErrorsRef.current = 0;
        setBackendAvailable(true);
        if (data.env) setEnv(data.env);
        if (Array.isArray(data.artifacts)) setServerArtifacts(data.artifacts);
        const nowRunning = Boolean(data.running) || data.lastStatus === 'building';
        if (wasActiveRef.current && !nowRunning && data.lastStatus === 'idle') {
          setBackendMsg({ ok: false, text: 'Backend restarted before packaging completed. Click Build again.' });
        }
        wasActiveRef.current = nowRunning;
        setBuilding(nowRunning);
        setBuildState(data.lastStatus || 'idle');
        if (data.progress) setProgress(data.progress);
        setNowTick(Date.now());
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setLastError(data.lastError || null);

        const repKey = data.lastReport ? JSON.stringify(data.lastReport.artifacts || []) : '';
        if (repKey && repKey !== lastReportRef.current && data.lastReport?.artifacts) {
          lastReportRef.current = repKey;
          appendHistory(
            data.lastReport.artifacts.map((art) => ({
              id: `${art.sha256.slice(0, 12)}-${art.fileName}`,
              platform: art.platform,
              mode: art.mode,
              fileName: art.fileName,
              sizeBytes: art.sizeBytes,
              sha256: art.sha256,
              versionName: data.lastReport?.versionName,
              addedAt: art.builtAt || new Date().toISOString(),
            }))
          );
        }
      } catch {
        pollErrorsRef.current += 1;
        setNowTick(Date.now());
        if (!wasActiveRef.current || pollErrorsRef.current >= 4) {
          setBackendAvailable(false);
          setBuilding(false);
          if (pollErrorsRef.current >= 4 && wasActiveRef.current) {
            wasActiveRef.current = false;
            setBuildState('error');
            setLastError('Lost connection to backend during CTCT packaging.');
          } else if (!silent) {
            setBackendMsg({
              ok: false,
              text: 'CTCT backend API is not reachable from this host. Run server.ts locally to package desktop builds.',
            });
          }
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (!silent) setBackendChecking(false);
      }
    },
    [appendHistory]
  );

  useEffect(() => {
    void pollBackend(true);
  }, [pollBackend]);

  const activeFlag = building || buildState === 'building';
  useEffect(() => {
    if (!activeFlag) return;
    const pollTimer = window.setInterval(() => void pollBackend(true), 1500);
    const clockTimer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(clockTimer);
    };
  }, [activeFlag, pollBackend]);

  const startBuild = async () => {
    setBackendMsg(null);
    try {
      const res = await fetch('/api/ctct/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: { ...config, appId: FIXED_PACKAGE_ID },
          skipWebBuild: skipWebBuild && Boolean(env?.hasDist),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBackendMsg({ ok: false, text: data?.error || 'Could not start CTCT build.' });
        void pollBackend(true);
        return;
      }
      setBuilding(true);
      setBuildState('building');
      setBackendMsg({
        ok: true,
        text: `Packaging ${config.targetPlatform === 'all' ? 'Windows, macOS, and Linux' : config.targetPlatform} (${config.packageMode}) on the backend...`,
      });
      window.setTimeout(() => void pollBackend(true), 600);
    } catch {
      setBackendMsg({ ok: false, text: 'Could not reach /api/ctct/build on the backend.' });
    }
  };

  const isActive = building || buildState === 'building';
  const progressPct = isActive
    ? Math.max(6, Math.min(99, progress.percent || 6))
    : buildState === 'done'
    ? 100
    : Math.max(0, progress.percent || 0);
  const elapsedDisplay = progress.startedAt
    ? formatElapsed(
        isActive ? nowTick - progress.startedAt : progress.elapsedMs || (progress.finishedAt ? progress.finishedAt - progress.startedAt : 0)
      )
    : '0:00';

  const platformChoices: Array<{ id: TargetPlatform; label: string; ext: string }> = [
    { id: 'windows', label: 'Windows', ext: '.zip' },
    { id: 'macos', label: 'macOS', ext: '.app .zip' },
    { id: 'linux', label: 'Linux', ext: '.tar.gz' },
    { id: 'all', label: 'All 3 OS', ext: 'Win/Mac/Linux' },
  ];

  const primaryCommand = useMemo(
    () =>
      `node scripts/ctct-build.mjs --platform=${config.targetPlatform} --mode=${config.packageMode}${
        skipWebBuild ? ' --skip-web-build' : ''
      }`,
    [config.targetPlatform, config.packageMode, skipWebBuild]
  );

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/85 text-white flex items-center justify-center shadow">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-black">CTCT - Cubio to Computer Translation</div>
              <div className="text-xs font-semibold opacity-75">
                Fast backend desktop packager for Windows, macOS, and Linux. Zero extra SDK setup required.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 text-[11px] font-black font-mono inline-flex items-center gap-1">
              <Lock className="w-3 h-3 opacity-75" /> {FIXED_PACKAGE_ID}
            </span>
            <button
              type="button"
              onClick={() => void pollBackend(false)}
              disabled={backendChecking}
              className={`${btn} bg-slate-700/85 hover:bg-slate-600 text-xs py-1.5 px-3`}
            >
              {backendChecking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
          {['1. Web bundle (dist/)', '2. Stage desktop files', '3. Add OS launchers', '4. Download archive'].map((step) => (
            <div
              key={step}
              className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/65 dark:border-white/15 text-center"
            >
              {step}
            </div>
          ))}
        </div>
      </div>

      {/* Main Backend Runner & Downloads */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={card + ' space-y-3'}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-600 dark:text-sky-300" /> Desktop Backend Runner
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-xl text-[10px] font-black uppercase ${
                backendAvailable === false
                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                  : env?.readyForBuild
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              }`}
            >
              {backendAvailable === false
                ? 'Backend Offline'
                : env?.readyForBuild
                ? 'Ready to Package'
                : 'Checking...'}
            </span>
          </div>

          {env && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
              {[
                { label: 'Node.js 18+', ok: env.node.ok, detail: env.node.version },
                { label: 'ZIP (Win/Mac)', ok: env.zipPackager.ok, detail: env.zipPackager.ok ? 'Ready' : 'Missing' },
                { label: 'TAR (Linux)', ok: env.tarPackager.ok, detail: env.tarPackager.ok ? 'Ready' : 'Missing' },
                { label: 'dist/ bundle', ok: env.hasDist, detail: env.hasDist ? 'Present' : 'Built on run' },
              ].map((row) => (
                <div
                  key={row.label}
                  className="p-2 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 flex items-center gap-2"
                >
                  {row.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-black text-[11px]">{row.label}</div>
                    <div className="text-[10px] opacity-70 truncate">{row.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Target OS quick selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black uppercase tracking-wider opacity-70">Target Operating System</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {platformChoices.map((p) => {
                const selected = config.targetPlatform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, targetPlatform: p.id }))}
                    className={`p-2 rounded-2xl border text-left cursor-pointer transition backdrop-blur-xl ${
                      selected
                        ? 'bg-sky-500/85 text-white border-sky-300 shadow'
                        : 'bg-white/45 dark:bg-white/5 border-white/65 dark:border-white/15 hover:bg-white/65 dark:hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-black flex items-center gap-1.5">
                      <Laptop className="w-3.5 h-3.5 shrink-0" /> {p.label}
                    </div>
                    <div className={`text-[10px] font-semibold ${selected ? 'text-white/85' : 'opacity-65'}`}>
                      {p.ext}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode + Fast toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-2xl p-1 bg-white/45 dark:bg-white/5 border border-white/65 dark:border-white/15 gap-1">
              {(['portable', 'electron'] as PackageMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, packageMode: mode }))}
                  className={`px-3 py-1 rounded-xl text-xs font-black cursor-pointer transition ${
                    config.packageMode === mode
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'hover:bg-white/40 dark:hover:bg-white/10'
                  }`}
                >
                  {mode === 'portable' ? 'Portable App' : 'Electron Kit'}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipWebBuild}
                onChange={(e) => setSkipWebBuild(e.target.checked)}
                className="rounded accent-sky-500"
              />
              <span>Fast reuse dist/</span>
            </label>
          </div>

          <div className="text-[11px] font-semibold opacity-75">
            {config.packageMode === 'portable'
              ? 'Portable App ships ready-to-launch Windows, macOS (.app), and Linux wrappers that run immediately.'
              : 'Electron Kit includes Portable App files plus electron-builder scripts to compile native .exe, .dmg, and .AppImage files.'}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void startBuild()}
              disabled={isActive || backendAvailable === false}
              className={`${btn} bg-emerald-500/90 hover:bg-emerald-400`}
            >
              {isActive ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>
                {isActive
                  ? 'Packaging on Backend...'
                  : `Build ${config.targetPlatform === 'all' ? 'All Desktops' : config.targetPlatform}`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className={`${btn} bg-slate-600/80 hover:bg-slate-500 text-xs`}
            >
              {showConfig ? 'Hide Window Settings' : 'Window Settings'}
            </button>
          </div>

          {/* Live Progress Bar & Active Indicator */}
          <div className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-black min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  {isActive && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                      isActive
                        ? 'bg-emerald-500'
                        : buildState === 'done'
                        ? 'bg-sky-500'
                        : buildState === 'error'
                        ? 'bg-rose-500'
                        : 'bg-slate-400 dark:bg-slate-500'
                    }`}
                  />
                </span>
                <span className="uppercase tracking-wider text-[10px]">
                  {isActive ? 'Active' : buildState === 'done' ? 'Done' : buildState === 'error' ? 'Failed' : 'Idle'}
                </span>
                <span className="font-semibold opacity-80 truncate">{progress.stage || 'Idle'}</span>
              </div>
              <div className="font-mono text-[11px] font-black opacity-75 shrink-0">
                {progressPct}% · {elapsedDisplay}
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  buildState === 'error'
                    ? 'bg-rose-500'
                    : buildState === 'done'
                    ? 'bg-sky-500'
                    : 'bg-emerald-500'
                } ${isActive ? 'animate-pulse' : ''}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {backendMsg && (
            <div
              className={`rounded-2xl p-2.5 text-xs font-bold border ${
                backendMsg.ok
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-800 dark:text-rose-200'
              }`}
            >
              {backendMsg.text}
            </div>
          )}

          {lastError && (
            <div className="rounded-2xl p-2.5 text-xs font-bold bg-rose-500/15 border border-rose-400/40 text-rose-800 dark:text-rose-200">
              Last error: {lastError}
            </div>
          )}
        </div>

        {/* Downloads & Live Logs */}
        <div className={card + ' space-y-3'}>
          <div className="text-sm font-black flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-300" /> Desktop Downloads
          </div>
          {serverArtifacts.length === 0 ? (
            <div className="rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 p-4 text-xs font-semibold opacity-75">
              No desktop bundles built yet. Pick Windows, macOS, Linux, or All 3 OS and click Build.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {serverArtifacts.map((art) => (
                <div
                  key={art.fileName}
                  className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate">{art.fileName}</div>
                    <div className="text-[10px] font-semibold opacity-70 uppercase">
                      {art.platform} · {formatSize(art.sizeBytes)} · {new Date(art.updatedAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <a
                    href={art.downloadUrl}
                    download={art.fileName}
                    className="px-3 py-1.5 rounded-xl bg-sky-500/90 hover:bg-sky-400 text-white text-xs font-black inline-flex items-center gap-1 shrink-0 transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-black uppercase tracking-wider opacity-70 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" /> Live Output Log
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-white/15 p-2.5 max-h-44 overflow-y-auto font-mono text-[11px] text-slate-200 space-y-0.5">
              {logs.length === 0 ? (
                <div className="opacity-55">No build logs yet.</div>
              ) : (
                logs.map((line, i) => (
                  <div key={`${i}-${line.slice(0, 12)}`} className="break-all">
                    {line}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Window Configuration */}
      {showConfig && (
        <div className={card + ' space-y-3'}>
          <div className="text-sm font-black">Desktop Window Configuration</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-bold">
            <label className="space-y-1">
              <span>App Name</span>
              <input
                type="text"
                value={config.appName}
                onChange={(e) => setConfig((p) => ({ ...p, appName: e.target.value }))}
                className={input}
              />
            </label>
            <label className="space-y-1">
              <span>Package ID (locked)</span>
              <input type="text" value={FIXED_PACKAGE_ID} readOnly className={input + ' font-mono opacity-80'} />
            </label>
            <label className="space-y-1">
              <span>Version Name</span>
              <input
                type="text"
                value={config.versionName}
                onChange={(e) => setConfig((p) => ({ ...p, versionName: e.target.value }))}
                className={input}
              />
            </label>
            <label className="space-y-1">
              <span>Build Number</span>
              <input
                type="number"
                min={1}
                value={config.versionCode}
                onChange={(e) => setConfig((p) => ({ ...p, versionCode: Number(e.target.value) || 1 }))}
                className={input}
              />
            </label>
            <label className="space-y-1">
              <span>Window Width</span>
              <input
                type="number"
                min={640}
                max={3840}
                value={config.windowWidth}
                onChange={(e) => setConfig((p) => ({ ...p, windowWidth: Number(e.target.value) || 1280 }))}
                className={input}
              />
            </label>
            <label className="space-y-1">
              <span>Window Height</span>
              <input
                type="number"
                min={480}
                max={2160}
                value={config.windowHeight}
                onChange={(e) => setConfig((p) => ({ ...p, windowHeight: Number(e.target.value) || 720 }))}
                className={input}
              />
            </label>
            <label className="flex items-center gap-2 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.fullscreen}
                onChange={(e) => setConfig((p) => ({ ...p, fullscreen: e.target.checked }))}
                className="rounded accent-sky-500"
              />
              <span>Launch fullscreen</span>
            </label>
            <label className="flex items-center gap-2 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.hardwareAccelerated}
                onChange={(e) => setConfig((p) => ({ ...p, hardwareAccelerated: e.target.checked }))}
                className="rounded accent-sky-500"
              />
              <span>Hardware acceleration</span>
            </label>
          </div>
        </div>
      )}

      {/* Terminal Commands & History */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={card + ' space-y-2.5'}>
          <div className="text-sm font-black flex items-center gap-2">
            <Terminal className="w-4 h-4 text-sky-600 dark:text-sky-300" /> Terminal Commands
          </div>
          <CopyCommandRow label="Check CTCT environment" command="npm run ctct:check" />
          <CopyCommandRow label="Build current selection" command={primaryCommand} />
          <CopyCommandRow label="Build all 3 OS (shortcut)" command="npm run ctct:all" />
          <CopyCommandRow label="Windows only" command="npm run ctct:win" />
          <CopyCommandRow label="macOS only" command="npm run ctct:mac" />
          <CopyCommandRow label="Linux only" command="npm run ctct:linux" />
        </div>

        <div className={card + ' space-y-2.5'}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black">Build History</div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-xs font-black text-rose-600 dark:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <div className="text-xs font-semibold opacity-70">Completed CTCT builds appear here with SHA-256 checksums.</div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 text-xs space-y-0.5"
                >
                  <div className="flex justify-between gap-2 font-black">
                    <span className="truncate">{h.fileName}</span>
                    <span className="opacity-70 shrink-0 uppercase">{h.platform}</span>
                  </div>
                  <div className="text-[10px] opacity-70 font-semibold">
                    {formatSize(h.sizeBytes)} · {h.mode || 'portable'} · {new Date(h.addedAt).toLocaleString()}
                  </div>
                  <div className="text-[10px] font-mono opacity-60 truncate">SHA-256: {h.sha256}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
