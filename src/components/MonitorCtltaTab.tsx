import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  FolderOpen,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  Shield,
  Smartphone,
  Terminal,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';

type TargetFormat = 'apk' | 'aab' | 'both';
type BuildMode = 'debug' | 'release';
type Orientation = 'sensorLandscape' | 'portrait' | 'unspecified';

interface CtltaConfig {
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

interface CtltaEnvStatus {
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

interface CtltaArtifact {
  id: string;
  format: 'apk' | 'aab' | 'report';
  mode?: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  versionName?: string;
  versionCode?: number;
  addedAt: string;
  source: 'local-bridge' | 'imported';
}

interface BridgeStatusResponse {
  ok: boolean;
  running: boolean;
  lastStatus: 'idle' | 'building' | 'done' | 'error';
  logs: string[];
  lastReport: {
    versionName?: string;
    versionCode?: number;
    artifacts?: Array<{
      format: 'apk' | 'aab';
      mode?: string;
      fileName: string;
      outputPath?: string;
      sizeBytes: number;
      sha256: string;
      builtAt?: string;
    }>;
  } | null;
  lastError: string | null;
  env?: CtltaEnvStatus;
}

const STORAGE_CONFIG_KEY = 'cag_ctlta_config_v1';
const STORAGE_HISTORY_KEY = 'cag_ctlta_history_v1';
const BRIDGE_URL = 'http://127.0.0.1:4177';

const DEFAULT_CONFIG: CtltaConfig = {
  appName: 'Cubio',
  appId: 'com.cubioplay.app',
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

function loadSavedConfig(): CtltaConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<CtltaConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadSavedHistory(): CtltaArtifact[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function formatSizeMb(bytes: number): string {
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

export const MonitorCtltaTab: React.FC = () => {
  const [config, setConfig] = useState<CtltaConfig>(() => loadSavedConfig());
  const [history, setHistory] = useState<CtltaArtifact[]>(() => loadSavedHistory());
  const [copiedJson, setCopiedJson] = useState(false);
  const [hostedApkInfo, setHostedApkInfo] = useState<{
    checked: boolean;
    exists: boolean;
    sizeBytes: number;
    lastModified: string;
  }>({ checked: false, exists: false, sizeBytes: 0, lastModified: '' });

  // Local CTLTA loopback bridge state
  const [bridgeOnline, setBridgeOnline] = useState(false);
  const [bridgeChecking, setBridgeChecking] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatusResponse | null>(null);
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);

  // Import/inspect state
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

  const checkHostedApk = useCallback(async () => {
    try {
      const res = await fetch('/downloads/Cubio-debug.apk', { method: 'HEAD', cache: 'no-store' });
      if (!res.ok) {
        setHostedApkInfo({ checked: true, exists: false, sizeBytes: 0, lastModified: '' });
        return;
      }
      setHostedApkInfo({
        checked: true,
        exists: true,
        sizeBytes: Number(res.headers.get('content-length') || 0),
        lastModified: res.headers.get('last-modified') || '',
      });
    } catch {
      setHostedApkInfo({ checked: true, exists: false, sizeBytes: 0, lastModified: '' });
    }
  }, []);

  useEffect(() => {
    void checkHostedApk();
  }, [checkHostedApk]);

  const appendArtifactsToHistory = useCallback((items: CtltaArtifact[]) => {
    if (items.length === 0) return;
    setHistory((prev) => {
      const seen = new Set(prev.map((x) => `${x.fileName}:${x.sha256}`));
      const fresh = items.filter((x) => !seen.has(`${x.fileName}:${x.sha256}`));
      return [...fresh, ...prev].slice(0, 20);
    });
  }, []);

  const pollBridge = useCallback(
    async (silent = false) => {
      if (!silent) setBridgeChecking(true);
      try {
        const res = await fetch(`${BRIDGE_URL}/status`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Bridge responded with an error.');
        const data = (await res.json()) as BridgeStatusResponse;
        setBridgeOnline(true);
        setBridgeStatus(data);
        setBuilding(Boolean(data.running));
        if (!silent) {
          setBridgeMsg('Connected to local CTLTA bridge on 127.0.0.1:4177.');
        }
        if (data.lastReport?.artifacts?.length) {
          appendArtifactsToHistory(
            data.lastReport.artifacts.map((art) => ({
              id: `br_${art.fileName}_${art.sha256.slice(0, 8)}`,
              format: art.format,
              mode: art.mode,
              fileName: art.fileName,
              sizeBytes: art.sizeBytes,
              sha256: art.sha256,
              versionName: data.lastReport?.versionName,
              versionCode: data.lastReport?.versionCode,
              addedAt: art.builtAt || new Date().toISOString(),
              source: 'local-bridge',
            }))
          );
        }
      } catch {
        setBridgeOnline(false);
        setBridgeStatus(null);
        setBuilding(false);
        if (!silent) {
          setBridgeMsg(
            'Local CTLTA bridge not detected. Start it on your computer with: node scripts/ctlta-build.mjs --serve'
          );
        }
      } finally {
        if (!silent) setBridgeChecking(false);
      }
    },
    [appendArtifactsToHistory]
  );

  useEffect(() => {
    if (!bridgeOnline || !building) return;
    const timer = window.setInterval(() => {
      void pollBridge(true);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [bridgeOnline, building, pollBridge]);

  const startLocalBuild = async (syncOnly = false) => {
    setBridgeMsg(null);
    try {
      const res = await fetch(`${BRIDGE_URL}/build`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config, syncOnly }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBridgeMsg(data?.error || 'Could not start local build.');
        return;
      }
      setBuilding(true);
      setBridgeMsg(
        syncOnly
          ? 'Syncing Cubio web bundle into ctlta-workspace/android...'
          : `Building ${config.targetFormat.toUpperCase()} (${config.buildMode}) on your local machine...`
      );
      window.setTimeout(() => void pollBridge(true), 700);
    } catch {
      setBridgeOnline(false);
      setBridgeMsg('Could not reach local CTLTA bridge on 127.0.0.1:4177.');
    }
  };

  const configJsonText = useMemo(() => JSON.stringify(config, null, 2), [config]);

  const buildCommand = useMemo(() => {
    return `node scripts/ctlta-build.mjs --format=${config.targetFormat} --mode=${config.buildMode}`;
  }, [config.targetFormat, config.buildMode]);

  const handleImportFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setInspecting(true);
    setInspectMsg(null);
    try {
      const imported: CtltaArtifact[] = [];
      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.json')) {
          const text = await file.text();
          const parsed = JSON.parse(text) as BridgeStatusResponse['lastReport'];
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
                source: 'imported',
              });
            }
          } else {
            throw new Error('JSON file is not a ctlta-build-report.json report.');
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
            source: 'imported',
          });
        } else {
          throw new Error(`Unsupported file "${file.name}". Drop an .apk, .aab, or ctlta-build-report.json.`);
        }
      }
      appendArtifactsToHistory(imported);
      setInspectMsg({
        ok: true,
        text: `Inspected ${imported.length} artifact${imported.length === 1 ? '' : 's'} locally and saved checksum${imported.length === 1 ? '' : 's'} to build history.`,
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

  const env = bridgeStatus?.env;

  return (
    <div className="space-y-4">
      {/* Overview header card */}
      <div className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-sky-600 dark:text-sky-300" />
              <h2 className="text-lg font-black">CTLTA — Cubio Translation Layer to Android</h2>
            </div>
            <p className="text-xs font-semibold opacity-80 max-w-2xl">
              Translates the Cubio web codebase into a native Android <b>APK</b> (direct install) or{' '}
              <b>AAB</b> (Google Play bundle) on your local machine using Capacitor and Gradle. Because
              Android builds require Java JDK and the Android SDK, the compiler runs locally on your PC,
              Mac, or Linux computer and stays connected here through the loopback bridge.
            </p>
          </div>
          <div className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/70 dark:border-white/15 text-xs font-bold space-y-0.5 shrink-0">
            <div className="text-[10px] font-black uppercase tracking-wider opacity-60">
              Currently Hosted APK
            </div>
            {hostedApkInfo.checked ? (
              hostedApkInfo.exists ? (
                <>
                  <div className="text-emerald-700 dark:text-emerald-300 font-black">
                    Cubio-debug.apk ready
                  </div>
                  <div className="opacity-75">
                    {hostedApkInfo.sizeBytes > 0 ? formatSizeMb(hostedApkInfo.sizeBytes) : 'Available'}
                  </div>
                </>
              ) : (
                <div className="text-amber-700 dark:text-amber-300 font-black">Not found at /downloads</div>
              )
            ) : (
              <div className="opacity-65">Checking...</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-[11px] font-black">
          {[
            '1. Cubio Source',
            '2. Vite dist/',
            '3. Capacitor Bridge',
            '4. Gradle Build',
            '5. APK / AAB',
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

      {/* Config + Local Download & Commands */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={card + ' space-y-3'}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black flex items-center gap-2">
              <Wrench className="w-4 h-4" /> Translation Config
            </div>
            <button
              type="button"
              onClick={() => setConfig(DEFAULT_CONFIG)}
              className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
            >
              Reset defaults
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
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
              <label className="block text-[10px] font-black uppercase tracking-wider opacity-65 mb-1">
                Package ID
              </label>
              <input
                value={config.appId}
                onChange={(e) => setConfig((c) => ({ ...c, appId: e.target.value }))}
                placeholder="com.cubioplay.app"
                className={input + ' font-mono text-xs'}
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
                Version Code (integer)
              </label>
              <input
                type="number"
                min={1}
                value={config.versionCode}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, versionCode: Math.max(1, Math.floor(Number(e.target.value) || 1)) }))
                }
                className={input + ' font-mono text-xs'}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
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
              <option value="sensorLandscape">Landscape (recommended for platforming)</option>
              <option value="portrait">Portrait</option>
              <option value="unspecified">Auto / System Default</option>
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-2 text-xs font-bold">
            {(
              [
                ['hardwareAccelerated', 'Hardware acceleration'],
                ['allowCleartext', 'Allow local Wi-Fi HTTP servers'],
                ['keepScreenOn', 'Keep screen awake'],
                ['copyRootDebugApk', 'Also update root Cubio-debug.apk'],
              ] as Array<[keyof CtltaConfig, string]>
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
              onClick={() => triggerDownloadText('ctlta.config.json', configJsonText)}
              className={`${btn} bg-sky-500/90 hover:bg-sky-400`}
            >
              <Download className="w-4 h-4" /> Download ctlta.config.json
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
              className="px-4 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-sm font-black inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedJson ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
            </button>
          </div>
        </div>

        {/* Local Runner Downloads & Commands */}
        <div className={card + ' space-y-3'}>
          <div className="text-sm font-black flex items-center gap-2">
            <Terminal className="w-4 h-4" /> Run CTLTA on Your Local Machine
          </div>
          <p className="text-xs font-semibold opacity-75">
            Place <span className="font-mono">ctlta.config.json</span> in the root of your Cubio folder,
            then run CTLTA below. Your first build sets up an isolated{' '}
            <span className="font-mono">ctlta-workspace/</span> folder so your main web project stays clean.
          </p>

          <div className="flex flex-wrap gap-2">
            <a
              href="/downloads/ctlta-build.mjs"
              download="ctlta-build.mjs"
              className={`${btn} bg-emerald-500/90 hover:bg-emerald-400`}
            >
              <Download className="w-4 h-4" /> ctlta-build.mjs
            </a>
            <a
              href="/downloads/Run-CTLTA.bat"
              download="Run-CTLTA.bat"
              className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Windows (.bat)
            </a>
            <a
              href="/downloads/run-ctlta.sh"
              download="run-ctlta.sh"
              className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> macOS / Linux (.sh)
            </a>
          </div>

          <div className="space-y-2.5 pt-1">
            <CopyCommandRow label="1. Check local tools (Node, Java, Android SDK)" command="node scripts/ctlta-build.mjs --check" />
            <CopyCommandRow label="2. Translate & build with your current config" command={buildCommand} />
            <CopyCommandRow label="3. Start local bridge for this Monitor tab" command="node scripts/ctlta-build.mjs --serve" />
          </div>

          <div className="rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 p-3 text-xs font-semibold space-y-1">
            <div className="flex items-center gap-1.5 font-black">
              <Shield className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" /> Release Signing (AAB / Signed APK)
            </div>
            <p className="opacity-80">
              Never save keystore passwords inside this app or repo. For signed release builds, set these
              local environment variables in your terminal before running CTLTA:{' '}
              <span className="font-mono text-[11px]">
                CTLTA_KEYSTORE_PATH, CTLTA_KEYSTORE_PASSWORD, CTLTA_KEY_ALIAS, CTLTA_KEY_PASSWORD
              </span>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Live Local Bridge Control */}
      <div className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black flex items-center gap-2">
              <HardDrive className="w-4 h-4" /> Local Machine Bridge (127.0.0.1:4177)
            </div>
            <div className="text-xs font-semibold opacity-70">
              Connects to <span className="font-mono">node scripts/ctlta-build.mjs --serve</span> running on
              your own computer to check SDK tools and trigger APK/AAB builds directly.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void pollBridge(false)}
              disabled={bridgeChecking}
              className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              {bridgeChecking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Check Bridge</span>
            </button>
            <button
              type="button"
              onClick={() => void startLocalBuild(true)}
              disabled={!bridgeOnline || building}
              className={`${btn} bg-violet-500/90 hover:bg-violet-400 text-xs`}
            >
              <FolderOpen className="w-3.5 h-3.5" /> Sync Only
            </button>
            <button
              type="button"
              onClick={() => void startLocalBuild(false)}
              disabled={!bridgeOnline || building}
              className={`${btn} bg-emerald-500/90 hover:bg-emerald-400 text-xs`}
            >
              {building ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {building ? 'Building...' : `Build ${config.targetFormat.toUpperCase()} (${config.buildMode})`}
              </span>
            </button>
          </div>
        </div>

        {bridgeMsg && (
          <div className="text-xs font-bold px-3 py-2 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/15">
            {bridgeMsg}
          </div>
        )}

        {env && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-bold">
            {[
              { label: 'Node.js 18+', ok: env.node.ok, detail: env.node.version },
              { label: 'Java JDK', ok: env.java.ok, detail: env.java.ok ? 'Found' : 'Missing' },
              { label: 'Android SDK', ok: env.androidSdk.ok, detail: env.androidSdk.ok ? 'Found' : 'Missing' },
              { label: 'adb', ok: env.adb.ok, detail: env.adb.ok ? 'Ready' : 'Optional' },
              {
                label: 'Signing Key',
                ok: env.releaseSigningConfigured,
                detail: env.releaseSigningConfigured ? 'Env set' : 'Debug only',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/5 border border-white/60 dark:border-white/15 flex items-center gap-2"
              >
                {row.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="truncate font-black">{row.label}</div>
                  <div className="text-[10px] opacity-70 truncate">{row.detail}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {bridgeStatus?.logs && bridgeStatus.logs.length > 0 && (
          <pre className="max-h-52 overflow-y-auto rounded-2xl bg-slate-950/90 text-slate-100 p-3 text-[11px] font-mono whitespace-pre-wrap break-words">
            {bridgeStatus.logs.join('\n')}
          </pre>
        )}
      </div>

      {/* Drop / Inspect APK, AAB, or Build Report */}
      <div className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black flex items-center gap-2">
              <FileArchive className="w-4 h-4" /> Import Built APK, AAB, or Build Report
            </div>
            <div className="text-xs font-semibold opacity-70">
              Drop a finished <span className="font-mono">.apk</span>, <span className="font-mono">.aab</span>,
              or <span className="font-mono">ctlta-build-report.json</span> here to verify its SHA-256 checksum
              and track it. To publish a new download on <span className="font-mono">/download</span>, place{' '}
              <span className="font-mono">Cubio-debug.apk</span> in your project root and{' '}
              <span className="font-mono">public/downloads/</span>.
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
            <div className="text-xs font-bold opacity-60 py-2">
              No imported or bridge-built APK/AAB records yet.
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
                    {formatSizeMb(item.sizeBytes)} · {new Date(item.addedAt).toLocaleString()} ·{' '}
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
