import React, { useState } from 'react';
import { GameAiSettingsPanel } from './GameAiSettingsPanel';
import { ControlsRemapPanel } from './ControlsRemapPanel';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { PWAInstallButton } from './PWAInstallButton';
import { AccountMergeModal } from './AccountMergeModal';
import { TransferMapsModal } from './TransferMapsModal';
import { AiProviderId } from '../services/gameAiService';
import { CubioParentalPanel } from './CubioParentalPanel';
import { CubioTrailerCard } from './CubioTrailerCard';
import { DeathAnimationPreview } from './DeathAnimationPreview';
import {
  appendParentalLog,
  formatDurationCompact,
  formatMinutesLabel,
  isValidParentalPinFormat,
  useParentalControl,
  verifyParentalPin,
} from '../services/parentalService';
import { setAdvancedPluginsEnabled, useAdvancedPluginsEnabled } from '../services/pluginService';
import { setMyFeedHidden, useMyFeedHidden } from '../services/myFeedService';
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
import {
  DeathAnimationStyle,
  MobileControlStyle,
  MobileControlsDefault,
  updateGameplayPreferences,
  useGameplayPreferences,
} from '../services/controlsService';
import { useLiquidGlass } from '../services/liquidGlassService';
import { useFoldableState, FoldableModeOption } from '../services/foldableService';
import {
  isCurrentAccountLocal,
  upgradeLocalAccountToPublic,
  validateNewUsername,
  MAX_USERNAME_LENGTH,
} from '../services/authService';
import { getMyProfile } from '../services/profileService';
import {
  MAX_AR_PLAYERS,
  setAiLabEnabled,
  setArModeEnabled,
  setArPlayerCount,
  useExperimentalSettings,
} from '../services/experimentalService';
import {
  setEventDisabledByUser,
  useEventSchedule,
} from '../services/eventScheduleService';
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
  Gamepad2,
  Eye,
  EyeOff,
  Shield,
  KeyRound,
  AlertCircle,
  FlaskConical,
  Hand,
  Calendar,
} from 'lucide-react';

interface SettingsModalProps {
  initialTab?: 'general' | 'controls' | 'gameai' | 'parental';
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
  const parental = useParentalControl();
  const [settingsPinUnlocked, setSettingsPinUnlocked] = useState<boolean>(false);
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [unlockPinError, setUnlockPinError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'general' | 'controls' | 'gameai' | 'parental'>(
    initialTab
  );
  const [showMergeAccounts, setShowMergeAccounts] = useState(false);
  const [showTransferMaps, setShowTransferMaps] = useState(false);
  const advancedPluginsEnabled = useAdvancedPluginsEnabled();
  const hideMyFeed = useMyFeedHidden();
  const fpsCap = useFpsCap();
  const gameplayScale = useGameplayScale();
  const gameplayPrefs = useGameplayPreferences();
  const experimental = useExperimentalSettings();
  const eventScheduleEntries = useEventSchedule();
  const [joystickSide, setJoystickSide] = useState<'left' | 'right'>(() => {
    try {
      return localStorage.getItem('cag_joystick_side') === 'right' ? 'right' : 'left';
    } catch {
      return 'left';
    }
  });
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

  const handleUnlockSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockPinError(null);
    if (!isValidParentalPinFormat(unlockPinInput)) {
      setUnlockPinError('Enter the 4-digit parent code.');
      return;
    }
    setUnlockBusy(true);
    sounds.playClick();
    const ok = await verifyParentalPin(unlockPinInput, parental.config);
    setUnlockBusy(false);
    if (!ok) {
      setUnlockPinError('Incorrect 4-digit parent code.');
      setUnlockPinInput('');
      return;
    }
    setUnlockPinInput('');
    setSettingsPinUnlocked(true);
    appendParentalLog('pin_unlock', 'Unlocked Settings with Parent PIN');
  };

  const isSettingsLocked = parental.isActive && parental.hasPin && !settingsPinUnlocked;

