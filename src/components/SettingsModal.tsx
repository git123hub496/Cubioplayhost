import React, { useState } from 'react';
import { GameAiSettingsPanel } from './GameAiSettingsPanel';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { PWAInstallButton } from './PWAInstallButton';
import { AccountMergeModal } from './AccountMergeModal';
import { TransferMapsModal } from './TransferMapsModal';
import { AiProviderId } from '../services/gameAiService';
import { setAdvancedPluginsEnabled, useAdvancedPluginsEnabled } from '../services/pluginService';
import {
  DEFAULT_GAMEPLAY_SCALE,
  FpsCapOption,
  LowRamModeOption,
  MAX_GAMEPLAY_SCALE,
  MIN_GAMEPLAY_SCALE,
  isDeviceLowRamHardware,
  setFpsCap,
  setGameplayScale,
  setLowRamMode,
  useFpsCap,
  useGameplayScale,
  useLowRamMode,
} from '../services/fpsService';
import { useLiquidGlass } from '../services/liquidGlassService';
import { useFoldableState, FoldableModeOption } from '../services/foldableService';
import {
  isCurrentAccountLocal,
  upgradeLocalAccountToPublic,
  validateNewUsername,
  MAX_USERNAME_LENGTH,
} from '../services/authService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';
import {
  SlidersHorizontal,
  Bot,
  Volume2,
  VolumeX,
  Lock,
  GitMerge,
  Send,
  HelpCircle,
  History,
  ExternalLink,
  ChevronRight,
  Blocks,
  Gauge,
  Cpu,
  Globe,
  Sparkles,
  Smartphone,
  Maximize2,
} from 'lucide-react';

interface SettingsModalProps {
  initialTab?: 'general' | 'gameai';
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenAccount: () => void;
  onOpenTutorial: () => void;
  onOpenVersionLog: () => void;
  onProviderChange?: (provider: AiProviderId) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  initialTab = 'general',
  isMuted,
  onToggleMute,
  onOpenAccount,
  onOpenTutorial,
  onOpenVersionLog,
  onProviderChange,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'gameai'>(initialTab);
  const [showMergeAccounts, setShowMergeAccounts] = useState(false);
  const [showTransferMaps, setShowTransferMaps] = useState(false);
  const advancedPluginsEnabled = useAdvancedPluginsEnabled();
  const fpsCap = useFpsCap();
  const gameplayScale = useGameplayScale();
  const { mode: lowRamMode, active: lowRamActive } = useLowRamMode();
  const detectedLowRamHardware = isDeviceLowRamHardware();
  const liquidGlass = useLiquidGlass();
  const foldable = useFoldableState();
  const [isLocalAcc, setIsLocalAcc] = useState(() => isCurrentAccountLocal());
  const [publicUsername, setPublicUsername] = useState(() => getMyProfile().name || '');
  const [publicPassword, setPublicPassword] = useState('');
  const [publicConfirmPassword, setPublicConfirmPassword] = useState('');
  const [publicUpgradeBusy, setPublicUpgradeBusy] = useState(false);
  const [publicUpgradeError, setPublicUpgradeError] = useState<string | null>(null);
  const [publicUpgradeSuccess, setPublicUpgradeSuccess] = useState<string | null>(null);

  React.useEffect(() => {
    const syncAccountType = () => {
      const local = isCurrentAccountLocal();
      setIsLocalAcc(local);
      if (local) {
        setPublicUsername((prev) => prev || getMyProfile().name || '');
      }
    };
    window.addEventListener('cag_auth_changed', syncAccountType);
    window.addEventListener('cag_profile_update', syncAccountType);
    return () => {
      window.removeEventListener('cag_auth_changed', syncAccountType);
      window.removeEventListener('cag_profile_update', syncAccountType);
    };
  }, []);

  const handleMakeAccountPublic = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublicUpgradeError(null);
    setPublicUpgradeSuccess(null);

    const err = validateNewUsername(publicUsername);
    if (err) {
      setPublicUpgradeError(err);
      return;
    }
    if (publicPassword.trim().length < 4) {
      setPublicUpgradeError('Password must be at least 4 characters.');
      return;
    }
    if (publicPassword !== publicConfirmPassword) {
      setPublicUpgradeError('Passwords do not match.');
      return;
    }

    setPublicUpgradeBusy(true);
    sounds.playClick();
    const res = await upgradeLocalAccountToPublic(publicUsername, publicPassword);
    setPublicUpgradeBusy(false);

    if (!res.success) {
      setPublicUpgradeError(res.error || 'Could not make account public.');
      return;
    }

