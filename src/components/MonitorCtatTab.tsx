import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileArchive,
  FolderOpen,
  HardDrive,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Server,
  Shield,
  Smartphone,
  Square,
  Terminal,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';

type TargetFormat = 'apk' | 'aab' | 'both';
type BuildMode = 'debug' | 'release';
type Orientation = 'sensorLandscape' | 'portrait' | 'unspecified';

interface CtatConfig {
  appName: string;
  appId: string;
  versionName: string;
  versionCode: number;
  targetFormat: TargetFormat;
  buildMode: BuildMode;
  orientation: Orientation;
  hardwareAccelerated: boolean;
  keepScreenOn: boolean;
  allowCleartext: boolean;
  webDir: string;
  outputDir: string;
  copyRootDebugApk: boolean;
  backgroundColor: string;
}

interface CtatEnvStatus {
  platform: string;
  node: { ok: boolean; version: string };
  npm: { ok: boolean; version: string };
  java: { ok: boolean; version: string };
  androidSdk: { ok: boolean; path: string };
  adb: { ok: boolean };
  releaseSigningConfigured: boolean;
  hasDist: boolean;
  hasWorkspace: boolean;
  readyForBuild: boolean;
}

interface CtatServerArtifact {
  fileName: string;
  format: 'apk' | 'aab' | 'json';
  sizeBytes: number;
  updatedAt: string;
  downloadUrl: string;
}

interface CtatProgressInfo {
  percent: number;
  stage: string;
  startedAt: number | null;
  finishedAt: number | null;
  lastActivityAt: number | null;
  elapsedMs: number;
  secondsSinceLog?: number;
  processAlive?: boolean;
}

interface CtatStatusResponse {
  ok: boolean;
  running: boolean;
  lastStatus: 'idle' | 'building' | 'done' | 'error';
  progress?: CtatProgressInfo;
  logs: string[];
  lastReport: {
    versionName?: string;
    versionCode?: number;
    artifacts?: Array<{
      format: 'apk' | 'aab';
      mode?: string;
      fileName: string;
      sizeBytes: number;
      sha256: string;
      builtAt?: string;
    }>;
  } | null;
  lastError: string | null;
  env?: CtatEnvStatus;
  artifacts?: CtatServerArtifact[];
}

interface CtatHistoryEntry {
  id: string;
  format: 'apk' | 'aab';
  mode?: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  versionName?: string;
  versionCode?: number;
  addedAt: string;
}

const FIXED_PACKAGE_ID = 'com.cubio.play';
const STORAGE_CONFIG_KEY = 'cag_ctat_config_v1';
const STORAGE_HISTORY_KEY = 'cag_ctat_history_v1';

const DEFAULT_CONFIG: CtatConfig = {
  appName: 'Cubio',
  appId: FIXED_PACKAGE_ID,
  versionName: '7.0.0',
  versionCode: 70,
  targetFormat: 'apk',
  buildMode: 'debug',
  orientation: 'sensorLandscape',
  hardwareAccelerated: true,
  keepScreenOn: true,
  allowCleartext: true,
  webDir: 'dist',
  outputDir: 'public/downloads',
  copyRootDebugApk: true,
  backgroundColor: '#0f172a',
};

const card =
  'rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/15 p-4 sm:p-5 shadow-lg';
const input =
  'w-full px-3 py-2 rounded-xl backdrop-blur-xl bg-white/60 dark:bg-slate-900/45 border border-white/75 dark:border-white/20 text-sm font-semibold outline-none focus:ring-2 focus:ring-sky-400';
const btn =
  'px-4 py-2 rounded-xl backdrop-blur-md text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm';

