import React, { useEffect, useState } from 'react';
import { GameMap } from '../types';
import {
  fetchUserMaps,
  getCurrentUsername,
  getMyCreatorId,
  transferMapsToUser,
} from '../services/mapStorage';
import { checkUsernameExists } from '../services/authService';
import { MapThumbnail } from './MapThumbnail';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { sounds } from '../services/sound';
import {
  Send,
  UserCheck,
  AlertCircle,
  Check,
  Search,
  Layers,
  CheckSquare,
  Square,
} from 'lucide-react';

interface TransferMapsModalProps {
  onClose: () => void;
}

export const TransferMapsModal: React.FC<TransferMapsModalProps> = ({ onClose }) => {
  const [myMaps, setMyMaps] = useState<GameMap[]>([]);
  const [loadingMaps, setLoadingMaps] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [targetUsername, setTargetUsername] = useState('');
  const [checkingUser, setCheckingUser] = useState(false);
  const [recipientFound, setRecipientFound] = useState<boolean | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadMaps = async () => {
    setLoadingMaps(true);
    try {
      const username = getCurrentUsername();
      const creatorId = getMyCreatorId();
      const maps = await fetchUserMaps(username, creatorId);
      setMyMaps(maps);
    } catch {
      setMyMaps([]);
    } finally {
      setLoadingMaps(false);
    }
  };

  useEffect(() => {
    loadMaps();
  }, []);

  useEffect(() => {
    const clean = targetUsername.trim();
    if (clean.length < 2) {
      setRecipientFound(null);
      return;
    }
    let active = true;
    const t = window.setTimeout(async () => {
      setCheckingUser(true);
      try {
        const exists = await checkUsernameExists(clean);
        if (active) setRecipientFound(exists);
      } finally {
        if (active) setCheckingUser(false);
      }
    }, 320);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [targetUsername]);

  const filteredMaps = myMaps.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.title || '').toLowerCase().includes(q) ||
      (m.theme || '').toLowerCase().includes(q) ||
      (m.difficulty || '').toLowerCase().includes(q)
    );
  });

  const toggleMap = (id: string) => {
    sounds.playClick();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    sounds.playClick();
    const allSelected =
      filteredMaps.length > 0 && filteredMaps.every((m) => selectedIds.has(m.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        filteredMaps.forEach((m) => next.delete(m.id));
      } else {
        filteredMaps.forEach((m) => next.add(m.id));
      }
      return next;
    });
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (selectedIds.size === 0) {
      setErrorMsg('Select at least one map to transfer.');
      return;
    }
    if (targetUsername.trim().length < 2) {
      setErrorMsg('Enter the username of the player receiving your maps.');
      return;
    }

    setIsTransferring(true);
    setProgressPercent(8);
    setProgressLabel('Starting map transfer...');
    sounds.playClick();

    const res = await transferMapsToUser(
      Array.from(selectedIds),
      targetUsername,
      (pct, label) => {
        setProgressPercent(pct);
        setProgressLabel(label);
      }
    );

    setIsTransferring(false);
    if (!res.success) {
      setProgressPercent(0);
      setErrorMsg(res.error || 'Could not transfer selected maps.');
    } else {
      setSuccessMsg(
        `Transferred ${res.transferredCount} map(s) to ${res.recipientUsername || targetUsername.trim()}.`
      );
      setSelectedIds(new Set());
      setTargetUsername('');
      await loadMaps();
    }
  };

  return (
    <FullScreenGlassShell
      title="Transfer Maps"
      subtitle="Select maps you created and transfer ownership directly to another player account."
      icon={<Send className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
      onBack={onClose}
      backLabel="Back to Settings"
      zIndexClass="z-60"
      maxWidthClass="max-w-3xl"
    >
      <form
        onSubmit={handleTransfer}
        className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-2xl space-y-5"
      >
        {errorMsg && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-rose-500/15 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {isTransferring && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/80 dark:border-white/20 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{progressLabel || 'Transferring...'}</span>
              <span className="font-mono tabular-nums">{Math.round(progressPercent)}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.max(5, Math.min(100, progressPercent))}%` }}
              />
            </div>
          </div>
        )}

        {/* Recipient Username Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black text-slate-800 dark:text-slate-100">
              Recipient Username
            </label>
            {targetUsername.trim().length >= 2 && (
              <span
                className={`text-[11px] font-bold flex items-center gap-1 ${
                  checkingUser
                    ? 'text-slate-500 dark:text-slate-300'
                    : recipientFound
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-amber-600 dark:text-amber-300'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                {checkingUser
                  ? 'Checking...'
                  : recipientFound
                  ? 'Account found'
                  : 'Username not matched yet'}
              </span>
            )}
          </div>
          <input
            type="text"
            value={targetUsername}
            onChange={(e) => setTargetUsername(e.target.value)}
            placeholder="Type the player username who will receive these maps"
            required
            className="w-full px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-sky-400 text-xs font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none"
          />
        </div>

        {/* Select Maps Header */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-600 dark:text-sky-300" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Your Maps ({myMaps.length}) · {selectedIds.size} Selected
              </span>
            </div>
            {filteredMaps.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="px-3 py-1 rounded-xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/15 text-[11px] font-bold cursor-pointer"
              >
                {filteredMaps.every((m) => selectedIds.has(m.id)) ? 'Clear Visible' : 'Select All Visible'}
              </button>
            )}
          </div>

          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your maps..."
              className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/50 border border-white/85 dark:border-white/15 text-xs outline-none"
            />
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
            {loadingMaps ? (
              <div className="py-10 text-center text-xs opacity-75">Loading your maps...</div>
            ) : filteredMaps.length === 0 ? (
              <div className="py-10 text-center text-xs opacity-75">
                {myMaps.length === 0
                  ? 'You do not have any saved maps to transfer.'
                  : 'No maps match your search.'}
              </div>
            ) : (
              filteredMaps.map((m) => {
                const isSelected = selectedIds.has(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMap(m.id)}
                    className={`w-full p-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                      isSelected
                        ? 'backdrop-blur-xl bg-sky-500/20 border-sky-400 shadow-sm'
                        : 'backdrop-blur-xl bg-white/65 hover:bg-white/85 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border-white/80 dark:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MapThumbnail
                        map={m}
                        compact
                        className="w-20 h-12 rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate text-slate-900 dark:text-white">
                          {m.title || 'Untitled Map'}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          {m.theme || 'Grassland'} · {m.difficulty || 'Normal'}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-sky-600 dark:text-sky-300">
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5 opacity-55" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isTransferring || selectedIds.size === 0 || !targetUsername.trim()}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-black shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>
            {isTransferring
              ? 'Transferring Maps...'
              : `Transfer ${selectedIds.size} Selected Map${selectedIds.size === 1 ? '' : 's'}`}
          </span>
        </button>
      </form>
    </FullScreenGlassShell>
  );
};
