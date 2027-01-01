import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Lock,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';

interface CliStatus {
  configured: boolean;
  source: 'env' | 'stored' | 'none';
  activeTokenCount: number;
  updatedAt: string | null;
}

const CLI_COMMANDS: Array<{ cmd: string; desc: string }> = [
  { cmd: 'cubio-monitor', desc: 'Open interactive orange Monitor console menu' },
  { cmd: 'cubio-monitor live', desc: 'Real-time live stats dashboard (auto-refresh every 3s)' },
  { cmd: 'cubio-monitor announce', desc: 'Launch the official Cubio announcement studio' },
  { cmd: 'cubio-monitor announce "Msg" --map CAG-ABC123', desc: 'Send a broadcast with an optional map card' },
  { cmd: 'cubio-monitor stats --json', desc: 'Print a JSON snapshot of live server stats' },
  { cmd: 'cubio-monitor warn --all "Msg"', desc: 'Send a warning to everyone, a user, or a device' },
  { cmd: 'cubio-monitor feedback', desc: 'Read recent player feedback submissions' },
  { cmd: 'cubio-monitor accounts [search]', desc: 'Search player accounts, coins, pets, and maps' },
  { cmd: 'cubio-monitor maps [search]', desc: 'Inspect maps and world records' },
  { cmd: 'cubio-monitor transfer map <id> <user>', desc: 'Transfer map or world ownership' },
  { cmd: 'cubio-monitor daily', desc: 'Check today Daily Cloud Map 20-Cubio AI status' },
  { cmd: 'cubio-monitor uninstall', desc: 'Cleanly remove the CLI and local config token' },
];

const ORANGE_BTN =
  'px-4 py-2.5 rounded-xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 text-white dark:text-[#fff4e8] border border-white/55 dark:border-[#ffae52]/40 shadow-md text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition';

const GLASS_BTN =
  'backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm transition';

const FLAT_CARD =
  'rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-5 text-[#291002] dark:text-[#fff4e8] shadow-lg';

const FLAT_INPUT =
  'w-full px-3.5 py-2.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.08] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] placeholder-[#291002]/50 dark:placeholder-[#fff4e8]/50 text-sm font-bold outline-none focus:border-[#ff9429]';