  return (
    <FullScreenGlassShell
      title="Settings"
      subtitle="Manage CubioParental Service, Cubio.ai engine, audio, account, and application options."
      icon={<SlidersHorizontal className="w-5 h-5 text-sky-600" />}
      onBack={onClose}
      backLabel="Back to Home"
      maxWidthClass="max-w-4xl"
    >
      {isSettingsLocked ? (
        <div className="max-w-md mx-auto my-8 p-6 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 shadow-2xl space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl backdrop-blur-xl bg-sky-500/20 border border-sky-400/45 text-sky-700 dark:text-sky-200 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              CubioParental Service Lock
            </h2>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Enter the 4-digit Parent PIN to unlock Settings and manage screen time, maps, or party permissions.
            </p>
          </div>

          <form onSubmit={handleUnlockSettings} className="space-y-3">
            <div className="flex items-center justify-center">
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                autoFocus
                value={unlockPinInput}
                onChange={(e) => {
                  setUnlockPinError(null);
                  setUnlockPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="4-digit PIN"
                className="w-48 px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/80 dark:border-white/25 text-lg font-mono font-black tracking-[0.45em] text-center text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-xs outline-none focus:border-sky-500"
              />
            </div>

            {unlockPinError && (
              <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/45 text-rose-900 dark:text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{unlockPinError}</span>
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onClose();
                }}
                className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white transition cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="submit"
                disabled={unlockBusy || !isValidParentalPinFormat(unlockPinInput)}
                className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-600/85 hover:bg-sky-500 disabled:opacity-50 border border-sky-300/50 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{unlockBusy ? 'Checking...' : 'Unlock Settings'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Segmented Tab Bar */}
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-md overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('general');
              }}
              className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer ${
                activeTab === 'general'
                  ? 'bg-white dark:bg-white/20 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-300" />
              <span>General &amp; More</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('controls');
              }}
              className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer ${
                activeTab === 'controls'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Controls &amp; Remap</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('parental');
              }}
              className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer ${
                activeTab === 'parental'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>CubioParental</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('gameai');
              }}
              className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition cursor-pointer ${
                activeTab === 'gameai'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Cubio.ai</span>
            </button>
          </div>

          {activeTab === 'gameai' ? (
            <div className="mt-5">
              <GameAiSettingsPanel onProviderChange={onProviderChange} />
            </div>
          ) : activeTab === 'controls' ? (
            <div className="mt-5">
              <ControlsRemapPanel variant="shell" />
            </div>
          ) : activeTab === 'parental' ? (
            <div className="mt-5">
              <CubioParentalPanel
                onPinConfigured={() => setSettingsPinUnlocked(true)}
                onLockSettingsNow={() => setSettingsPinUnlocked(false)}
              />
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Category 1: Account & Family */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04]">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Account &amp; Family
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Sign-in, parental controls, map transfers, and account merging
                  </div>
                </div>

                <div className="divide-y divide-white/50 dark:divide-white/12">
                  {/* CubioParental Quick Row */}
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveTab('parental');
                    }}
                    className="w-full px-5 py-4 hover:bg-white/35 dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 text-left transition cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl backdrop-blur-xl bg-sky-500/20 border border-sky-400/40 text-sky-600 dark:text-sky-300 shrink-0">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                          <span>CubioParental Service</span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                              parental.isActive
                                ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                                : 'bg-white/40 dark:bg-white/10 border-white/70 dark:border-white/20 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {parental.isActive ? 'Active' : 'Setup'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {parental.isActive
                            ? `Used today: ${formatDurationCompact(parental.usedSecondsToday)} | Limit: ${formatMinutesLabel(parental.config.dailyLimitMinutes)} | ${parental.isKidSafeMapsActive ? 'Kid-Safe Maps' : 'All Maps'}`
                            : 'Set a 4-digit parent lock, daily screen-time limits, kid-safe maps, party locks, or link a Parent Cubio account'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
                  </button>

