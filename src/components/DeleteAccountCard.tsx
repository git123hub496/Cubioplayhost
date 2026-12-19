import React, { useState } from 'react';
import { AlertTriangle, Trash2, Loader2 } from 'lucide-react';
import { deleteMyAccount, getStoredAuthSession } from '../services/authService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';

interface DeleteAccountCardProps {
  onDeleted?: () => void;
}

export const DeleteAccountCard: React.FC<DeleteAccountCardProps> = ({ onDeleted }) => {
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const currentName = (session?.username || profile.name || 'Player').trim() || 'Player';

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!session?.authenticated) {
    return null;
  }

  const canConfirm = confirmText.trim().toUpperCase() === 'DELETE' && !deleting;

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    sounds.playErase();
    setErrorMsg(null);
    setDeleting(true);
    setProgressPct(5);
    setProgressLabel('Preparing account deletion...');

    const res = await deleteMyAccount((pct, label) => {
      setProgressPct(pct);
      setProgressLabel(label);
    });

    if (!res.success) {
      setDeleting(false);
      setErrorMsg(res.error || 'Could not delete account. Please try again.');
      return;
    }

    onDeleted?.();
  };

  return (
    <div className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-rose-500/[0.10] dark:bg-rose-500/[0.12] border border-rose-300/45 dark:border-rose-400/35 shadow-xl space-y-3">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-300/45 flex items-center justify-center text-rose-700 dark:text-rose-200 shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-black uppercase tracking-wider text-rose-800 dark:text-rose-200">
            Delete Account
          </div>
          <div className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
            Signed in as {currentName}
          </div>
        </div>
      </div>

      <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed space-y-1">
        <p>
          Deleting your account renames it to <span className="font-black">{'{Deleted Account}'}</span>, removes login access, and deletes all World Records, pets, coins, cosmetics, and Market listings.
        </p>
        <p>
          Your created maps, add-ons, plugins, worlds, and sound tracks remain published under <span className="font-black">{'{Deleted Account}'}</span>, and your chats will display <span className="font-semibold">"{currentName}" is now "{'{Deleted Account}'}"</span>.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/50 text-rose-900 dark:text-rose-100 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {deleting && (
        <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-slate-100">
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{progressLabel || 'Deleting account...'}</span>
            </span>
            <span className="font-mono tabular-nums">{Math.round(progressPct)}%</span>
          </div>
          <div className="h-2 w-full rounded-full backdrop-blur-md bg-slate-900/10 dark:bg-white/10 border border-white/50 dark:border-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-rose-500 transition-all duration-300 ease-out"
              style={{ width: `${Math.max(8, Math.min(100, progressPct))}%` }}
            />
          </div>
        </div>
      )}

      {!confirmOpen ? (
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setErrorMsg(null);
            setConfirmText('');
            setConfirmOpen(true);
          }}
          className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-rose-900 dark:text-rose-100 font-black text-xs transition cursor-pointer flex items-center justify-center gap-2"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Account</span>
        </button>
      ) : (
        <form onSubmit={handleConfirmDelete} className="space-y-2.5">
          <div>
            <label className="text-[11px] font-bold text-rose-900 dark:text-rose-100 block mb-1">
              Type DELETE to confirm
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              disabled={deleting}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/60 border border-rose-300/70 dark:border-rose-400/40 focus:border-rose-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-mono tracking-wider outline-none transition"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                sounds.playClick();
                setConfirmOpen(false);
                setConfirmText('');
                setErrorMsg(null);
              }}
              className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-800 dark:text-slate-100 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canConfirm}
              className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-rose-600/90 hover:bg-rose-500 border border-rose-300/50 text-white text-xs font-black shadow-lg transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleting ? 'Deleting...' : 'Confirm Delete Account'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