export const MonitorCliTab: React.FC = () => {
  const [status, setStatus] = useState<CliStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [label, setLabel] = useState('My Linux Computer');
  const [busy, setBusy] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [downloadedOnce, setDownloadedOnce] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/monitor-cli/status', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not check CLI status.');
      const data = (await res.json()) as CliStatus;
      setStatus(data);
    } catch {
      setStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSetupPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupPasscode.trim() || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/monitor-cli/setup-passcode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: setupPasscode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error || 'Could not save download passcode.' });
        return;
      }
      setPasscode(setupPasscode.trim());
      setSetupPasscode('');
      setFeedback({
        ok: true,
        text: 'Download passcode saved and locked securely on the server. You can download the Linux installer below.',
      });
      await loadStatus();
    } catch {
      setFeedback({ ok: false, text: 'Network error while saving passcode.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadInstaller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/monitor-cli/installer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: passcode.trim(),
          label: label.trim() || 'Linux CLI',
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setFeedback({
          ok: false,
          text: errData.error || 'Could not download installer script.',
        });
        return;
      }
      const scriptText = await res.text();
      const blob = new Blob([scriptText], { type: 'text/x-shellscript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'install-cubio-monitor.sh';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadedOnce(true);
      setFeedback({
        ok: true,
        text: 'Downloaded install-cubio-monitor.sh with a fresh access token. Run it on Linux to install cubio-monitor with no sign-in required.',
      });
      await loadStatus();
    } catch {
      setFeedback({ ok: false, text: 'Download failed. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeTokens = async () => {
    if (!passcode.trim()) {
      setFeedback({ ok: false, text: 'Enter the download passcode first to revoke CLI tokens.' });
      return;
    }
    setRevokeBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/monitor-cli/revoke-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error || 'Could not revoke tokens.' });
        return;
      }
      setFeedback({
        ok: true,
        text: 'All previously downloaded CLI tokens have been revoked. Download a fresh installer to reconnect.',
      });
      await loadStatus();
    } catch {
      setFeedback({ ok: false, text: 'Could not reach server to revoke tokens.' });
    } finally {
      setRevokeBusy(false);
    }
  };

  const installSnippet = 'chmod +x ~/Downloads/install-cubio-monitor.sh && ~/Downloads/install-cubio-monitor.sh';

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(installSnippet);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {}
  };

  return (
    <div className="space-y-4">
      {/* Header Overview Card */}
      <div className={FLAT_CARD}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] text-xs font-black uppercase tracking-wider">
              <Terminal className="w-3.5 h-3.5" />
              <span>Linux CLI App</span>
            </div>
            <h2 className="text-xl font-black tracking-tight">Cubio Monitor Terminal Command</h2>
            <p className="text-sm font-semibold opacity-90">
              Install <span className="font-mono font-black">cubio-monitor</span> on Linux to get live auto-refreshing stats, inspect accounts, maps, feedback, and warnings, and launch the official Cubio announcement studio directly from your terminal with no sign-in needed after install.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loadingStatus}
              className={`px-3 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${GLASS_BTN}`}
            >
              {loadingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh Status</span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 mt-4">
          <div className="rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] border border-white/55 dark:border-white/15 p-3">
            <div className="text-[11px] font-black uppercase opacity-75 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Passcode Gate</span>
            </div>
            <div className="text-base font-black mt-1">
              {loadingStatus
                ? 'Checking...'
                : status?.configured
                ? status.source === 'env'
                  ? 'Active (Server Secret)'
                  : 'Active (Locked Hash)'
                : 'Setup Required'}
            </div>
          </div>
          <div className="rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] border border-white/55 dark:border-white/15 p-3">
            <div className="text-[11px] font-black uppercase opacity-75 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Active CLI Tokens</span>
            </div>
            <div className="text-base font-black mt-1">
              {loadingStatus ? '...' : `${status?.activeTokenCount ?? 0} issued`}
            </div>
          </div>
          <div className="rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] border border-white/55 dark:border-white/15 p-3">
            <div className="text-[11px] font-black uppercase opacity-75 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              <span>Requirements</span>
            </div>
            <div className="text-base font-black mt-1">Linux + Python 3 (stdlib)</div>
          </div>
        </div>
      </div>

      {/* First-Run Passcode Setup OR Download Gate */}
      {!loadingStatus && status && !status.configured ? (
        <form onSubmit={handleSetupPasscode} className={`${FLAT_CARD} space-y-3`}>
          <div className="flex items-center gap-2 text-base font-black">
            <Lock className="w-5 h-5" />
            <span>First-Run Setup: Claim Your Download Passcode</span>
          </div>
          <p className="text-sm font-semibold opacity-90">
            Before generating your Linux installer, set the download passcode once. It is hashed and locked on the server so only you can mint CLI installer scripts.
          </p>
          <div className="grid sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-black uppercase block">New Download Passcode (min 4 chars)</label>
              <input
                type="password"
                value={setupPasscode}
                onChange={(e) => setSetupPasscode(e.target.value)}
                placeholder="Enter your chosen passcode..."
                className={FLAT_INPUT}
                autoComplete="new-password"
              />
            </div>
            <button type="submit" disabled={busy || setupPasscode.trim().length < 4} className={ORANGE_BTN}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Save Passcode</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleDownloadInstaller} className={`${FLAT_CARD} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-black">
              <Download className="w-5 h-5" />
              <span>Download Linux Installer Script</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRevokeTokens()}
              disabled={revokeBusy || !passcode.trim()}
              className={`px-3 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${GLASS_BTN}`}
            >
              {revokeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              <span>Revoke All CLI Tokens</span>
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-black uppercase block">Download Passcode</label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode to unlock download..."
                className={FLAT_INPUT}
                autoComplete="current-password"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-black uppercase block">Device Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="My Linux Computer"
                maxLength={40}
                className={FLAT_INPUT}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy || !passcode.trim()} className={ORANGE_BTN}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Download install-cubio-monitor.sh</span>
            </button>
            <span className="text-xs font-bold opacity-80">
              Each download includes a unique token stored with <span className="font-mono">chmod 600</span> so the CLI works with no login prompt.
            </span>
          </div>
        </form>
      )}

      {feedback && (
        <div
          className={`rounded-2xl backdrop-blur-2xl border px-4 py-3 text-sm font-bold shadow-sm ${
            feedback.ok
              ? 'bg-[#ff9429]/75 dark:bg-[#cc5c00]/65 border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8]'
              : 'bg-white/35 dark:bg-[#291002]/75 border-rose-400/50 text-rose-900 dark:text-[#ffd8b0]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Install Steps Card */}
      <div className={`${FLAT_CARD} space-y-3`}>
        <div className="text-base font-black flex items-center gap-2">
          <Terminal className="w-4 h-4" />
          <span>{downloadedOnce ? 'Run This On Linux To Finish Installing' : 'How To Install On Linux'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl backdrop-blur-xl bg-[#291002]/80 border border-white/20 px-4 py-3 text-[#ffc285] font-mono text-xs sm:text-sm shadow-inner">
          <span className="flex-1 break-all select-all">{installSnippet}</span>
          <button
            type="button"
            onClick={() => void handleCopySnippet()}
            className="px-3 py-1.5 rounded-lg backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 text-white dark:text-[#fff4e8] border border-white/50 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 font-sans shadow-sm transition"
          >
            {copiedCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <p className="text-xs font-bold opacity-85">
          The script installs <span className="font-mono">cubio-monitor</span> to <span className="font-mono">/usr/local/bin</span> (or <span className="font-mono">~/.local/bin</span> if sudo is not used) and saves your token in <span className="font-mono">~/.config/cubio-monitor/config.json</span>.
        </p>
      </div>

      {/* Command Reference */}
      <div className={`${FLAT_CARD} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-base font-black flex items-center gap-2">
            <Megaphone className="w-4 h-4" />
            <span>Built-in Commands &amp; Announcement Studio</span>
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-2.5">
          {CLI_COMMANDS.map((item) => (
            <div
              key={item.cmd}
              className="rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] border border-white/55 dark:border-white/15 px-3.5 py-2.5"
            >
              <div className="font-mono text-xs font-black break-all">{item.cmd}</div>
              <div className="text-[11px] font-semibold opacity-80 mt-0.5">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
