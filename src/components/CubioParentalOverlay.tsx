import React, { useState } from 'react';
import { Clock, Lock, Moon, Shield, KeyRound, AlertCircle, X, Plus } from 'lucide-react';
import {
  ParentalLiveStatus,
  appendParentalLog,
  formatBedtimeTimeLabel,
  formatDurationCompact,
  formatMinutesLabel,
  getEndOfCurrentBedtimeWindowIso,
  getTemporaryBedtimeOverrideIso,
  isValidParentalPinFormat,
  updateCurrentDeviceParentalConfig,
  verifyParentalPin,
} from '../services/parentalService';
import { sounds } from '../services/sound';

interface CubioParentalOverlayProps {
  status: ParentalLiveStatus;
  notice: string | null;
  onDismissNotice: () => void;
  hideLiveBadge?: boolean;
}

export const CubioParentalOverlay: React.FC<CubioParentalOverlayProps> = ({
  status,
  notice,
  onDismissNotice,
  hideLiveBadge = false,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pinVerifiedUnlock, setPinVerifiedUnlock] = useState(false);

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!isValidParentalPinFormat(pinInput)) {
      setPinError('Enter the 4-digit Parent PIN.');
      return;
    }
    setBusy(true);
    sounds.playClick();
    const ok = await verifyParentalPin(pinInput, status.config);
    setBusy(false);
    if (!ok) {
      setPinError('Incorrect 4-digit Parent PIN.');
      setPinInput('');
      return;
    }
    setPinInput('');
    setPinVerifiedUnlock(true);
    appendParentalLog(
      'pin_unlock',
      status.isBedtimeLocked && !status.isTimeLimitReached
        ? 'Parent PIN verified to manage Bedtime override'
        : 'Parent PIN verified on time-limit screen'
    );
  };

  const handleGrantMinutes = async (mins: number) => {
    sounds.playCoin();
    await updateCurrentDeviceParentalConfig((prev) => ({
      ...prev,
      extraMinutesToday: (prev.extraMinutesToday || 0) + mins,
    }));
    appendParentalLog('pin_unlock', `Granted +${mins} bonus minutes today`);
    setPinVerifiedUnlock(false);
  };

  const handleTurnOffLimitToday = async () => {
    sounds.playClick();
    await updateCurrentDeviceParentalConfig({
      dailyLimitMinutes: 0,
      extraMinutesToday: 0,
    });
    appendParentalLog('settings_change', 'Removed daily screen-time limit');
    setPinVerifiedUnlock(false);
  };

  const handleGrantBedtimeMinutes = async (mins: number) => {
    sounds.playCoin();
    const untilIso = getTemporaryBedtimeOverrideIso(mins);
    await updateCurrentDeviceParentalConfig({
      bedtimeOverrideUntil: untilIso,
    });
    appendParentalLog('pin_unlock', `Overrode bedtime for +${mins} minutes`);
    setPinVerifiedUnlock(false);
  };

  const handleAllowRestOfTonight = async () => {
    sounds.playCoin();
    const untilIso = getEndOfCurrentBedtimeWindowIso(
      status.config.bedtimeStart,
      status.config.bedtimeEnd
    );
    await updateCurrentDeviceParentalConfig({
      bedtimeOverrideUntil: untilIso,
    });
    appendParentalLog('pin_unlock', 'Allowed play for rest of current bedtime window');
    setPinVerifiedUnlock(false);
  };

  const handleTurnOffBedtime = async () => {
    sounds.playClick();
    await updateCurrentDeviceParentalConfig({
      bedtimeEnabled: false,
      bedtimeOverrideUntil: null,
    });
    appendParentalLog('settings_change', 'Disabled bedtime schedule');
    setPinVerifiedUnlock(false);
  };

  const showLowWarning =
    status.limitSecondsToday > 0 && status.remainingSecondsToday <= 180 && !status.isLocked;
  const showingBedtimeLock = status.isBedtimeLocked && !status.isTimeLimitReached;

  return (
    <>
      {/* Live Screen-Time Indicator (blurred transparent glass) */}
      {status.isActive && !hideLiveBadge && !status.isLocked && (
        <div className="fixed bottom-3 left-3 z-[85] pointer-events-none select-none">
          <div
            className={`px-3.5 py-2 rounded-2xl backdrop-blur-2xl border shadow-lg flex items-center gap-2 text-xs font-black tabular-nums ${
              showLowWarning
                ? 'bg-amber-500/30 border-amber-300/60 text-amber-950 dark:text-amber-100'
                : 'bg-white/30 dark:bg-slate-900/50 border-white/55 dark:border-white/20 text-slate-900 dark:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0 opacity-85" />
            <span>
              {status.limitSecondsToday > 0
                ? `${formatDurationCompact(status.remainingSecondsToday)} left`
                : `${formatDurationCompact(status.usedSecondsToday)} today`}
            </span>
          </div>
        </div>
      )}

      {/* Parental Restriction Notice Toast */}
      {notice && !status.isLocked && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[115] max-w-md w-[calc(100vw-2rem)]"
        >
          <div className="rounded-2xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/65 border border-white/65 dark:border-white/25 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-slate-900 dark:text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
              <span className="text-xs font-bold leading-snug">{notice}</span>
            </div>
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Dismiss notice"
              className="p-1.5 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 transition cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Screen-Time or Bedtime Lock Overlay (blurred transparent glass) */}
      {status.isLocked && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 backdrop-blur-3xl bg-slate-950/60">
          <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/20 dark:bg-slate-900/55 border border-white/40 dark:border-white/25 shadow-2xl p-6 space-y-5 text-white text-center">
            <div
              className={`w-14 h-14 mx-auto rounded-2xl backdrop-blur-xl border flex items-center justify-center ${
                showingBedtimeLock
                  ? 'bg-indigo-500/30 border-indigo-300/50 text-indigo-100'
                  : 'bg-rose-500/30 border-rose-300/50 text-rose-100'
              }`}
            >
              {showingBedtimeLock ? <Moon className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-black tracking-tight">
                {showingBedtimeLock ? 'Bedtime Schedule Active' : 'Screen Time Limit Reached'}
              </h2>
              {showingBedtimeLock ? (
                <p className="text-xs text-white/80 leading-relaxed">
                  CubioParental Service quiet hours run from{' '}
                  {formatBedtimeTimeLabel(status.config.bedtimeStart)} to{' '}
                  {formatBedtimeTimeLabel(status.config.bedtimeEnd)}.
                </p>
              ) : (
                <p className="text-xs text-white/80 leading-relaxed">
                  CubioParental Service paused play after {formatDurationCompact(status.usedSecondsToday)} today (Daily limit: {formatMinutesLabel(status.config.dailyLimitMinutes)}
                  {status.config.extraMinutesToday > 0
                    ? ` + ${status.config.extraMinutesToday}m bonus`
                    : ''}
                  ).
                </p>
              )}
              {status.config.parentUsername && (
                <p className="text-[11px] text-sky-200 font-semibold">
                  Parent ({status.config.parentUsername}) can also manage limits remotely from their Cubio account.
                </p>
              )}
            </div>

            {!pinVerifiedUnlock ? (
              <form onSubmit={handleVerifyPin} className="space-y-3">
                {status.hasPin ? (
                  <>
                    <div className="flex justify-center">
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="\d{4}"
                        maxLength={4}
                        value={pinInput}
                        onChange={(e) => {
                          setPinError(null);
                          setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                        }}
                        placeholder="Enter 4-digit Parent PIN"
                        className="w-52 px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/15 border border-white/35 text-lg font-mono font-black tracking-[0.4em] text-center text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-xs placeholder:text-white/65 outline-none focus:border-sky-300"
                      />
                    </div>
                    {pinError && (
                      <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/25 border border-rose-300/45 text-rose-100 text-xs font-bold flex items-center justify-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{pinError}</span>
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={busy || !isValidParentalPinFormat(pinInput)}
                      className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 disabled:opacity-50 border border-sky-300/50 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{busy ? 'Checking...' : 'Parent Unlock'}</span>
                    </button>
                  </>
                ) : showingBedtimeLock ? (
                  <button
                    type="button"
                    onClick={() => void handleGrantBedtimeMinutes(15)}
                    className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-indigo-500/75 hover:bg-indigo-500 border border-indigo-300/50 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Override Bedtime (+15 Minutes)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleGrantMinutes(15)}
                    className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-emerald-500/75 hover:bg-emerald-500 border border-emerald-300/50 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add 15 Minutes</span>
                  </button>
                )}
              </form>
            ) : showingBedtimeLock ? (
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-indigo-200">
                  Parent verified. Choose how to override Bedtime:
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleGrantBedtimeMinutes(15)}
                    className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-indigo-500/75 hover:bg-indigo-500 border border-indigo-300/50 text-white text-xs font-black transition cursor-pointer"
                  >
                    +15 Minutes
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAllowRestOfTonight()}
                    className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-sky-500/75 hover:bg-sky-500 border border-sky-300/50 text-white text-xs font-black transition cursor-pointer"
                  >
                    Allow Tonight
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleTurnOffBedtime()}
                  className="w-full py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-bold transition cursor-pointer"
                >
                  Turn Off Bedtime Schedule
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-emerald-200">
                  Parent verified. Choose how much time to add today:
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleGrantMinutes(15)}
                    className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-emerald-500/75 hover:bg-emerald-500 border border-emerald-300/50 text-white text-xs font-black transition cursor-pointer"
                  >
                    +15 Minutes
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGrantMinutes(30)}
                    className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-sky-500/75 hover:bg-sky-500 border border-sky-300/50 text-white text-xs font-black transition cursor-pointer"
                  >
                    +30 Minutes
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleTurnOffLimitToday()}
                  className="w-full py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-bold transition cursor-pointer"
                >
                  Remove Daily Limit
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