                  {/* Make Local Account Public Form */}
                  {(isLocalAcc || publicUpgradeSuccess) && (
                    <form
                      onSubmit={handleMakeAccountPublic}
                      className="px-5 py-4 space-y-3.5 bg-indigo-500/[0.04]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shadow-sm text-indigo-600 dark:text-indigo-300">
                            <Globe className="w-4 h-4" />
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

                  {/* Account Actions Grid */}
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onClose();
                        onOpenAccount();
                      }}
                      className="p-4 rounded-2xl bg-white/50 hover:bg-white/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-white/80 dark:border-white/15 shadow-sm text-left transition cursor-pointer"
                    >
                      <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-300 mb-2" />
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
                      className="p-4 rounded-2xl bg-white/50 hover:bg-white/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-white/80 dark:border-white/15 shadow-sm text-left transition cursor-pointer"
                    >
                      <Send className="w-4 h-4 text-cyan-600 dark:text-cyan-300 mb-2" />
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
                      className="p-4 rounded-2xl bg-white/50 hover:bg-white/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-white/80 dark:border-white/15 shadow-sm text-left transition cursor-pointer"
                    >
                      <GitMerge className="w-4 h-4 text-violet-600 dark:text-violet-300 mb-2" />
                      <div className="text-sm font-black text-slate-900 dark:text-white">Merge Accounts</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        Move maps, pets, coins &amp; hearts
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Category 2: Gameplay & Audio */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04]">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Gameplay &amp; Audio
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Sound effects, screen shake, particles, and respawn animation style
                  </div>
                </div>

                <div className="divide-y divide-white/50 dark:divide-white/12">
                  {/* Sound Effects */}
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 shrink-0">
                        {isMuted ? (
                          <VolumeX className="w-4 h-4 text-rose-500 dark:text-rose-300" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">Sound Effects</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {isMuted ? 'Audio is currently muted' : 'Game sound effects enabled'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                        isMuted
                          ? 'bg-rose-500 hover:bg-rose-400 border-rose-400 text-white'
                          : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-white'
                      }`}
                    >
                      {isMuted ? 'Muted' : 'On'}
                    </button>
                  </div>

                  {/* Screen Shake */}
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Screen Shake Effects
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Camera shake on heavy impacts, explosions, and slams
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateGameplayPreferences({
                          screenShakeEnabled: !gameplayPrefs.screenShakeEnabled,
                        });
                      }}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        gameplayPrefs.screenShakeEnabled
                          ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {gameplayPrefs.screenShakeEnabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  {/* Particle Density */}
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Particle Effects
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Reduce sparks, trails, and emitter particles for cleaner visuals
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateGameplayPreferences({
                          reducedParticles: !gameplayPrefs.reducedParticles,
                        });
                      }}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        !gameplayPrefs.reducedParticles
                          ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {gameplayPrefs.reducedParticles ? 'Reduced' : 'Full'}
                    </button>
                  </div>

                  {/* Death Animation Style */}
                  <div className="px-5 py-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          Death Animation
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          Choose between the Mario-style spinning fall or the classic burst respawn
                        </div>
                      </div>
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/15 shrink-0">
                        {(
                          [
                            { id: 'mario', label: 'Mario Style' },
                            { id: 'classic', label: 'Classic' },
                          ] as Array<{ id: DeathAnimationStyle; label: string }>
                        ).map((opt) => {
                          const active = gameplayPrefs.deathAnimationStyle === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateGameplayPreferences({ deathAnimationStyle: opt.id });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                                active
                                  ? 'bg-indigo-600 text-white shadow-sm'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <DeathAnimationPreview
                        style="mario"
                        compact
                        selected={gameplayPrefs.deathAnimationStyle === 'mario'}
                        onSelect={() => {
                          sounds.playClick();
                          updateGameplayPreferences({ deathAnimationStyle: 'mario' });
                        }}
                      />
                      <DeathAnimationPreview
                        style="classic"
                        compact
                        selected={gameplayPrefs.deathAnimationStyle === 'classic'}
                        onSelect={() => {
                          sounds.playClick();
                          updateGameplayPreferences({ deathAnimationStyle: 'classic' });
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Category 3: Controls & Input */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04]">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Controls &amp; Input
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Mobile touch controls, keybind hints, and controller remapping
                  </div>
                </div>

                <div className="divide-y divide-white/50 dark:divide-white/12">
                  {/* Mobile Controls Default */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Mobile On-Screen Controls
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Choose whether touch controls start Off, Auto on touchscreens, or Always On
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                      {(['off', 'auto', 'on'] as MobileControlsDefault[]).map((opt) => {
                        const selected = gameplayPrefs.mobileControlsDefault === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateGameplayPreferences({ mobileControlsDefault: opt });
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                            }`}
                          >
                            {opt === 'off' ? 'Off' : opt === 'auto' ? 'Auto' : 'Always On'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile Control Style */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Mobile Control Style
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Use a single joystick or a Left/Right joystick paired with a Jump button
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                      {([
                        { id: 'joystick', label: 'Joystick' },
                        { id: 'side_by_side', label: 'Side-by-Side' },
                      ] as Array<{ id: MobileControlStyle; label: string }>).map((opt) => {
                        const selected = gameplayPrefs.mobileControlStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateGameplayPreferences({
                                mobileControlStyle: opt.id,
                                ...(opt.id === 'side_by_side' &&
                                gameplayPrefs.mobileControlsDefault === 'off'
                                  ? { mobileControlsDefault: 'on' }
                                  : {}),
                              });
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile Controls Side */}
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Mobile Controls Side
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Which side holds the movement joystick; Jump sits opposite
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                      {(['left', 'right'] as const).map((side) => {
                        const selected = joystickSide === side;
                        return (
                          <button
                            key={side}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setJoystickSide(side);
                              try {
                                localStorage.setItem('cag_joystick_side', side);
                                window.dispatchEvent(new CustomEvent('cag_joystick_side_update'));
                              } catch {}
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                              selected
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                            }`}
                          >
                            {side === 'left' ? 'Left' : 'Right'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Control Hints */}
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        Keyboard Hint Bar
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Show the small keybind reminder bar at the bottom while playing
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateGameplayPreferences({
                          showControlHints: !gameplayPrefs.showControlHints,
                        });
                      }}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        gameplayPrefs.showControlHints
                          ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {gameplayPrefs.showControlHints ? 'Shown' : 'Hidden'}
                    </button>
                  </div>

                  {/* Remap Shortcut Row */}
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveTab('controls');
                    }}
                    className="w-full px-5 py-4 hover:bg-white/35 dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 text-left transition cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-600 dark:text-indigo-300 shrink-0">
                        <Gamepad2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          Controls &amp; Controller Remapping
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          Remap controller buttons, stick deadzone, D-pad movement, and keyboard keys
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
                  </button>
                </div>
              </div>

              {/* Category 4: Display & Performance */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04]">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Display &amp; Performance
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Zoom scale, frame rate, memory optimization, glass visuals, and foldable screen layout
                  </div>
                </div>

                <div className="divide-y divide-white/50 dark:divide-white/12">
                  {/* Game Display Scale */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 text-sky-600 dark:text-sky-300 shrink-0">
                        <Maximize2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                          <span>Game Display Scale</span>
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-500/20 text-sky-800 dark:text-sky-200 tabular-nums">
                            {Math.round(gameplayScale * 100)}%
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          How big the game appears while playing (60% to 160%)
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 p-1.5 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums pl-1">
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
                        className="w-28 sm:w-32 accent-sky-600 cursor-pointer"
                      />
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        160%
                      </span>
                      <button
                        type="button"
                        disabled={Math.abs(gameplayScale - DEFAULT_GAMEPLAY_SCALE) < 0.01}
                        onClick={() => {
                          sounds.playClick();
                          setGameplayScale(DEFAULT_GAMEPLAY_SCALE);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/75 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 disabled:opacity-40 text-slate-800 dark:text-white border border-white/80 dark:border-white/20 transition cursor-pointer disabled:cursor-default"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Frame Rate (FPS) */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 text-sky-600 dark:text-sky-300 shrink-0">
                        <Gauge className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          Frame Rate (FPS)
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {fpsCap === 'auto'
                            ? 'Auto display refresh rate'
                            : `Capped at ${fpsCap} FPS`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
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
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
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

                  {/* 4 GB RAM / Chromebook Lag Optimization */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 text-emerald-600 dark:text-emerald-300 shrink-0">
                        <Cpu className="w-4 h-4" />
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
                          {detectedLowRamHardware
                            ? 'Low-RAM device detected: simplifies terrain & culls off-screen blocks'
                            : 'Auto enables lightweight rendering on low-memory devices'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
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
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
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

                  {/* Liquid Glass */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 text-sky-600 dark:text-sky-300 shrink-0">
                        <Sparkles className="w-4 h-4" />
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
                            ? `Adaptive Liquid Glass optics for ${liquidGlass.platform}`
                            : 'Clean blurred transparent glass active'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        liquidGlass.setEnabled(!liquidGlass.enabled);
                      }}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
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
                          ? 'Enabled'
                          : 'Disabled'}
                    </button>
                  </div>

                  {/* Foldable L-Shape Mode */}
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 text-indigo-600 dark:text-indigo-300 shrink-0">
                        <Smartphone className="w-4 h-4" />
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
                          Split map on top half with controls on bottom half when folded
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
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
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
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
                </div>
              </div>

              {/* Category 5: AI & Extras */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04]">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    AI &amp; Extras
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Cubio.ai configuration, plugins, My Feed visibility, and app install
                  </div>
                </div>

                <div className="divide-y divide-white/50 dark:divide-white/12">
                  {/* Cubio.ai Settings Shortcut */}
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveTab('gameai');
                    }}
                    className="w-full px-5 py-4 hover:bg-white/35 dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 text-left transition cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-violet-500/15 border border-violet-400/35 text-violet-600 dark:text-violet-300 shrink-0">
                        <Bot className="w-4 h-4" />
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

                  {/* Advanced Plugins */}
                  <div className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-600 dark:text-sky-300 shrink-0">
                        <Blocks className="w-4 h-4" />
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
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                        advancedPluginsEnabled
                          ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {advancedPluginsEnabled ? 'Enabled' : 'Hidden (Enable)'}
                    </button>
                  </div>

                  {/* Hide My Feed on Pages */}
                  <div className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 text-[#b34d00] dark:text-[#ffae52] shrink-0">
                        {hideMyFeed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          Hide My Feed on Pages
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {hideMyFeed
                            ? 'My Feed recommendations are hidden from Home, Community Maps, and completion screens.'
                            : 'Show personalized My Feed sections on Home, Community Maps, and completion screens.'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setMyFeedHidden(!hideMyFeed);
                      }}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                        hideMyFeed
                          ? 'bg-[#ff9429]/85 hover:bg-[#ffa64d]/95 border-[#ffaa55]/70 text-[#291002]'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {hideMyFeed ? 'Hidden (Show)' : 'Visible (Hide)'}
                    </button>
                  </div>
                </div>

                {/* Install App Card (auto-hides if already installed) */}
                <div className="px-4 pb-4 empty:hidden">
                  <PWAInstallButton variant="full" />
                </div>
              </div>

              {/* Category 6: Help & Links */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04]">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Help &amp; Links
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Guides, release history, trailer, and official mirrors
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onClose();
                        onOpenTutorial();
                      }}
                      className="p-4 rounded-2xl bg-white/50 hover:bg-white/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-white/80 dark:border-white/15 shadow-sm text-left transition cursor-pointer flex items-center gap-3"
                    >
                      <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-600 dark:text-sky-300 shrink-0">
                        <HelpCircle className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">Tutorial</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          Controls &amp; builder guide
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onClose();
                        onOpenVersionLog();
                      }}
                      className="p-4 rounded-2xl bg-white/50 hover:bg-white/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-white/80 dark:border-white/15 shadow-sm text-left transition cursor-pointer flex items-center gap-3"
                    >
                      <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-600 dark:text-indigo-300 shrink-0">
                        <History className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">Version History</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          View chronological updates
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Cubio Trailer */}
                  <CubioTrailerCard variant="settings" />

                  {/* Official & Mirror Links */}
                  <div className="space-y-2.5 pt-1">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Other Links
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <a
                        href="https://cubioplay.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-2xl backdrop-blur-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs shadow-sm transition"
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
                        href="https://cubioplay.vercel.app"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/70 dark:border-white/20 text-xs shadow-sm transition"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span>CubioPlay Vercel</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
                            https://cubioplay.vercel.app
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-indigo-600 dark:text-sky-300 shrink-0 ml-2" />
                      </a>
                      <a
                        href="https://levelcraft.ai.studio"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/70 dark:border-white/20 text-xs shadow-sm transition"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span>LevelCraft AI Studio</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
                            https://levelcraft.ai.studio
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-indigo-600 dark:text-sky-300 shrink-0 ml-2" />
                      </a>
                      <a
                        href="https://cubioplay.onrender.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/70 dark:border-white/20 text-xs shadow-sm transition"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span>CubioPlay Render</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
                            https://cubioplay.onrender.com/
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-indigo-600 dark:text-sky-300 shrink-0 ml-2" />
                      </a>
                      <a
                        href="https://cubioplay.netlify.app/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/70 dark:border-white/20 text-xs shadow-sm transition"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span>CubioPlay Netlify</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
                            https://cubioplay.netlify.app/
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-indigo-600 dark:text-sky-300 shrink-0 ml-2" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Category: Event Schedule */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/60 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/5 dark:border-white/10 bg-white/40 dark:bg-white/[0.04] flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                        Event Schedule
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Seasonal events turn on during their dates. Disable any event here.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onClose();
                      window.dispatchEvent(new CustomEvent('cag_open_schedule'));
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-slate-300/70 dark:border-white/20 text-[11px] font-bold text-slate-800 dark:text-slate-100 shrink-0 transition cursor-pointer"
                  >
                    Open /Schedule
                  </button>
                </div>

                <div className="divide-y divide-black/5 dark:divide-white/10">
                  {eventScheduleEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/15 dark:border-white/30"
                          style={{ backgroundColor: entry.accentColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {entry.name}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {entry.dateRangeLabel}
                            {entry.isInWindow
                              ? entry.isDisabledByUser
                                ? ' · Disabled by you'
                                : ' · Live now'
                              : ' · Closed'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setEventDisabledByUser(entry.id, !entry.isDisabledByUser);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                          entry.isDisabledByUser
                            ? 'bg-slate-500/15 border-slate-400/35 text-slate-700 dark:text-slate-300'
                            : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                        }`}
                      >
                        {entry.isDisabledByUser ? 'Off' : 'Auto On'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Category 7: Experimental Features (Always Very Bottom) */}
              <div className="rounded-3xl backdrop-blur-2xl bg-amber-500/[0.08] dark:bg-amber-400/[0.06] border border-amber-500/35 dark:border-amber-300/25 shadow-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-amber-500/25 dark:border-amber-300/15 bg-amber-500/10 dark:bg-amber-400/[0.06] flex items-center gap-2.5">
                  <FlaskConical className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-200">
                      Experimental Features
                    </div>
                    <div className="text-[11px] text-amber-800/80 dark:text-amber-200/75">
                      Early preview features turned off by default. Use at your own pace.
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-amber-500/15 dark:divide-amber-300/10">
                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
                        <Hand className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                          <span>AR Mode (Hand Tracking)</span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                              experimental.arModeEnabled
                                ? 'bg-amber-500/25 border-amber-500/50 text-amber-900 dark:text-amber-100'
                                : 'bg-white/40 dark:bg-white/10 border-white/70 dark:border-white/20 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {experimental.arModeEnabled ? 'Enabled' : 'Off by Default'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          Play solo or with up to {MAX_AR_PLAYERS} people on one shared screen (camera zooms out as players spread apart). Left hand moves left only (returning to center never moves right), right hand moves right only (returning to center never moves left), lowering your hand down or making a fist stops moving, and raising one or both open hands above the jump line triggers one single jump.
                        </div>
                        <div className="text-[11px] text-amber-800/80 dark:text-amber-200/75">
                          Camera runs locally in your browser and turns off when you leave a level or disable AR Mode.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setArModeEnabled(!experimental.arModeEnabled);
                      }}
                      className={`px-4 py-2.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                        experimental.arModeEnabled
                          ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {experimental.arModeEnabled ? 'Disable AR Mode' : 'Enable AR Mode'}
                    </button>
                  </div>
                  {experimental.arModeEnabled && (
                    <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-500/[0.05]">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white">
                          Players on One Device (Shared Screen)
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">
                          Each person gets an assigned cube and their own zone in front of the camera. You can also switch this live inside the AR preview.
                        </div>
                      </div>
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-white/60 dark:bg-white/10 border border-amber-500/30 shrink-0">
                        {Array.from({ length: MAX_AR_PLAYERS }, (_, i) => i + 1).map((n) => {
                          const selected = experimental.arPlayerCount === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                setArPlayerCount(n);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                                selected
                                  ? 'bg-amber-600 text-white shadow-sm'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                              }`}
                            >
                              {n}P
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5">
                        <FlaskConical className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                          <span>Cubio AI Lab (/ai/lab)</span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                              experimental.aiLabEnabled
                                ? 'bg-indigo-500/25 border-indigo-500/50 text-indigo-900 dark:text-indigo-100'
                                : 'bg-white/40 dark:bg-white/10 border-white/70 dark:border-white/20 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {experimental.aiLabEnabled ? 'Enabled' : 'Off by Default'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          Train a group of AI Cubios across 100 normal-block levels, prebuilt maps, or community courses. Inspect their live thoughts, read what they choose to share, save intelligence on your device, feed insights into Cubio.ai (/ai), and race your trained AI 1v1.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setAiLabEnabled(!experimental.aiLabEnabled);
                      }}
                      className={`px-4 py-2.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition cursor-pointer ${
                        experimental.aiLabEnabled
                          ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400 text-white'
                          : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/90 dark:border-white/20 text-slate-800 dark:text-white'
                      }`}
                    >
                      {experimental.aiLabEnabled ? 'Disable AI Lab' : 'Enable AI Lab'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </FullScreenGlassShell>
  );
};