    setPublicPassword('');
    setPublicConfirmPassword('');
    setIsLocalAcc(false);
    setPublicUpgradeSuccess('Account is now public! You can now publish maps and set World Records.');
  };

  if (showMergeAccounts) {
    return (
      <AccountMergeModal
        onClose={() => setShowMergeAccounts(false)}
      />
    );
  }

  if (showTransferMaps) {
    return (
      <TransferMapsModal
        onClose={() => setShowTransferMaps(false)}
      />
    );
  }

  return (
    <FullScreenGlassShell
      title="Settings"
      subtitle="Manage Cubio.ai engine, audio, account, and application options."
      icon={<SlidersHorizontal className="w-5 h-5 text-sky-600" />}
      onBack={onClose}
      backLabel="Back to Home"
      maxWidthClass="max-w-4xl"
    >
      {/* Segmented Tab Bar */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-md">
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setActiveTab('general');
          }}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === 'general'
              ? 'bg-white dark:bg-white/20 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-300" />
          <span>General &amp; Account</span>
        </button>
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setActiveTab('gameai');
          }}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === 'gameai'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>Cubio.ai Settings</span>
        </button>
      </div>

      {activeTab === 'gameai' ? (
        <div className="mt-5">
          <GameAiSettingsPanel onProviderChange={onProviderChange} />
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Make Local Account Public Card */}
          {(isLocalAcc || publicUpgradeSuccess) && (
            <form
              onSubmit={handleMakeAccountPublic}
              className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-indigo-600 dark:text-indigo-300">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{isLocalAcc ? 'Local Account (Browser Storage Only)' : 'Public Cloud Account'}</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {isLocalAcc
                        ? 'Your maps save only to browser storage, cannot publish to the cloud, nobody else can play them, and World Records are disabled. Make your account public below when ready.'
                        : 'Your account is now public and synced to the cloud.'}
                    </div>
                  </div>
                </div>
              </div>

              {publicUpgradeError && (
                <div className="p-3 rounded-2xl backdrop-blur-xl bg-rose-500/15 border border-rose-400/45 text-rose-800 dark:text-rose-200 text-xs font-bold">
                  {publicUpgradeError}
                </div>
              )}

              {publicUpgradeSuccess && (
                <div className="p-3 rounded-2xl backdrop-blur-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                  {publicUpgradeSuccess}
                </div>
              )}

              {isLocalAcc && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={publicUsername}
                    onChange={(e) => setPublicUsername(e.target.value)}
                    maxLength={MAX_USERNAME_LENGTH}
                    placeholder="Public username (2-14 chars)"
                    required
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-500"
                  />
                  <input
                    type="password"
                    value={publicPassword}
                    onChange={(e) => setPublicPassword(e.target.value)}
                    placeholder="Create password (min 4 chars)"
                    required
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-500"
                  />
                  <input
                    type="password"
                    value={publicConfirmPassword}
                    onChange={(e) => setPublicConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    required
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              {isLocalAcc && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={publicUpgradeBusy}
                    className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-indigo-600/90 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black shadow-sm transition cursor-pointer"
                  >
                    {publicUpgradeBusy ? 'Making Account Public...' : 'Make Account Public'}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Install App Card (auto-hides if already installed) */}
          <PWAInstallButton variant="full" />

          {/* Sound Toggle */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm">
                {isMuted ? (
                  <VolumeX className="w-5 h-5 text-rose-500 dark:text-rose-300" />
                ) : (
                  <Volume2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">Sound Effects</div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {isMuted
                    ? 'Audio is currently muted'
                    : 'Synthesized platformer sound effects enabled'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-4 py-2.5 rounded-2xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                isMuted
                  ? 'bg-rose-500 hover:bg-rose-400 border-rose-400 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-white'
              }`}
            >
              {isMuted ? 'Unmute Audio' : 'Mute Audio'}
            </button>
          </div>

          {/* Frame Rate (FPS) Toggle */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-sky-600 dark:text-sky-300">
                <Gauge className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Frame Rate (FPS)
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {fpsCap === 'auto'
                    ? 'Auto display refresh rate · Below 60 FPS stays smooth without speeding up'
                    : `Capped at ${fpsCap} FPS · Physics will never speed up below 60 FPS`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
              {(['auto', 30, 60, 120] as FpsCapOption[]).map((option) => {
                const selected = fpsCap === option;
                return (
                  <button
                    key={String(option)}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setFpsCap(option);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      selected
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                    }`}
                  >
                    {option === 'auto' ? 'Auto' : `${option} FPS`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gameplay Display Scale */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-sky-600 dark:text-sky-300">
                <Maximize2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>Game Display Scale</span>
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-500/20 text-sky-800 dark:text-sky-200 tabular-nums">
                    {Math.round(gameplayScale * 100)}%
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Adjust how big the game appears while playing (zoomed out at 60% to zoomed in at 160%).
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums pl-1">
                60%
              </span>
              <input
                type="range"
                aria-label="Game Display Scale"
                min={MIN_GAMEPLAY_SCALE}
                max={MAX_GAMEPLAY_SCALE}
                step={0.05}
                value={gameplayScale}
                onChange={(e) => setGameplayScale(Number(e.target.value))}
                className="w-28 sm:w-36 accent-sky-600 cursor-pointer"
              />
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                160%
              </span>
              <button
                type="button"
                disabled={Math.abs(gameplayScale - DEFAULT_GAMEPLAY_SCALE) < 0.01}
                onClick={() => {
                  sounds.playClick();
                  setGameplayScale(DEFAULT_GAMEPLAY_SCALE);
                }}
                className="px-2.5 py-1 rounded-xl text-xs font-bold backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 disabled:opacity-40 text-slate-800 dark:text-white border border-white/80 dark:border-white/20 transition cursor-pointer disabled:cursor-default"
              >
                Reset
              </button>
            </div>
          </div>

          {/* 4 GB RAM / Chromebook Lag Optimization */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-emerald-600 dark:text-emerald-300">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>Chromebook &amp; 4 GB RAM Mode</span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                      lowRamActive
                        ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                        : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lowRamActive ? 'Active' : 'Standard'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {lowRamMode === 'auto'
                    ? detectedLowRamHardware
                      ? 'Auto-detected Chromebook / <=4 GB RAM hardware: culls off-screen tiles, simplifies terrain speckles & trims particles.'
                      : 'Auto: enables lightweight Chromebook 4 GB RAM renderer automatically when low memory hardware is detected.'
                    : lowRamMode === 'on'
                    ? 'Always On: lightweight terrain drawing, viewport culling, 1x pixel scaling & reduced particles.'
                    : 'Off: full visual detail on every block and particle effect.'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
              {(['auto', 'on', 'off'] as LowRamModeOption[]).map((opt) => {
                const selected = lowRamMode === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setLowRamMode(opt);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                      selected
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                    }`}
                  >
                    {opt === 'auto' ? 'Auto' : opt === 'on' ? 'Always On' : 'Off'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real Liquid Glass Toggle (Mac, iPad, iPhone only) */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-sky-600 dark:text-sky-300">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>Liquid Glass</span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                      liquidGlass.active
                        ? 'bg-sky-500/20 text-sky-800 dark:text-sky-200'
                        : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {liquidGlass.active
                      ? `Active (${liquidGlass.platform})`
                      : liquidGlass.supported
                        ? 'Disabled'
                        : 'Fallback Glass'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {liquidGlass.supported
                    ? liquidGlass.enabled
                      ? `Real Liquid Glass optics enabled for ${liquidGlass.platform}. Disable anytime for standard blurred glass.`
                      : `Real Liquid Glass is turned off on this ${liquidGlass.platform}; using clean blurred glass fallback.`
                    : 'Clean blurred glass fallback active. Real Liquid Glass is strictly enabled only on Mac, iPad, and iPhone.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                liquidGlass.setEnabled(!liquidGlass.enabled);
              }}
              className={`px-4 py-2.5 rounded-2xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                !liquidGlass.supported
                  ? 'bg-white/55 dark:bg-white/10 border-white/75 dark:border-white/20 text-slate-700 dark:text-slate-200'
                  : liquidGlass.enabled
                    ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                    : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
              }`}
            >
              {!liquidGlass.supported
                ? liquidGlass.enabled
                  ? 'Apple Only (Auto)'
                  : 'Apple Only (Off)'
                : liquidGlass.enabled
                  ? 'Enabled (Disable)'
                  : 'Disabled (Enable)'}
            </button>
          </div>

          {/* Foldable L-Shape Editor Mode */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-indigo-600 dark:text-indigo-300">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>Foldable L-Shape Mode</span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                      foldable.isFolded
                        ? 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-200'
                        : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {foldable.isFolded ? 'L-Shape Active' : 'Standard'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {foldable.mode === 'auto'
                    ? foldable.hardwareFolded
                      ? 'Folded posture detected: top half shows the map; bottom half holds the top bar and controls.'
                      : 'Auto: switches gameplay & editor to L-shape split when folded (map on top; top bar, joystick, jump & settings below).'
                    : foldable.mode === 'on'
                    ? 'Always On: shows map on the top half with the top bar, joystick, jump button & editor panels below.'
                    : 'Off: keeps standard full-screen layout even when device posture is folded.'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
              {(['auto', 'on', 'off'] as FoldableModeOption[]).map((opt) => {
                const selected = foldable.mode === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      foldable.setMode(opt);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                      selected
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                    }`}
                  >
                    {opt === 'auto' ? 'Auto' : opt === 'on' ? 'Always On' : 'Off'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Advanced Plugins Toggle (Hidden by default) */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-sky-500/15 border border-sky-400/35 text-sky-600 dark:text-sky-300 shadow-sm">
                <Blocks className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Advanced Plugins
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Hidden by default. Enables visual Word-Block item coding, Design Studio, and /Plugins/studio.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setAdvancedPluginsEnabled(!advancedPluginsEnabled);
              }}
              className={`px-4 py-2.5 rounded-2xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                advancedPluginsEnabled
                  ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                  : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
              }`}
            >
              {advancedPluginsEnabled ? 'Enabled' : 'Hidden (Enable)'}
            </button>
          </div>

          {/* Cubio.ai Settings Shortcut Card */}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveTab('gameai');
            }}
            className="w-full p-5 rounded-3xl backdrop-blur-2xl bg-white/55 hover:bg-white/75 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/20 shadow-lg flex items-center justify-between gap-3 text-left transition cursor-pointer group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-2xl bg-violet-500/15 border border-violet-400/35 text-violet-600 dark:text-violet-300">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  All Cubio.ai Settings
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Switch between CUBIO.AI, Groq, and ChatGPT, reset to CUBIO.AI, and inspect server quota.
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
          </button>

          {/* Account, Transfer Maps, Merge Accounts, Tutorial, Version Log */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onOpenAccount();
              }}
              className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/20 shadow-lg text-left transition cursor-pointer"
            >
              <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-300 mb-2.5" />
              <div className="text-sm font-black text-slate-900 dark:text-white">Account</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {isLocalAcc ? 'Local account · switch or log in' : 'Login, email & password'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowTransferMaps(true);
              }}
              className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/20 shadow-lg text-left transition cursor-pointer"
            >
              <Send className="w-5 h-5 text-cyan-600 dark:text-cyan-300 mb-2.5" />
              <div className="text-sm font-black text-slate-900 dark:text-white">Transfer Maps</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Send selected maps to a friend
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowMergeAccounts(true);
              }}
              className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/20 shadow-lg text-left transition cursor-pointer"
            >
              <GitMerge className="w-5 h-5 text-violet-600 dark:text-violet-300 mb-2.5" />
              <div className="text-sm font-black text-slate-900 dark:text-white">Merge Accounts</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Move maps, pets, coins &amp; hearts
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onOpenTutorial();
              }}
              className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/20 shadow-lg text-left transition cursor-pointer"
            >
              <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-300 mb-2.5" />
              <div className="text-sm font-black text-slate-900 dark:text-white">Tutorial</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Controls &amp; builder guide
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onOpenVersionLog();
              }}
              className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/20 shadow-lg text-left transition cursor-pointer"
            >
              <History className="w-5 h-5 text-indigo-600 dark:text-indigo-300 mb-2.5" />
              <div className="text-sm font-black text-slate-900 dark:text-white">Release Log V3.0</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                View recent updates
              </div>
            </button>
          </div>

          {/* Primary Site & Alternate Mirror Links */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Official Site &amp; Mirror Links
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <a
                href="https://cubioplay.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs shadow-sm transition"
              >
                <div className="min-w-0">
                  <div className="font-black text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>Cubio Official</span>
                  </div>
                  <div className="text-[11px] text-sky-700 dark:text-sky-300 font-mono truncate">
                    https://cubioplay.com
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0 ml-2" />
              </a>
              <a
                href="https://createagame.netlify.app/#"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-white/70 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/90 dark:border-white/20 text-xs shadow-sm transition"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white">Netlify Mirror</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                    https://createagame.netlify.app/#
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-600 dark:text-sky-300 shrink-0 ml-2" />
              </a>
              <a
                href="https://createagame-alternate.vercel.app/#"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-white/70 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/90 dark:border-white/20 text-xs shadow-sm transition"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white">Vercel Mirror</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                    https://createagame-alternate.vercel.app/#
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-600 dark:text-sky-300 shrink-0 ml-2" />
              </a>
            </div>
          </div>
        </div>
      )}
    </FullScreenGlassShell>
  );
};
