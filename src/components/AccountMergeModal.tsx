import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Coins,
  Eye,
  EyeOff,
  GitMerge,
  Globe,
  Heart,
  Key,
  Layers,
  Package,
  PawPrint,
  ShieldCheck,
  User,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { mergeUserAccounts, MergeSummary } from '../services/accountMergeService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';

interface AccountMergeModalProps {
  onClose: () => void;
  onMerged?: () => void;
}

export const AccountMergeModal: React.FC<AccountMergeModalProps> = ({
  onClose,
  onMerged,
}) => {
  const activeProfile = getMyProfile();
  const initialPrimaryUser =
    activeProfile.name &&
    activeProfile.name !== 'Player' &&
    activeProfile.name !== 'White Square'
      ? activeProfile.name
      : '';

  const [primaryUsername, setPrimaryUsername] = useState(initialPrimaryUser);
  const [primaryPassword, setPrimaryPassword] = useState('');
  const [secondaryUsername, setSecondaryUsername] = useState('');
  const [secondaryPassword, setSecondaryPassword] = useState('');

  const [showPrimaryPassword, setShowPrimaryPassword] = useState(false);
  const [showSecondaryPassword, setShowSecondaryPassword] = useState(false);

  const [isMerging, setIsMerging] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStep, setProgressStep] = useState('');
  const [progressDetail, setProgressDetail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [summary, setSummary] = useState<MergeSummary | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSummary(null);

    if (!primaryUsername.trim() || !primaryPassword) {
      setErrorMessage('Enter your main account username and password.');
      return;
    }
    if (!secondaryUsername.trim() || !secondaryPassword) {
      setErrorMessage('Enter the other account username and password.');
      return;
    }

    sounds.playClick();
    setIsMerging(true);
    setProgressPercent(4);
    setProgressStep('Starting account merge...');
    setProgressDetail('Checking both account credentials');

    const res = await mergeUserAccounts({
      primaryUsername,
      primaryPassword,
      secondaryUsername,
      secondaryPassword,
      onProgress: (u) => {
        setProgressPercent(u.percent);
        setProgressStep(u.step);
        setProgressDetail(u.detail || '');
      },
    });

    setIsMerging(false);

    if (!res.success || !res.summary) {
      setErrorMessage(res.error || 'Account merge failed.');
      return;
    }

    sounds.playCoin();
    setSummary(res.summary);
    setPrimaryPassword('');
    setSecondaryPassword('');
    onMerged?.();
  };

  return (
    <FullScreenGlassShell
      title="Merge Accounts"
      subtitle="Move all worlds, maps, add-ons, plugins, tracks, pets, coins, and hearts from another account into yours."
      icon={<GitMerge className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />}
      onBack={onClose}
      backLabel="Back to Settings"
      zIndexClass="z-[75]"
      maxWidthClass="max-w-2xl"
    >
      <div className="p-6 sm:p-7 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/20 shadow-2xl space-y-5">
        <div className="p-4 rounded-2xl backdrop-blur-xl bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-400/35 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-black text-slate-900 dark:text-white">
              Both Passwords Required
            </p>
            <p className="leading-relaxed opacity-90">
              Both accounts must be verified with their exact passwords. Every map, world, add-on,
              plugin, sound track, survival server, pet, coin, shop item, and heart from the other
              account will move into your main account.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-rose-500/15 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {(isMerging || (progressPercent > 0 && summary)) && (
          <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/20 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-2 text-xs font-black text-slate-900 dark:text-white">
              <span>{progressStep || 'Merging accounts...'}</span>
              <span className="font-mono tabular-nums">{Math.round(progressPercent)}%</span>
            </div>
            <div className="h-3 w-full rounded-full backdrop-blur-md bg-slate-900/10 dark:bg-white/10 border border-white/60 dark:border-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 transition-all duration-300 ease-out"
                style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
              />
            </div>
            {progressDetail && (
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {progressDetail}
              </p>
            )}
          </div>
        )}

        {summary ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl backdrop-blur-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-900 dark:text-emerald-100 text-xs space-y-1">
              <div className="flex items-center gap-2 font-black text-sm">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                <span>
                  Merged {summary.secondaryUsername} into {summary.primaryUsername}
                </span>
              </div>
              <p className="opacity-85">
                All creations, coins, pets, and hearts have been moved to {summary.primaryUsername}.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.08] border border-white/75 dark:border-white/15">
                <div className="flex items-center gap-1.5 opacity-75 font-bold">
                  <Coins className="w-3.5 h-3.5 text-amber-500" />
                  <span>Coins Moved</span>
                </div>
                <div className="text-lg font-black mt-0.5 tabular-nums">
                  {summary.coinsTransferred.toLocaleString()}
                </div>
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.08] border border-white/75 dark:border-white/15">
                <div className="flex items-center gap-1.5 opacity-75 font-bold">
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>Hearts Moved</span>
                </div>
                <div className="text-lg font-black mt-0.5 tabular-nums">
                  {summary.heartsTransferred.toLocaleString()}
                </div>
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.08] border border-white/75 dark:border-white/15">
                <div className="flex items-center gap-1.5 opacity-75 font-bold">
                  <PawPrint className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Pets Moved</span>
                </div>
                <div className="text-lg font-black mt-0.5 tabular-nums">
                  {summary.petsTransferred}
                </div>
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.08] border border-white/75 dark:border-white/15">
                <div className="flex items-center gap-1.5 opacity-75 font-bold">
                  <Layers className="w-3.5 h-3.5 text-sky-500" />
                  <span>Maps Moved</span>
                </div>
                <div className="text-lg font-black mt-0.5 tabular-nums">
                  {summary.mapsTransferred}
                </div>
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.08] border border-white/75 dark:border-white/15">
                <div className="flex items-center gap-1.5 opacity-75 font-bold">
                  <Globe className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Worlds Moved</span>
                </div>
                <div className="text-lg font-black mt-0.5 tabular-nums">
                  {summary.worldsTransferred}
                </div>
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.08] border border-white/75 dark:border-white/15">
                <div className="flex items-center gap-1.5 opacity-75 font-bold">
                  <Package className="w-3.5 h-3.5 text-violet-500" />
                  <span>Add-ons &amp; More</span>
                </div>
                <div className="text-lg font-black mt-0.5 tabular-nums">
                  {summary.addonsTransferred +
                    summary.pluginsTransferred +
                    summary.soundTracksTransferred +
                    summary.survivalServersTransferred}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="w-full py-3 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Primary Account */}
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 space-y-3">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Your Account (Keep)
                  </span>
                  <p className="text-[11px] opacity-75">Everything merges into this account</p>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Your Username</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={primaryUsername}
                      onChange={(e) => setPrimaryUsername(e.target.value)}
                      placeholder="Your main username"
                      disabled={isMerging}
                      required
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/60 border border-white/85 dark:border-white/20 text-xs outline-none focus:border-indigo-500 transition"
                    />
                    <User className="w-4 h-4 opacity-50 absolute left-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Your Password</label>
                  <div className="relative">
                    <input
                      type={showPrimaryPassword ? 'text' : 'password'}
                      value={primaryPassword}
                      onChange={(e) => setPrimaryPassword(e.target.value)}
                      placeholder="Your account password"
                      disabled={isMerging}
                      required
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/60 border border-white/85 dark:border-white/20 text-xs outline-none focus:border-indigo-500 transition"
                    />
                    <Key className="w-4 h-4 opacity-50 absolute left-3 top-2.5" />
                    <button
                      type="button"
                      onClick={() => setShowPrimaryPassword(!showPrimaryPassword)}
                      className="absolute right-2.5 top-2.5 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      {showPrimaryPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Other Account */}
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 space-y-3">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    Other Account (Transfer From)
                  </span>
                  <p className="text-[11px] opacity-75">Worlds, maps, pets, coins &amp; hearts move out</p>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Other Username</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={secondaryUsername}
                      onChange={(e) => setSecondaryUsername(e.target.value)}
                      placeholder="Other account username"
                      disabled={isMerging}
                      required
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/60 border border-white/85 dark:border-white/20 text-xs outline-none focus:border-sky-500 transition"
                    />
                    <User className="w-4 h-4 opacity-50 absolute left-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Other Password</label>
                  <div className="relative">
                    <input
                      type={showSecondaryPassword ? 'text' : 'password'}
                      value={secondaryPassword}
                      onChange={(e) => setSecondaryPassword(e.target.value)}
                      placeholder="Other account password"
                      disabled={isMerging}
                      required
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/60 border border-white/85 dark:border-white/20 text-xs outline-none focus:border-sky-500 transition"
                    />
                    <Key className="w-4 h-4 opacity-50 absolute left-3 top-2.5" />
                    <button
                      type="button"
                      onClick={() => setShowSecondaryPassword(!showSecondaryPassword)}
                      className="absolute right-2.5 top-2.5 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      {showSecondaryPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isMerging}
              className="w-full py-3.5 rounded-2xl backdrop-blur-xl bg-gradient-to-r from-indigo-600/90 to-sky-600/90 hover:from-indigo-500 hover:to-sky-500 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-55 flex items-center justify-center gap-2"
            >
              <GitMerge className="w-4 h-4" />
              <span>{isMerging ? 'Merging Accounts...' : 'Merge Accounts Now'}</span>
            </button>
          </form>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
