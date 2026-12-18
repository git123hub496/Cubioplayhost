import React, { useState } from 'react';
import {
  Shield,
  Lock,
  Clock,
  Users,
  MessageSquare,
  Blocks,
  Link2,
  Unlink,
  Plus,
  RotateCcw,
  KeyRound,
  Check,
  AlertCircle,
  UserPlus,
  Sparkles,
} from 'lucide-react';
import {
  ParentalControlConfig,
  computeParentalLiveStatus,
  formatDurationCompact,
  formatMinutesLabel,
  hashParentalPin,
  isValidParentalPinFormat,
  linkChildFromParentDevice,
  linkParentAccountByUsername,
  unlinkParentAccountOnCurrentDevice,
  updateCurrentDeviceParentalConfig,
  updateRemoteChildParentalConfig,
  useLinkedChildrenParental,
  useParentalControl,
} from '../services/parentalService';
import { isCurrentAccountLocal } from '../services/authService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';

const LIMIT_PRESETS = [0, 15, 30, 45, 60, 90, 120];

interface CubioParentalPanelProps {
  onPinConfigured?: () => void;
  onLockSettingsNow?: () => void;
}

export const CubioParentalPanel: React.FC<CubioParentalPanelProps> = ({
  onPinConfigured,
  onLockSettingsNow,
}) => {
  const status = useParentalControl();
  const { config } = status;
  const { children: linkedChildren, loading: loadingChildren } = useLinkedChildrenParental();
  const myProfile = getMyProfile();
  const isLocalAcc = isCurrentAccountLocal();

  // Setup / Change 4-digit PIN state
  const [setupPin, setSetupPin] = useState('');
  const [setupPinConfirm, setSetupPinConfirm] = useState('');
  const [showChangePin, setShowChangePin] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);

  // Custom daily limit input
  const [customLimitInput, setCustomLimitInput] = useState<string>(() =>
    config.dailyLimitMinutes > 0 ? String(config.dailyLimitMinutes) : '60'
  );

  // Parent account linking state (kid device)
  const [parentUsernameInput, setParentUsernameInput] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Link child from parent device state
  const [childUsernameInput, setChildUsernameInput] = useState('');
  const [childPinInput, setChildPinInput] = useState('');
  const [linkChildBusy, setLinkChildBusy] = useState(false);
  const [linkChildFeedback, setLinkChildFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleSavePinAndEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);

    if (!isValidParentalPinFormat(setupPin)) {
      setPinError('Please enter a 4-digit numeric code (0-9).');
      return;
    }
    if (setupPin !== setupPinConfirm) {
      setPinError('The two 4-digit PIN entries do not match.');
      return;
    }

    setPinBusy(true);
    sounds.playClick();
    try {
      const { pinHash, pinSalt } = await hashParentalPin(setupPin);
      await updateCurrentDeviceParentalConfig({
        enabled: true,
        pinHash,
        pinSalt,
      });
      onPinConfigured?.();
      setSetupPin('');
      setSetupPinConfirm('');
      setShowChangePin(false);
      setPinSuccess(
        status.hasPin
          ? '4-digit Parent PIN updated.'
          : 'CubioParental Service is now enabled on this device.'
      );
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Could not save 4-digit PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  const handleToggleEnabled = async () => {
    sounds.playClick();
    if (!status.hasPin) return;
    await updateCurrentDeviceParentalConfig({
      enabled: !config.enabled,
    });
  };

  const handleSetDailyLimit = async (minutes: number) => {
    sounds.playClick();
    const clamped = Math.max(0, Math.min(480, Math.floor(minutes)));
    setCustomLimitInput(clamped > 0 ? String(clamped) : '60');
    await updateCurrentDeviceParentalConfig({
      dailyLimitMinutes: clamped,
    });
  };

  const handleAddBonusMinutes = async (bonusMins: number) => {
    sounds.playCoin();
    await updateCurrentDeviceParentalConfig((prev) => ({
      ...prev,
      extraMinutesToday: Math.max(0, (prev.extraMinutesToday || 0) + bonusMins),
    }));
  };

  const handleResetTodayTimer = async () => {
    sounds.playClick();
    await updateCurrentDeviceParentalConfig({
      screenTimeSeconds: 0,
      extraMinutesToday: 0,
    });
  };

  const handleLinkParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkFeedback(null);
    if (!parentUsernameInput.trim()) return;
    setLinkBusy(true);
    sounds.playClick();
    const res = await linkParentAccountByUsername(parentUsernameInput);
    setLinkBusy(false);
    if (!res.success) {
      setLinkFeedback({ type: 'err', text: res.error || 'Could not link Parent account.' });
      return;
    }
    setParentUsernameInput('');
    setLinkFeedback({
      type: 'ok',
      text: `Linked to Parent account ${res.account?.username}. They can now manage screen time and view live usage from their device.`,
    });
  };

  const handleUnlinkParent = async () => {
    sounds.playClick();
    await unlinkParentAccountOnCurrentDevice();
    setLinkFeedback({ type: 'ok', text: 'Parent account unlinked from this device.' });
  };

  const handleLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkChildFeedback(null);
    if (!childUsernameInput.trim()) return;
    setLinkChildBusy(true);
    sounds.playClick();
    const res = await linkChildFromParentDevice(childUsernameInput, childPinInput);
    setLinkChildBusy(false);
    if (!res.success) {
      setLinkChildFeedback({ type: 'err', text: res.error || 'Could not link child account.' });
      return;
    }
    setChildUsernameInput('');
    setChildPinInput('');
    setLinkChildFeedback({
      type: 'ok',
      text: `Linked ${res.childConfig?.childUsername || 'child account'} to your Parent dashboard.`,
    });
  };

  const usedPct =
    status.limitSecondsToday > 0
      ? Math.min(100, Math.round((status.usedSecondsToday / status.limitSecondsToday) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-3 rounded-2xl backdrop-blur-xl bg-sky-500/20 border border-sky-400/45 text-sky-700 dark:text-sky-200 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                <span>CubioParental Service</span>
                <span
                  className={`px-2.5 py-0.5 rounded-xl text-[11px] font-black backdrop-blur-xl border ${
                    status.isActive
                      ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                      : 'bg-white/35 dark:bg-white/10 border-white/60 dark:border-white/20 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {status.isActive ? 'Active' : 'Off'}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                Protect this account ({myProfile.name || 'Player'}) with a 4-digit parent code, live daily screen-time limits, kid-safe maps, and party locks.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {status.isActive && status.hasPin && onLockSettingsNow && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onLockSettingsNow();
                }}
                className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Settings</span>
              </button>
            )}
            {status.hasPin && (
              <button
                type="button"
                onClick={handleToggleEnabled}
                className={`px-4 py-2 rounded-2xl backdrop-blur-xl border text-xs font-black transition cursor-pointer ${
                  config.enabled
                    ? 'bg-emerald-500/80 hover:bg-emerald-500 border-emerald-300/60 text-white'
                    : 'bg-slate-900/70 hover:bg-slate-900/90 border-white/30 text-white'
                }`}
              >
                {config.enabled ? 'Enabled' : 'Enable Service'}
              </button>
            )}
          </div>
        </div>

        {/* Setup / Change 4-Digit Parent PIN */}
        {(!status.hasPin || showChangePin) && (
          <form
            onSubmit={handleSavePinAndEnable}
            className="p-4 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-slate-900/40 border border-white/65 dark:border-white/20 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                <span>
                  {status.hasPin
                    ? 'Change 4-Digit Parent PIN'
                    : 'Set a 4-Digit Parent Code to Activate'}
                </span>
              </div>
              {status.hasPin && (
                <button
                  type="button"
                  onClick={() => {
                    setShowChangePin(false);
                    setPinError(null);
                  }}
                  className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300">
              Kids must have this 4-digit code entered by a parent before opening Settings or extending screen time.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={setupPin}
                onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit PIN (e.g. 1234)"
                required
                className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/20 text-sm font-mono font-black tracking-[0.35em] text-center text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:font-semibold outline-none focus:border-sky-500"
              />
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={setupPinConfirm}
                onChange={(e) => setSetupPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm 4-digit PIN"
                required
                className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/20 text-sm font-mono font-black tracking-[0.35em] text-center text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:font-semibold outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={pinBusy}
                className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-600/85 hover:bg-sky-500 disabled:opacity-50 border border-sky-300/50 text-white text-xs font-black transition cursor-pointer"
              >
                {pinBusy ? 'Saving...' : status.hasPin ? 'Update 4-Digit PIN' : 'Activate Service'}
              </button>
            </div>
            {pinError && (
              <div className="p-2.5 rounded-xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/45 text-rose-900 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}
          </form>
        )}

        {status.hasPin && !showChangePin && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
              <span>4-digit parent lock code configured</span>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowChangePin(true);
                setPinSuccess(null);
              }}
              className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white transition cursor-pointer"
            >
              Change 4-Digit PIN
            </button>
          </div>
        )}

        {pinSuccess && (
          <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{pinSuccess}</span>
          </div>
        )}
      </div>

      {/* Live Screen Time Card */}
      <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-indigo-500/20 border border-indigo-400/45 text-indigo-700 dark:text-indigo-200">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                Live Daily Screen Time
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Tracks active play and browsing time today ({config.screenTimeDateKey})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleAddBonusMinutes(15)}
              className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/45 text-emerald-900 dark:text-emerald-100 text-xs font-black flex items-center gap-1 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>15m Today</span>
            </button>
            <button
              type="button"
              onClick={() => void handleResetTodayTimer()}
              className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Today</span>
            </button>
          </div>
        </div>

        {/* Live Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.06] border border-white/65 dark:border-white/15">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Used Today (Live)
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatDurationCompact(status.usedSecondsToday)}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.06] border border-white/65 dark:border-white/15">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Daily Limit
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatMinutesLabel(config.dailyLimitMinutes)}
              {config.extraMinutesToday > 0 && config.dailyLimitMinutes > 0 && (
                <span className="ml-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  +{config.extraMinutesToday}m
                </span>
              )}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.06] border border-white/65 dark:border-white/15">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Time Remaining
            </div>
            <div
              className={`text-xl font-black font-mono tabular-nums mt-0.5 ${
                status.isTimeLimitReached
                  ? 'text-rose-600 dark:text-rose-300'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {status.limitSecondsToday > 0
                ? formatDurationCompact(status.remainingSecondsToday)
                : 'Unlimited'}
            </div>
          </div>
        </div>

        {status.limitSecondsToday > 0 && (
          <div className="w-full h-2.5 rounded-full backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/60 dark:border-white/15 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                usedPct >= 95
                  ? 'bg-rose-500'
                  : usedPct >= 75
                  ? 'bg-amber-500'
                  : 'bg-sky-500'
              }`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
        )}

        {/* Limit Preset Buttons & Custom Minutes */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Set Daily Time Limit
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {LIMIT_PRESETS.map((mins) => {
              const active = config.dailyLimitMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => void handleSetDailyLimit(mins)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-sky-600/90 border-sky-400 text-white shadow-sm'
                      : 'backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border-white/70 dark:border-white/20 text-slate-800 dark:text-white'
                  }`}
                >
                  {mins === 0 ? 'No Limit' : formatMinutesLabel(mins)}
                </button>
              );
            })}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(customLimitInput, 10);
                if (Number.isFinite(parsed) && parsed >= 1) {
                  void handleSetDailyLimit(parsed);
                }
              }}
              className="flex items-center gap-1.5 ml-auto"
            >
              <input
                type="number"
                min={5}
                max={480}
                value={customLimitInput}
                onChange={(e) => setCustomLimitInput(e.target.value)}
                aria-label="Custom daily limit minutes"
                className="w-20 px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/75 dark:bg-white/15 dark:hover:bg-white/25 border border-white/75 dark:border-white/20 text-xs font-black text-slate-900 dark:text-white transition cursor-pointer"
              >
                Set Min
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Content & Social Restrictions */}
      <div className="rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 shadow-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/55 dark:border-white/15 bg-white/20 dark:bg-white/[0.03]">
          <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Maps, Parties &amp; Safety Rules
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300">
            Control which maps and multiplayer or social features are allowed when CubioParental Service is enabled
          </div>
        </div>

        <div className="divide-y divide-white/45 dark:divide-white/10">
          {/* Kid-Safe Maps Only */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 text-emerald-600 dark:text-emerald-300 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Kid-Safe Maps Only (No Add-ons &amp; No Plugins)
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Restricts gameplay and search results to maps that use zero add-ons, zero plugins, zero extensions, and safe titles and signs.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                const nextSafe = !config.kidSafeMapsOnly;
                void updateCurrentDeviceParentalConfig({
                  kidSafeMapsOnly: nextSafe,
                  allowAddonsAndPlugins: nextSafe ? false : config.allowAddonsAndPlugins,
                });
              }}
              className={`px-4 py-2 rounded-xl backdrop-blur-xl border text-xs font-black whitespace-nowrap shrink-0 transition cursor-pointer ${
                config.kidSafeMapsOnly
                  ? 'bg-emerald-500/85 hover:bg-emerald-500 border-emerald-300/60 text-white'
                  : 'bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border-white/75 dark:border-white/20 text-slate-800 dark:text-white'
              }`}
            >
              {config.kidSafeMapsOnly ? 'Kid-Safe On' : 'All Maps'}
            </button>
          </div>

          {/* Parties & Multiplayer Rooms */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 text-sky-600 dark:text-sky-300 shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Parties, Rooms &amp; Cubio Servers
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Allow or block Online Parties, Wi-Fi Rooms, Cubio Servers, Mini Mashups, and Split-Screen invites.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                void updateCurrentDeviceParentalConfig({
                  allowParties: !config.allowParties,
                });
              }}
              className={`px-4 py-2 rounded-xl backdrop-blur-xl border text-xs font-black whitespace-nowrap shrink-0 transition cursor-pointer ${
                config.allowParties
                  ? 'bg-sky-500/85 hover:bg-sky-500 border-sky-300/60 text-white'
                  : 'bg-rose-500/80 hover:bg-rose-500 border-rose-300/60 text-white'
              }`}
            >
              {config.allowParties ? 'Allowed' : 'Disabled'}
            </button>
          </div>

          {/* Chat & Forums */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 text-violet-600 dark:text-violet-300 shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Chat &amp; Community Forums
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Allow or block live direct messages, group chat rooms, and public Q&amp;A forums.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                void updateCurrentDeviceParentalConfig({
                  allowChat: !config.allowChat,
                });
              }}
              className={`px-4 py-2 rounded-xl backdrop-blur-xl border text-xs font-black whitespace-nowrap shrink-0 transition cursor-pointer ${
                config.allowChat
                  ? 'bg-sky-500/85 hover:bg-sky-500 border-sky-300/60 text-white'
                  : 'bg-rose-500/80 hover:bg-rose-500 border-rose-300/60 text-white'
              }`}
            >
              {config.allowChat ? 'Allowed' : 'Disabled'}
            </button>
          </div>

          {/* Add-ons, Plugins & Extensions */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 text-amber-600 dark:text-amber-300 shrink-0">
                <Blocks className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Add-on Hub, Plugins &amp; Extensions
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {config.kidSafeMapsOnly
                    ? 'Automatically disabled while Kid-Safe Maps Only is turned on.'
                    : 'Allow or block Add-on Studio, Plugins, and Official Extensions pages.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={config.kidSafeMapsOnly}
              onClick={() => {
                sounds.playClick();
                void updateCurrentDeviceParentalConfig({
                  allowAddonsAndPlugins: !config.allowAddonsAndPlugins,
                });
              }}
              className={`px-4 py-2 rounded-xl backdrop-blur-xl border text-xs font-black whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                !config.kidSafeMapsOnly && config.allowAddonsAndPlugins
                  ? 'bg-sky-500/85 hover:bg-sky-500 border-sky-300/60 text-white'
                  : 'bg-rose-500/80 hover:bg-rose-500 border-rose-300/60 text-white'
              }`}
            >
              {!config.kidSafeMapsOnly && config.allowAddonsAndPlugins ? 'Allowed' : 'Disabled'}
            </button>
          </div>
        </div>
      </div>

      {/* Link Parent Account (Kid Device -> Parent Account) */}
      <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 shadow-lg space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/20 border border-sky-400/45 text-sky-700 dark:text-sky-200">
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900 dark:text-white">
              Link Parent Cubio Account
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Let a parent sign into their own Cubio account on another device to see live screen time and update limits remotely.
            </div>
          </div>
        </div>

        {config.parentProfileId && config.parentUsername ? (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-emerald-500/15 border border-emerald-400/45 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
              Linked Parent Account: <span className="font-black">{config.parentUsername}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleUnlinkParent()}
              className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/75 dark:bg-white/15 dark:hover:bg-white/25 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 transition cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5" />
              <span>Unlink Parent</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleLinkParent} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={parentUsernameInput}
              onChange={(e) => setParentUsernameInput(e.target.value)}
              placeholder={
                isLocalAcc
                  ? 'Make this account public first to link a parent account'
                  : 'Enter Parent Cubio username'
              }
              disabled={isLocalAcc || linkBusy}
              className="flex-1 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-500 outline-none focus:border-sky-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isLocalAcc || linkBusy || !parentUsernameInput.trim()}
              className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-600/85 hover:bg-sky-500 disabled:opacity-50 border border-sky-300/50 text-white text-xs font-black transition cursor-pointer"
            >
              {linkBusy ? 'Linking...' : 'Link Parent Account'}
            </button>
          </form>
        )}

        {linkFeedback && (
          <div
            className={`p-2.5 rounded-2xl backdrop-blur-xl border text-xs font-bold ${
              linkFeedback.type === 'ok'
                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-950 dark:text-emerald-100'
                : 'bg-rose-500/20 border-rose-400/45 text-rose-950 dark:text-rose-100'
            }`}
          >
            {linkFeedback.text}
          </div>
        )}
      </div>

      {/* Parent Dashboard: Manage Linked Kids Remotely */}
      <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 shadow-lg space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-indigo-500/20 border border-indigo-400/45 text-indigo-700 dark:text-indigo-200">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900 dark:text-white">
              Parent Dashboard (Manage Linked Kids)
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Monitor live screen time and adjust limits or safety toggles for linked child Cubio accounts.
            </div>
          </div>
        </div>

        {/* Link a child directly from Parent's device */}
        <form onSubmit={handleLinkChild} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={childUsernameInput}
            onChange={(e) => setChildUsernameInput(e.target.value)}
            disabled={isLocalAcc || linkChildBusy}
            placeholder={
              isLocalAcc
                ? 'Sign into public Parent account first'
                : 'Child Cubio username'
            }
            className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-500 outline-none focus:border-indigo-500 disabled:opacity-50"
          />
          <input
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            value={childPinInput}
            onChange={(e) => setChildPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
            disabled={isLocalAcc || linkChildBusy}
            placeholder="4-digit PIN"
            className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/20 text-xs font-mono font-black tracking-[0.25em] text-center text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:font-semibold outline-none focus:border-indigo-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={
              isLocalAcc ||
              linkChildBusy ||
              !childUsernameInput.trim() ||
              !isValidParentalPinFormat(childPinInput)
            }
            className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-indigo-600/85 hover:bg-indigo-500 disabled:opacity-50 border border-indigo-300/50 text-white text-xs font-black transition cursor-pointer"
          >
            {linkChildBusy ? 'Linking...' : 'Link Child Account'}
          </button>
        </form>

        {linkChildFeedback && (
          <div
            className={`p-2.5 rounded-2xl backdrop-blur-xl border text-xs font-bold ${
              linkChildFeedback.type === 'ok'
                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-950 dark:text-emerald-100'
                : 'bg-rose-500/20 border-rose-400/45 text-rose-950 dark:text-rose-100'
            }`}
          >
            {linkChildFeedback.text}
          </div>
        )}

        {loadingChildren ? (
          <div className="text-xs text-slate-600 dark:text-slate-300 py-3">
            Loading linked child accounts...
          </div>
        ) : linkedChildren.length === 0 ? (
          <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.04] border border-white/55 dark:border-white/15 text-xs text-slate-600 dark:text-slate-300">
            No linked child accounts yet. Link a child above or enter your username ({myProfile.name}) inside the child device&apos;s CubioParental settings.
          </div>
        ) : (
          <div className="space-y-3">
            {linkedChildren.map((child) => (
              <LinkedChildCard key={child.childProfileId} child={child} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const LinkedChildCard: React.FC<{ child: ParentalControlConfig }> = ({ child }) => {
  const childStatus = computeParentalLiveStatus(child);
  const pct =
    childStatus.limitSecondsToday > 0
      ? Math.min(
          100,
          Math.round((childStatus.usedSecondsToday / childStatus.limitSecondsToday) * 100)
        )
      : 0;

  return (
    <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.06] border border-white/65 dark:border-white/20 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>{child.childUsername || child.childProfileId}</span>
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                childStatus.isTimeLimitReached
                  ? 'bg-rose-500/25 border-rose-400/50 text-rose-900 dark:text-rose-200'
                  : childStatus.isActive
                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                  : 'bg-white/35 border-white/60 text-slate-700 dark:text-slate-300'
              }`}
            >
              {childStatus.isTimeLimitReached
                ? 'Limit Reached'
                : childStatus.isActive
                ? 'Active'
                : 'Paused'}
            </span>
          </div>
          <div className="text-xs font-mono text-slate-700 dark:text-slate-300 mt-0.5">
            Used today: {formatDurationCompact(childStatus.usedSecondsToday)} | Limit:{' '}
            {formatMinutesLabel(child.dailyLimitMinutes)}
            {child.extraMinutesToday > 0 && child.dailyLimitMinutes > 0
              ? ` (+${child.extraMinutesToday}m)`
              : ''}
            {childStatus.limitSecondsToday > 0
              ? ` | Left: ${formatDurationCompact(childStatus.remainingSecondsToday)}`
              : ''}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              sounds.playCoin();
              void updateRemoteChildParentalConfig(child.childProfileId, {
                extraMinutesToday: (child.extraMinutesToday || 0) + 15,
              });
            }}
            className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/45 text-emerald-950 dark:text-emerald-100 text-[11px] font-black transition cursor-pointer"
          >
            +15m
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              void updateRemoteChildParentalConfig(child.childProfileId, {
                screenTimeSeconds: 0,
                extraMinutesToday: 0,
              });
            }}
            className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 text-slate-900 dark:text-white text-[11px] font-bold transition cursor-pointer"
          >
            Reset Today
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              void updateRemoteChildParentalConfig(child.childProfileId, {
                enabled: !child.enabled,
              });
            }}
            className={`px-2.5 py-1 rounded-xl backdrop-blur-xl border text-[11px] font-black transition cursor-pointer ${
              child.enabled
                ? 'bg-sky-600/80 border-sky-400/60 text-white'
                : 'bg-white/40 border-white/65 text-slate-800 dark:bg-white/10 dark:text-white'
            }`}
          >
            {child.enabled ? 'Controls On' : 'Controls Off'}
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              void updateRemoteChildParentalConfig(child.childProfileId, {
                parentProfileId: null,
                parentUsername: null,
              });
            }}
            className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-900 dark:text-rose-200 text-[11px] font-bold transition cursor-pointer"
          >
            Unlink
          </button>
        </div>
      </div>

      {childStatus.limitSecondsToday > 0 && (
        <div className="w-full h-2 rounded-full backdrop-blur-xl bg-white/35 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              pct >= 95 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-indigo-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {[0, 30, 60, 90, 120].map((mins) => (
          <button
            key={mins}
            type="button"
            onClick={() => {
              sounds.playClick();
              void updateRemoteChildParentalConfig(child.childProfileId, {
                dailyLimitMinutes: mins,
              });
            }}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              child.dailyLimitMinutes === mins
                ? 'bg-indigo-600/85 border-indigo-400 text-white'
                : 'backdrop-blur-xl bg-white/35 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border-white/60 dark:border-white/20 text-slate-800 dark:text-white'
            }`}
          >
            {mins === 0 ? 'No Limit' : formatMinutesLabel(mins)}
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            const nextSafe = !child.kidSafeMapsOnly;
            void updateRemoteChildParentalConfig(child.childProfileId, {
              kidSafeMapsOnly: nextSafe,
              allowAddonsAndPlugins: nextSafe ? false : child.allowAddonsAndPlugins,
            });
          }}
          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
            child.kidSafeMapsOnly
              ? 'bg-emerald-500/80 border-emerald-300/60 text-white'
              : 'backdrop-blur-xl bg-white/35 dark:bg-white/10 border-white/60 dark:border-white/20 text-slate-800 dark:text-white'
          }`}
        >
          Kid-Safe Maps: {child.kidSafeMapsOnly ? 'On' : 'Off'}
        </button>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            void updateRemoteChildParentalConfig(child.childProfileId, {
              allowParties: !child.allowParties,
            });
          }}
          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
            child.allowParties
              ? 'bg-sky-500/80 border-sky-300/60 text-white'
              : 'bg-rose-500/75 border-rose-300/60 text-white'
          }`}
        >
          Parties: {child.allowParties ? 'On' : 'Off'}
        </button>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            void updateRemoteChildParentalConfig(child.childProfileId, {
              allowChat: !child.allowChat,
            });
          }}
          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
            child.allowChat
              ? 'bg-sky-500/80 border-sky-300/60 text-white'
              : 'bg-rose-500/75 border-rose-300/60 text-white'
          }`}
        >
          Chat: {child.allowChat ? 'On' : 'Off'}
        </button>
      </div>
    </div>
  );
};
