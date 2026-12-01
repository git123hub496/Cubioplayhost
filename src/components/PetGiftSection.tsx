import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Gift,
  Coins,
  Send,
  Search,
  Check,
  Sparkles,
  RefreshCw,
  Loader2,
  Inbox,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AvatarConfig, PetDefinition, PetGiftRecord, PlayerPetWallet } from '../types';
import { PET_CATALOG, getPetById } from '../services/petCatalog';
import {
  claimGift,
  fetchPendingGifts,
  sendCubioGrantGift,
  sendPlayerGift,
} from '../services/petService';
import { lookupUserAvatarByUsername, LookedUpShareUser } from '../services/profileService';
import { isBtUser, isCurrentUserCubio } from '../services/cubioService';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag, OfficialTag } from './OfficialTag';
import { PetVisual } from './PetVisual';
import { sounds } from '../services/sound';

interface PetGiftSectionProps {
  avatar: AvatarConfig;
  wallet: PlayerPetWallet;
  onWalletChange: (wallet: PlayerPetWallet) => void;
  focusMode?: 'all' | 'cubio-grant';
}

export const PetGiftSection: React.FC<PetGiftSectionProps> = ({
  avatar,
  wallet,
  onWalletChange,
  focusMode = 'all',
}) => {
  const isCubio = isCurrentUserCubio(avatar.name);

  // Incoming gift inbox state
  const [pendingGifts, setPendingGifts] = useState<PetGiftRecord[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [claimingGiftId, setClaimingGiftId] = useState<string | null>(null);
  const [inboxFeedback, setInboxFeedback] = useState<string | null>(null);

  // Player-to-player gift composer state
  const [recipientQuery, setRecipientQuery] = useState('');
  const [lookedUpUser, setLookedUpUser] = useState<LookedUpShareUser | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [giftCoins, setGiftCoins] = useState<string>('0');
  const [selectedOwnedIds, setSelectedOwnedIds] = useState<string[]>([]);
  const [giftMessage, setGiftMessage] = useState('');
  const [sendingGift, setSendingGift] = useState(false);
  const [sendResult, setSendResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Official Cubio Grant composer state
  const [grantRecipientQuery, setGrantRecipientQuery] = useState('');
  const [grantTargetUser, setGrantTargetUser] = useState<LookedUpShareUser | null>(null);
  const [grantLookupError, setGrantLookupError] = useState<string | null>(null);
  const [grantLookingUp, setGrantLookingUp] = useState(false);
  const [grantCoins, setGrantCoins] = useState<string>('100');
  const [grantPetIds, setGrantPetIds] = useState<string[]>([]);
  const [grantPetSearch, setGrantPetSearch] = useState('');
  const [grantMessage, setGrantMessage] = useState('Official gift from Cubio!');
  const [sendingGrant, setSendingGrant] = useState(false);
  const [grantResult, setGrantResult] = useState<{ ok: boolean; text: string } | null>(null);

  const loadInbox = useCallback(async () => {
    setLoadingInbox(true);
    try {
      const list = await fetchPendingGifts();
      setPendingGifts(list);
    } finally {
      setLoadingInbox(false);
    }
  }, []);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  const handleLookupRecipient = async (isGrant: boolean) => {
    const raw = (isGrant ? grantRecipientQuery : recipientQuery).trim();
    if (!raw) return;
    sounds.playClick();
    if (isGrant) {
      setGrantLookingUp(true);
      setGrantLookupError(null);
    } else {
      setLookingUp(true);
      setLookupError(null);
    }
    try {
      const found = await lookupUserAvatarByUsername(raw);
      if (isGrant) {
        if (found) setGrantTargetUser(found);
        else {
          setGrantTargetUser(null);
          setGrantLookupError(`No player found named "${raw}".`);
        }
      } else {
        if (found) setLookedUpUser(found);
        else {
          setLookedUpUser(null);
          setLookupError(`No player found named "${raw}".`);
        }
      }
    } finally {
      if (isGrant) setGrantLookingUp(false);
      else setLookingUp(false);
    }
  };

  const handleClaim = async (gift: PetGiftRecord) => {
    sounds.playCoin();
    setClaimingGiftId(gift.id);
    setInboxFeedback(null);
    try {
      const res = await claimGift(gift);
      if (res.ok) {
        onWalletChange(res.wallet);
        setPendingGifts((prev) => prev.filter((g) => g.id !== gift.id));
        const petPart =
          gift.petIds.length > 0
            ? `${gift.petIds.length} pet${gift.petIds.length === 1 ? '' : 's'}`
            : '';
        const coinPart = gift.coins > 0 ? `${gift.coins} coins` : '';
        const joined = [coinPart, petPart].filter(Boolean).join(' and ');
        setInboxFeedback(`Claimed ${joined} from ${gift.fromUsername}!`);
        sounds.playVictory();
      } else {
        setInboxFeedback(res.error || 'Unable to claim gift.');
      }
    } finally {
      setClaimingGiftId(null);
    }
  };

  const handleSendPlayerGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendResult(null);
    setSendingGift(true);
    try {
      const targetName = (lookedUpUser?.name || recipientQuery).trim();
      const coinAmount = Math.max(0, Math.floor(Number(giftCoins) || 0));
      const res = await sendPlayerGift({
        recipientUsername: targetName,
        coins: coinAmount,
        ownedInstanceIds: selectedOwnedIds,
        message: giftMessage,
      });
      if (res.ok) {
        sounds.playVictory();
        onWalletChange(res.wallet);
        setSendResult({
          ok: true,
          text: `Gift sent to ${targetName}!`,
        });
        setGiftCoins('0');
        setSelectedOwnedIds([]);
        setGiftMessage('');
      } else {
        setSendResult({ ok: false, text: res.error || 'Failed to send gift.' });
      }
    } finally {
      setSendingGift(false);
    }
  };

  const handleSendCubioGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrantResult(null);
    setSendingGrant(true);
    try {
      const targetName = (grantTargetUser?.name || grantRecipientQuery).trim();
      const coinAmount = Math.max(0, Math.floor(Number(grantCoins) || 0));
      const res = await sendCubioGrantGift({
        recipientUsername: targetName,
        coins: coinAmount,
        petIds: grantPetIds,
        message: grantMessage,
      });
      if (res.ok) {
        sounds.playVictory();
        setGrantResult({
          ok: true,
          text: `Cubio Grant delivered to ${targetName}!`,
        });
        setGrantPetIds([]);
        loadInbox();
      } else {
        setGrantResult({ ok: false, text: res.error || 'Failed to send grant.' });
      }
    } finally {
      setSendingGrant(false);
    }
  };

  const filteredGrantCatalog = useMemo(() => {
    const q = grantPetSearch.trim().toLowerCase();
    if (!q) return PET_CATALOG;
    return PET_CATALOG.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.eggId.toLowerCase().includes(q) ||
        p.rarityLabel.toLowerCase().includes(q)
    );
  }, [grantPetSearch]);

  return (
    <div className="space-y-6">
      {/* Official Cubio Grant Panel (Only when signed in as Cubio) */}
      {isCubio && (
        <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-sky-500/15 dark:bg-sky-500/10 border border-sky-300/70 dark:border-sky-400/35 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/25 border border-sky-300/60 text-sky-700 dark:text-sky-200">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Cubio Official Gift &amp; Grant
                  </h3>
                  <OfficialTag size="xs" />
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Grant any player coins and any pets from the entire catalog via gift inbox
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSendCubioGrant} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Recipient Username
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={grantRecipientQuery}
                    onChange={(e) => {
                      setGrantRecipientQuery(e.target.value);
                      setGrantTargetUser(null);
                      setGrantLookupError(null);
                    }}
                    placeholder="Enter username (e.g. Sebby, Dominic)..."
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleLookupRecipient(true)}
                    disabled={grantLookingUp || !grantRecipientQuery.trim()}
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    {grantLookingUp ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>Find</span>
                  </button>
                </div>

                {grantLookupError && (
                  <div className="text-[11px] font-bold text-rose-600 dark:text-rose-300">
                    {grantLookupError}
                  </div>
                )}

                {grantTargetUser && (
                  <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/15 border border-emerald-400/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarRenderer avatar={grantTargetUser.avatar} size={26} />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {grantTargetUser.name}
                        </div>
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                          Player verified
                        </div>
                      </div>
                    </div>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Grant Coins
                  </label>
                  <div className="relative">
                    <Coins className="w-4 h-4 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      value={grantCoins}
                      onChange={(e) => setGrantCoins(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-black font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Gift Note
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={grantMessage}
                    onChange={(e) => setGrantMessage(e.target.value)}
                    placeholder="Official gift from Cubio!"
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-400"
                  />
                </div>
              </div>
            </div>

            {/* Pet Catalog Selector for Cubio Grant */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Select Pets to Grant ({grantPetIds.length} queued)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={grantPetSearch}
                    onChange={(e) => setGrantPetSearch(e.target.value)}
                    placeholder="Filter pets..."
                    className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs text-slate-900 dark:text-white outline-none"
                  />
                  {grantPetIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setGrantPetIds([])}
                      className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/20 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {grantPetIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2.5 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.06] border border-white/80 dark:border-white/15">
                  {grantPetIds.map((pid, idx) => {
                    const p = getPetById(pid);
                    if (!p) return null;
                    return (
                      <button
                        key={`${pid}-${idx}`}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setGrantPetIds((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-sky-500/20 border border-sky-400/50 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <PetVisual petId={p.id} size={20} animate={false} />
                        <span>{p.name}</span>
                        <X className="w-3 h-3" />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-56 overflow-y-auto pr-1">
                {filteredGrantCatalog.map((pet: PetDefinition) => (
                  <button
                    key={pet.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setGrantPetIds((prev) => [...prev, pet.id]);
                    }}
                    className="p-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 flex items-center gap-2 text-left transition cursor-pointer"
                  >
                    <PetVisual petId={pet.id} size={32} animate={false} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                        {pet.name}
                      </div>
                      <div className="text-[9px] font-bold text-slate-600 dark:text-slate-300">
                        {pet.rarityLabel} · STR {pet.strength}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {grantResult && (
              <div
                className={`p-3 rounded-2xl text-xs font-bold border ${
                  grantResult.ok
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/50 text-rose-900 dark:text-rose-200'
                }`}
              >
                {grantResult.text}
              </div>
            )}

            <button
              type="submit"
              disabled={sendingGrant}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl backdrop-blur-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              {sendingGrant ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Send Official Cubio Grant</span>
            </button>
          </form>
        </section>
      )}

      {focusMode === 'all' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Incoming Gift Inbox */}
          <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-md bg-emerald-500/20 border border-emerald-400/45 text-emerald-700 dark:text-emerald-300">
                  <Inbox className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Gift Inbox ({pendingGifts.length})
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Claim coins and pets sent by friends or Cubio
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  loadInbox();
                }}
                disabled={loadingInbox}
                className="p-2 rounded-xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-700 dark:text-white cursor-pointer"
                title="Refresh Gift Inbox"
              >
                <RefreshCw className={`w-4 h-4 ${loadingInbox ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {inboxFeedback && (
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                {inboxFeedback}
              </div>
            )}

            {loadingInbox && pendingGifts.length === 0 ? (
              <div className="p-8 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 flex items-center justify-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking your gifts...</span>
              </div>
            ) : pendingGifts.length === 0 ? (
              <div className="p-8 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-center text-xs text-slate-600 dark:text-slate-300">
                No unclaimed gifts right now. Anyone can send you coins or pets using your username!
              </div>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {pendingGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className={`p-4 rounded-2xl backdrop-blur-xl border shadow-sm space-y-3 ${
                      gift.isCubioGrant
                        ? 'bg-sky-500/15 border-sky-300/70 dark:border-sky-400/45'
                        : 'bg-white/65 dark:bg-white/10 border-white/85 dark:border-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900 dark:text-white">
                            From {gift.fromUsername}
                          </span>
                          {gift.isCubioGrant && <OfficialTag size="xs" />}
                          {isBtUser(gift.fromUsername, gift.fromUserId) && <BtTag size="xs" />}
                        </div>
                        {gift.message && (
                          <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                            {gift.message}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={claimingGiftId === gift.id}
                        onClick={() => handleClaim(gift)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow transition cursor-pointer shrink-0"
                      >
                        {claimingGiftId === gift.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Gift className="w-3.5 h-3.5" />
                        )}
                        <span>Claim</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {gift.coins > 0 && (
                        <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-amber-500/20 border border-amber-400/45 text-xs font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                          <Coins className="w-3.5 h-3.5 text-amber-500" />
                          <span>+{gift.coins} Coins</span>
                        </span>
                      )}
                      {gift.petIds.map((pid, i) => {
                        const p = getPetById(pid);
                        if (!p) return null;
                        return (
                          <span
                            key={`${gift.id}-${pid}-${i}`}
                            className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5"
                          >
                            <PetVisual petId={p.id} size={22} animate={false} />
                            <span>{p.name}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Send Coins or Pets to Any Player */}
          <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-2xl backdrop-blur-md bg-indigo-500/20 border border-indigo-400/45 text-indigo-700 dark:text-indigo-300">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Gift Coins or Pets
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Send coins or pets from your storage to any username
                </p>
              </div>
            </div>

            <form onSubmit={handleSendPlayerGift} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Recipient Username
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={recipientQuery}
                    onChange={(e) => {
                      setRecipientQuery(e.target.value);
                      setLookedUpUser(null);
                      setLookupError(null);
                    }}
                    placeholder="Type player username..."
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleLookupRecipient(false)}
                    disabled={lookingUp || !recipientQuery.trim()}
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    {lookingUp ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>Lookup</span>
                  </button>
                </div>

                {lookupError && (
                  <div className="text-[11px] font-bold text-rose-600 dark:text-rose-300">
                    {lookupError}
                  </div>
                )}

                {lookedUpUser && (
                  <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/15 border border-emerald-400/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarRenderer avatar={lookedUpUser.avatar} size={26} />
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {lookedUpUser.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                      Found
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Coins to Send (Max {wallet.coins})
                  </label>
                  <div className="relative">
                    <Coins className="w-4 h-4 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={0}
                      max={wallet.coins}
                      value={giftCoins}
                      onChange={(e) => setGiftCoins(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-black font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Message (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    placeholder="Enjoy the gift!"
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Pets from Your Storage ({selectedOwnedIds.length} selected)
                </label>
                {wallet.ownedPets.length === 0 ? (
                  <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-xs text-slate-600 dark:text-slate-300 text-center">
                    You do not have any pets in storage to gift yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {wallet.ownedPets.map((inst) => {
                      const def = getPetById(inst.petId);
                      if (!def) return null;
                      const selected = selectedOwnedIds.includes(inst.instanceId);
                      return (
                        <button
                          key={inst.instanceId}
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setSelectedOwnedIds((prev) =>
                              selected
                                ? prev.filter((id) => id !== inst.instanceId)
                                : [...prev, inst.instanceId]
                            );
                          }}
                          className={`p-2 rounded-2xl backdrop-blur-xl border flex items-center gap-2 text-left transition cursor-pointer ${
                            selected
                              ? 'bg-indigo-500/25 border-indigo-400 ring-2 ring-indigo-400/50'
                              : 'bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/20'
                          }`}
                        >
                          <PetVisual petId={def.id} size={30} animate={false} />
                          <div className="min-w-0">
                            <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                              {def.name}
                            </div>
                            <div className="text-[9px] font-bold text-slate-600 dark:text-slate-300">
                              {def.rarityLabel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {sendResult && (
                <div
                  className={`p-3 rounded-2xl text-xs font-bold border ${
                    sendResult.ok
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  {sendResult.text}
                </div>
              )}

              <button
                type="submit"
                disabled={sendingGift}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                {sendingGift ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Send Gift</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