function loadSavedConfig(): CtatConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return {
      ...DEFAULT_CONFIG,
      ...(JSON.parse(raw) as Partial<CtatConfig>),
      appId: FIXED_PACKAGE_ID,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function loadSavedHistory(): CtatHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function computeSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function triggerDownloadText(fileName: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const CopyCommandRow: React.FC<{ label: string; command: string }> = ({ label, command }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-black uppercase tracking-wider opacity-65">{label}</div>
      <div className="flex gap-2">
        <input
          readOnly
          value={command}
          onFocus={(e) => e.currentTarget.select()}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900/80 text-white font-mono text-xs outline-none"
        />
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(command);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            } catch {}
          }}
          className="px-3 py-2 rounded-xl bg-sky-500/90 hover:bg-sky-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
};

export const MonitorCtatTab: React.FC = () => {
  const [config, setConfig] = useState<CtatConfig>(() => loadSavedConfig());
  const [history, setHistory] = useState<CtatHistoryEntry[]>(() => loadSavedHistory());
  const [copiedJson, setCopiedJson] = useState(false);

  // Backend CTAT runner state (/api/ctat/*)
  const [backendChecking, setBackendChecking] = useState(false);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [status, setStatus] = useState<CtatStatusResponse | null>(null);
  const [backendMsg, setBackendMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [building, setBuilding] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [skipWebBuild, setSkipWebBuild] = useState(false);
  const [pollErrors, setPollErrors] = useState(0);
  const wasActiveRef = useRef(false);
  const pollErrorsRef = useRef(0);

  // Optional local runner commands drawer
  const [showLocalRunner, setShowLocalRunner] = useState(false);
  const [cmdShell, setCmdShell] = useState<'unix' | 'ps' | 'cmd' | 'repo'>('unix');

  // File inspector
  const [inspecting, setInspecting] = useState(false);
  const [inspectMsg, setInspectMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch {}
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history.slice(0, 20)));
    } catch {}
  }, [history]);

  const appendHistory = useCallback((entries: CtatHistoryEntry[]) => {
    if (entries.length === 0) return;
    setHistory((prev) => {
      const seen = new Set(prev.map((x) => `${x.fileName}:${x.sha256}`));
      const fresh = entries.filter((x) => !seen.has(`${x.fileName}:${x.sha256}`));
      return [...fresh, ...prev].slice(0, 20);
    });
  }, []);

  const pollBackend = useCallback(
    async (silent = false) => {
      if (!silent) setBackendChecking(true);
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/ctat/status', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Backend status returned ${res.status}`);
        const data = (await res.json()) as CtatStatusResponse;
        pollErrorsRef.current = 0;
        setPollErrors(0);
        setBackendAvailable(true);
        setStatus(data);
        setNowTick(Date.now());
        const nowRunning = Boolean(data.running) || data.lastStatus === 'building';
        if (wasActiveRef.current && !nowRunning && data.lastStatus === 'idle') {
          setBackendMsg({
            ok: false,
            text: 'The backend server restarted before the build finished (often due to low memory during Gradle). Retry with Fast rebuild enabled, or build locally.',
          });
        }
        wasActiveRef.current = nowRunning;
        setBuilding(nowRunning);

        if (data.lastReport?.versionCode && Number(data.lastReport.versionCode) > 0) {
          const reportedCode = Number(data.lastReport.versionCode);
          setConfig((prev) => (reportedCode > prev.versionCode ? { ...prev, versionCode: reportedCode } : prev));
        }

        if (data.lastReport?.artifacts?.length) {
          appendHistory(
            data.lastReport.artifacts.map((art) => ({
              id: `srv_${art.fileName}_${String(art.sha256 || '').slice(0, 8)}`,
              format: art.format === 'aab' ? 'aab' : 'apk',
              mode: art.mode,
              fileName: art.fileName,
              sizeBytes: art.sizeBytes,
              sha256: art.sha256,
              versionName: data.lastReport?.versionName,
              versionCode: data.lastReport?.versionCode,
              addedAt: art.builtAt || new Date().toISOString(),
            }))
          );
        }
      } catch {
        pollErrorsRef.current += 1;
        setPollErrors(pollErrorsRef.current);
        setNowTick(Date.now());
        // Only treat backend as offline after 4 consecutive failed polls while building
        // so brief CPU spikes during Gradle DEXing do not freeze the progress clock.
        if (!wasActiveRef.current || pollErrorsRef.current >= 4) {
          setBackendAvailable(false);
          if (pollErrorsRef.current >= 4 && wasActiveRef.current) {
            wasActiveRef.current = false;
            setBuilding(false);
            setStatus((prev) =>
              prev
                ? {
                    ...prev,
                    running: false,
                    lastStatus: 'error',
                    lastError: 'Lost connection to backend during Gradle build.',
                    progress: prev.progress
                      ? { ...prev.progress, stage: 'Connection lost (check server)' }
                      : undefined,
                  }
                : prev
            );
            setBackendMsg({
              ok: false,
              text: 'Lost connection to backend while Gradle was running. Click Refresh Backend to check if it restarted.',
            });
          } else if (!silent) {
            setBuilding(false);
            setBackendMsg({
              ok: false,
              text: 'CTAT backend API is not reachable from this host (static site). Download the existing APK or run server.ts locally.',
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

  const activeFlag = building || status?.lastStatus === 'building';
  useEffect(() => {
    if (!activeFlag) return;
    const pollTimer = window.setInterval(() => {
      void pollBackend(true);
    }, 2000);
    const clockTimer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(clockTimer);
    };
  }, [activeFlag, pollBackend]);

  const startBackendBuild = async (syncOnly = false) => {
    setBackendMsg(null);
    try {
      const res = await fetch('/api/ctat/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: { ...config, appId: FIXED_PACKAGE_ID },
          syncOnly,
          skipWebBuild: skipWebBuild && Boolean(env?.hasDist),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBackendMsg({
          ok: false,
          text: data?.error || 'Could not start CTAT backend build.',
        });
        void pollBackend(true);
        return;
      }
      setBuilding(true);
      setBackendMsg({
        ok: true,
        text: syncOnly
          ? 'Syncing web bundle into Android project on the backend...'
          : `Building ${config.targetFormat.toUpperCase()} (${config.buildMode}) on the backend...`,
      });
      window.setTimeout(() => void pollBackend(true), 700);
    } catch {
      setBackendMsg({
        ok: false,
        text: 'Could not reach /api/ctat/build on the backend.',
      });
    }
  };

  const startSdkSetup = async () => {
    setBackendMsg(null);
    try {
      const res = await fetch('/api/ctat/setup', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setBackendMsg({
          ok: false,
          text: data?.error || 'Could not start Android SDK setup.',
        });
        return;
      }
      setBuilding(true);
      setBackendMsg({
        ok: true,
        text: 'Installing OpenJDK 21 and Android SDK on the backend server...',
      });
      window.setTimeout(() => void pollBackend(true), 700);
    } catch {
      setBackendMsg({
        ok: false,
        text: 'Could not reach /api/ctat/setup on the backend.',
      });
    }
  };

  const configJsonText = useMemo(() => JSON.stringify(config, null, 2), [config]);
  const buildCommand = useMemo(
    () => `node scripts/ctat-build.mjs --format=${config.targetFormat} --mode=${config.buildMode}`,
    [config.targetFormat, config.buildMode]
  );

  const handleImportFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setInspecting(true);
    setInspectMsg(null);
    try {
      const imported: CtatHistoryEntry[] = [];
      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.json')) {
          const text = await file.text();
          const parsed = JSON.parse(text) as CtatStatusResponse['lastReport'];
          if (Array.isArray(parsed?.artifacts) && parsed.artifacts.length > 0) {
            for (const art of parsed.artifacts) {
              imported.push({
                id: `rep_${art.fileName}_${String(art.sha256 || '').slice(0, 8)}`,
                format: art.format === 'aab' ? 'aab' : 'apk',
                mode: art.mode,
                fileName: art.fileName,
                sizeBytes: Number(art.sizeBytes || 0),
                sha256: String(art.sha256 || ''),
                versionName: parsed?.versionName,
                versionCode: parsed?.versionCode,
                addedAt: art.builtAt || new Date().toISOString(),
              });
            }
          } else {
            throw new Error('JSON file is not a ctat-build-report.json report.');
          }
        } else if (lower.endsWith('.apk') || lower.endsWith('.aab')) {
          const sha256 = await computeSha256(file);
          imported.push({
            id: `imp_${Date.now().toString(36)}_${sha256.slice(0, 8)}`,
            format: lower.endsWith('.aab') ? 'aab' : 'apk',
            mode: lower.includes('release') ? 'release' : 'debug',
            fileName: file.name,
            sizeBytes: file.size,
            sha256,
            versionName: config.versionName,
            versionCode: config.versionCode,
            addedAt: new Date(file.lastModified || Date.now()).toISOString(),
          });
        } else {
          throw new Error(`Unsupported file "${file.name}". Drop an .apk, .aab, or ctat-build-report.json.`);
        }
      }
      appendHistory(imported);
      setInspectMsg({
        ok: true,
        text: `Verified ${imported.length} file${imported.length === 1 ? '' : 's'} with SHA-256 and saved to build history.`,
      });
    } catch (err) {
      setInspectMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not inspect that file.',
      });
    } finally {
      setInspecting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const env = status?.env;
  const serverArtifacts = status?.artifacts || [];
  const progress = status?.progress;
  const buildState = status?.lastStatus || 'idle';
  const isActive = building || buildState === 'building';
  const progressPct = isActive
    ? Math.max(5, Math.min(99, progress?.percent ?? 5))
    : buildState === 'done'
    ? 100
    : progress?.percent ?? 0;
  const stageText = isActive
    ? progress?.stage || 'Running CTAT build...'
    : buildState === 'done'
    ? progress?.stage || 'Build complete — ready to download'
    : buildState === 'error'
    ? progress?.stage || 'Build failed'
    : 'Idle — ready when you click Build';
  const elapsedMs = progress?.startedAt
    ? Math.max(0, (isActive ? nowTick : progress.finishedAt || nowTick) - progress.startedAt)
    : 0;

  return (
    <div className="space-y-4">
      {/* Header overview */}
      <div className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-sky-600 dark:text-sky-300" />
              <h2 className="text-lg font-black">CTAT — Cubio to Android Translation</h2>
            </div>
            <p className="text-xs font-semibold opacity-80 max-w-2xl">
              Runs the Android translation commands directly on your backend server so you can click
              build and download the finished <b>APK</b> or <b>AAB</b> right from this page.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void pollBackend(false)}
              disabled={backendChecking}
              className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              {backendChecking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh Backend</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-[11px] font-black">
          {[
            '1. Cubio Source',
            '2. Vite dist/',
            '3. Capacitor Bridge',
            '4. Gradle Build',
            '5. Direct Download',
          ].map((step) => (
            <div
              key={step}
              className="py-2 px-2 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/60 dark:border-white/15"
            >
              {step}
            </div>
          ))}
        </div>
      </div>

      {/* Primary Backend Build Control & Downloads */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={card + ' space-y-3'}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-600 dark:text-sky-300" /> Backend Build Runner
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-xl text-[10px] font-black uppercase ${
                env?.readyForBuild
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              }`}
            >
              {backendAvailable === false
                ? 'Backend Offline'
                : env?.readyForBuild
                ? 'Ready to Build'
                : 'SDK Missing on Host'}
            </span>
          </div>

          {env && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
              {[
                { label: 'Node.js 18+', ok: env.node.ok, detail: env.node.version },
                { label: 'Java JDK', ok: env.java.ok, detail: env.java.ok ? 'Installed' : 'Missing' },
                { label: 'Android SDK', ok: env.androidSdk.ok, detail: env.androidSdk.ok ? 'Installed' : 'Missing' },
                { label: 'adb', ok: env.adb.ok, detail: env.adb.ok ? 'Ready' : 'Optional' },
                { label: 'dist/ bundle', ok: env.hasDist, detail: env.hasDist ? 'Present' : 'Built on run' },
                {
                  label: 'Release Key',
                  ok: env.releaseSigningConfigured,
                  detail: env.releaseSigningConfigured ? 'Env set' : 'Debug only',
                },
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

          {env && !env.readyForBuild && (
            <div className="rounded-2xl backdrop-blur-xl bg-amber-500/15 border border-amber-400/40 p-3 text-xs font-semibold space-y-2">
              <div className="font-black text-amber-800 dark:text-amber-200">
                Android SDK / Java JDK is not installed on this server
              </div>
              <p className="opacity-85">
                Click the button below to install OpenJDK 21 and the Android SDK on this Linux
                backend automatically (takes about 30 seconds). Note: temporary preview servers may
                reset tools when restarted.
              </p>
              <button
                type="button"
                onClick={() => void startSdkSetup()}
                disabled={isActive || backendAvailable === false}
                className={`${btn} bg-amber-600/90 hover:bg-amber-500 text-xs py-1.5 px-3`}
              >
                {isActive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>Install Java &amp; Android SDK</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void startBackendBuild(false)}
              disabled={isActive || backendAvailable === false}
              className={`${btn} bg-emerald-500/90 hover:bg-emerald-400`}
            >
              {isActive ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>
                {isActive
                  ? 'Building on Backend...'
                  : `Build ${config.targetFormat.toUpperCase()} (${config.buildMode})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void startBackendBuild(true)}
              disabled={isActive || backendAvailable === false}
              className={`${btn} bg-violet-500/90 hover:bg-violet-400 text-xs`}
            >
              <FolderOpen className="w-3.5 h-3.5" /> Sync Only
            </button>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none px-2 py-1">
              <input
                type="checkbox"
                checked={skipWebBuild}
                onChange={(e) => setSkipWebBuild(e.target.checked)}
                className="rounded accent-emerald-500"
              />
              <span>Fast rebuild (reuse dist/)</span>
            </label>
            {isActive && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await fetch('/api/ctat/cancel', { method: 'POST' });
                    setBackendMsg({ ok: false, text: 'Stopping active CTAT build...' });
                    window.setTimeout(() => void pollBackend(true), 600);
                  } catch {
                    setBackendMsg({ ok: false, text: 'Could not reach /api/ctat/cancel.' });
                  }
                }}
                className={`${btn} bg-rose-500/90 hover:bg-rose-400 text-xs py-1.5 px-3`}
              >
                <Square className="w-3.5 h-3.5" /> Stop Build
              </button>
            )}
          </div>

          {/* Live Active Status & Progress Bar */}
          <div className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-black min-w-0">
                <span
                  className={`relative flex h-2.5 w-2.5 shrink-0 ${
                    isActive ? '' : ''
                  }`}
                >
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
                  {isActive
                    ? 'Active'
                    : buildState === 'done'
                    ? 'Done'
                    : buildState === 'error'
                    ? 'Failed'
                    : 'Idle'}
                </span>
                <span className="font-semibold opacity-80 truncate">{stageText}</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold opacity-80 shrink-0">
                {progress?.startedAt && <span>{formatElapsed(elapsedMs)}</span>}
                <span>{progressPct}%</span>
              </div>
            </div>
            <div className="h-3 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className={`h-full rounded-full transition-all duration-500 ${
                  isActive
                    ? 'bg-emerald-500 animate-pulse'
                    : buildState === 'done'
                    ? 'bg-sky-500'
                    : buildState === 'error'
                    ? 'bg-rose-500'
                    : 'bg-slate-400/50'
                }`}
              />
            </div>
            {isActive && progress?.lastActivityAt && (
              <div className="text-[10px] font-semibold flex flex-wrap items-center justify-between gap-2">
                {(() => {
                  const silentSec = Math.max(0, Math.floor((nowTick - progress.lastActivityAt) / 1000));
                  const stalled = silentSec >= 120;
                  return (
                    <>
                      <span className={pollErrors > 0 || stalled ? 'text-amber-600 dark:text-amber-300 font-black' : 'opacity-70'}>
                        {pollErrors > 0
                          ? `Reconnecting to backend (retry ${pollErrors}/4)...`
                          : stalled
                          ? `No new output for ${formatElapsed(silentSec * 1000)} — may be stalled (click Stop Build to retry)`
                          : silentSec >= 20
                          ? `Last output ${silentSec}s ago (Gradle runs DEX/packaging silently)`
                          : `Last output ${silentSec}s ago`}
                      </span>
                      {progress.processAlive !== undefined && (
                        <span className="font-mono opacity-65">
                          {progress.processAlive ? 'Process alive' : 'Finishing'}
                        </span>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          {backendMsg && (
            <div
              className={`text-xs font-bold px-3 py-2 rounded-xl backdrop-blur-xl border ${
                backendMsg.ok
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-800 dark:text-rose-200'
              }`}
            >
              {backendMsg.text}
            </div>
          )}

          {status?.logs && status.logs.length > 0 && (
            <pre className="max-h-48 overflow-y-auto rounded-2xl bg-slate-950/90 text-slate-100 p-3 text-[11px] font-mono whitespace-pre-wrap break-words">
              {status.logs.join('\n')}
            </pre>
          )}
        </div>

        {/* Direct File Downloads from Backend */}
        <div className={card + ' space-y-3'}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black flex items-center gap-2">
              <Download className="w-4 h-4 text-sky-600 dark:text-sky-300" /> Ready to Download
            </div>
            <span className="text-[11px] font-bold opacity-65">
              {serverArtifacts.length} file{serverArtifacts.length === 1 ? '' : 's'}
            </span>
          </div>

          {serverArtifacts.length === 0 ? (
            <div className="text-xs font-bold opacity-65 py-4">
              No APK or AAB files found on the backend yet. Click Build on the left once your backend host
              has Java JDK and the Android SDK installed.
            </div>
          ) : (
            <div className="space-y-2">
              {serverArtifacts.map((art) => (
                <div
                  key={art.fileName}
                  className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/70 dark:border-white/15 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-[10px] uppercase">
                        {art.format}
                      </span>
                      <span className="truncate">{art.fileName}</span>
                    </div>
                    <div className="text-[11px] font-semibold opacity-70">
                      {formatSize(art.sizeBytes)} · Updated {new Date(art.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <a
                    href={`${art.downloadUrl}?v=${encodeURIComponent(art.updatedAt)}`}
                    download={art.fileName}
                    target="_self"
                    className={`${btn} bg-sky-500/90 hover:bg-sky-400 text-xs py-1.5 px-3`}
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl backdrop-blur-xl bg-amber-500/15 border border-amber-400/35 p-3 text-xs font-semibold space-y-1">
            <div className="flex items-center gap-1.5 font-black text-amber-800 dark:text-amber-200">
              <Smartphone className="w-3.5 h-3.5" /> Seeing &quot;App can&apos;t be installed&quot;?
            </div>
            <p className="opacity-85">
              If Android says the update cannot be installed, uninstall the existing Cubio app once
              and install the new APK. Builds signed with a different debug key cannot install directly
              over an older key.
            </p>
          </div>

          <div className="rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 p-3 text-xs font-semibold space-y-1">
            <div className="flex items-center gap-1.5 font-black">
              <Shield className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" /> Release Signing
            </div>
            <p className="opacity-80">
              For signed release APKs and Google Play AABs, set{' '}
              <span className="font-mono text-[11px]">
                CTAT_KEYSTORE_PATH, CTAT_KEYSTORE_PASSWORD, CTAT_KEY_ALIAS, CTAT_KEY_PASSWORD
              </span>{' '}
              as environment variables on the backend server. Passwords are never saved in the app or repo.
            </p>
          </div>
        </div>
      </div>

      {/* Translation Config */}
      <div className={card + ' space-y-3'}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-black flex items-center gap-2">
            <Wrench className="w-4 h-4" /> CTAT Translation Config
          </div>
          <button
            type="button"
            onClick={() => setConfig(DEFAULT_CONFIG)}
            className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Reset defaults
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              App Name
            </label>
            <input
              value={config.appName}
              onChange={(e) => setConfig((c) => ({ ...c, appName: e.target.value }))}
              className={input}
            />
          </div>
          <div>
            <label className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              <Lock className="w-3 h-3" /> Package ID (Locked)
            </label>
            <input
              readOnly
              value={FIXED_PACKAGE_ID}
              className={input + ' font-mono text-xs opacity-80 cursor-not-allowed'}
            />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              Version Name
            </label>
            <input
              value={config.versionName}
              onChange={(e) => setConfig((c) => ({ ...c, versionName: e.target.value }))}
              placeholder="7.0.0"
              className={input + ' font-mono text-xs'}
            />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              Version Code
            </label>
            <input
              type="number"
              min={1}
              value={config.versionCode}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  versionCode: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                }))
              }
              className={input + ' font-mono text-xs'}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              Output Format
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['apk', 'aab', 'both'] as TargetFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, targetFormat: fmt }))}
                  className={`py-2 rounded-xl text-xs font-black uppercase border cursor-pointer transition ${
                    config.targetFormat === fmt
                      ? 'bg-sky-500/90 text-white border-sky-300'
                      : 'bg-white/45 dark:bg-white/10 border-white/65 dark:border-white/20'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              Build Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['debug', 'release'] as BuildMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, buildMode: mode }))}
                  className={`py-2 rounded-xl text-xs font-black capitalize border cursor-pointer transition ${
                    config.buildMode === mode
                      ? 'bg-sky-500/90 text-white border-sky-300'
                      : 'bg-white/45 dark:bg-white/10 border-white/65 dark:border-white/20'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
              Screen Orientation
            </label>
            <select
              value={config.orientation}
              onChange={(e) => setConfig((c) => ({ ...c, orientation: e.target.value as Orientation }))}
              className={input}
            >
              <option value="sensorLandscape">Landscape</option>
              <option value="portrait">Portrait</option>
              <option value="unspecified">Auto / System Default</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs font-bold">
          {(
            [
              ['hardwareAccelerated', 'Hardware acceleration'],
              ['allowCleartext', 'Allow local Wi-Fi HTTP'],
              ['keepScreenOn', 'Keep screen awake'],
              ['copyRootDebugApk', 'Update root Cubio-debug.apk'],
            ] as Array<[keyof CtatConfig, string]>
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2 px-3 py-2 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(config[key])}
                onChange={(e) => setConfig((c) => ({ ...c, [key]: e.target.checked }))}
                className="accent-sky-500"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => triggerDownloadText('ctat.config.json', configJsonText)}
            className={`${btn} bg-sky-500/90 hover:bg-sky-400 text-xs`}
          >
            <Download className="w-3.5 h-3.5" /> Download ctat.config.json
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(configJsonText);
                setCopiedJson(true);
                window.setTimeout(() => setCopiedJson(false), 1800);
              } catch {}
            }}
            className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Optional Terminal / Standalone Runner */}
      <div className={card + ' space-y-3'}>
        <button
          type="button"
          onClick={() => setShowLocalRunner((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="text-sm font-black flex items-center gap-2">
            <Terminal className="w-4 h-4" /> Optional Terminal Commands &amp; Standalone Scripts
          </div>
          {showLocalRunner ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showLocalRunner && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap gap-2">
              <a
                href="/downloads/ctat-build.mjs"
                download="ctat-build.mjs"
                className={`${btn} bg-emerald-500/90 hover:bg-emerald-400 text-xs`}
              >
                <Download className="w-3.5 h-3.5" /> ctat-build.mjs
              </a>
              <a
                href="/downloads/Run-CTAT.bat"
                download="Run-CTAT.bat"
                className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Windows (.bat)
              </a>
              <a
                href="/downloads/run-ctat.sh"
                download="run-ctat.sh"
                className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> macOS / Linux (.sh)
              </a>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['unix', 'macOS / Linux'],
                  ['ps', 'PowerShell'],
                  ['cmd', 'Windows CMD'],
                  ['repo', 'Inside Repo'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCmdShell(id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black border cursor-pointer transition ${
                    cmdShell === id
                      ? 'bg-sky-500/90 text-white border-sky-300'
                      : 'bg-white/45 dark:bg-white/10 border-white/65 dark:border-white/20 hover:bg-white/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {cmdShell === 'unix' && (
              <CopyCommandRow
                label="One-line Terminal Command"
                command={`curl -fsSL https://cubioplay.com/downloads/ctat-build.mjs -o ctat-build.mjs && node ctat-build.mjs --format=${config.targetFormat} --mode=${config.buildMode}`}
              />
            )}
            {cmdShell === 'ps' && (
              <CopyCommandRow
                label="One-line PowerShell Command"
                command={`irm https://cubioplay.com/downloads/ctat-build.mjs -OutFile ctat-build.mjs; node ctat-build.mjs --format=${config.targetFormat} --mode=${config.buildMode}`}
              />
            )}
            {cmdShell === 'cmd' && (
              <CopyCommandRow
                label="One-line Windows CMD Command"
                command={`curl -fsSL https://cubioplay.com/downloads/ctat-build.mjs -o ctat-build.mjs && node ctat-build.mjs --format=${config.targetFormat} --mode=${config.buildMode}`}
              />
            )}
            {cmdShell === 'repo' && (
              <div className="space-y-2">
                <CopyCommandRow label="Check backend/local tools" command="npm run ctat:check" />
                <CopyCommandRow label="Run build with current config" command={buildCommand} />
                <CopyCommandRow label="Start standalone bridge (127.0.0.1:4177)" command="npm run ctat:serve" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Import / Inspect Built APK, AAB, or Report */}
      <div className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black flex items-center gap-2">
              <FileArchive className="w-4 h-4" /> Verify Built APK, AAB, or Report
            </div>
            <div className="text-xs font-semibold opacity-70">
              Select a built <span className="font-mono">.apk</span>, <span className="font-mono">.aab</span>,
              or <span className="font-mono">ctat-build-report.json</span> to check its SHA-256 hash.
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".apk,.aab,.json"
            onChange={(e) => void handleImportFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={inspecting}
            className={`${btn} bg-sky-500/90 hover:bg-sky-400 text-xs`}
          >
            {inspecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>Select APK / AAB / Report</span>
          </button>
        </div>

        {inspectMsg && (
          <div
            className={`text-xs font-black ${
              inspectMsg.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            {inspectMsg.text}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-black uppercase tracking-wider opacity-65">
              Build History ({history.length})
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-300 hover:underline cursor-pointer"
              >
                Clear history
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <div className="text-xs font-bold opacity-60 py-1 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" /> No verified build records yet.
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/65 dark:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-black flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-[10px] uppercase">
                      {item.format}
                    </span>
                    <span className="truncate">{item.fileName}</span>
                    {item.versionName && (
                      <span className="opacity-70 font-mono">
                        v{item.versionName} ({item.versionCode || '?'})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-semibold opacity-70 truncate">
                    {formatSize(item.sizeBytes)} · {new Date(item.addedAt).toLocaleString()} ·{' '}
                    <span className="font-mono">SHA-256: {item.sha256.slice(0, 16)}...</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHistory((prev) => prev.filter((x) => x.id !== item.id))}
                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-300 hover:bg-rose-500/15 cursor-pointer self-end sm:self-center"
                  title="Remove entry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
