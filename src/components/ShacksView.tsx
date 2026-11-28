import React, { useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Eye,
  Heart,
  Package,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  Sword,
  Terminal,
  X,
} from 'lucide-react';
import { AvatarConfig, PetDefinition, PetEggId, PlayerPetWallet } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { PetVisual } from './PetVisual';
import {
  EGG_CATALOG,
  PET_CATALOG,
  getEggById,
  getPetById,
  getPetsForEgg,
} from '../services/petCatalog';
import {
  addCoinsImmediate,
  buyAndHatchEgg,
  claimFreePetsFromShacks,
  getPetWallet,
  isShacksAuthorized,
  resolveActiveAccountUsername,
  subscribePetWallet,
  syncPetWalletFromCloud,
  toggleEquipPet,
} from '../services/petService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';

interface ShacksViewProps {
  avatar: AvatarConfig;
  onBack: () => void;
  onRedirectHome: () => void;
}

const RARITY_BADGE_STYLES: Record<PetDefinition['rarityLabel'], string> = {
  Common: 'bg-slate-500/20 border-slate-400/50 text-slate-800 dark:text-slate-200',
  Uncommon: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-800 dark:text-emerald-200',
  Rare: 'bg-sky-500/20 border-sky-400/50 text-sky-800 dark:text-sky-200',
  Epic: 'bg-violet-500/20 border-violet-400/50 text-violet-800 dark:text-violet-200',
  Legendary: 'bg-amber-500/25 border-amber-400/60 text-amber-900 dark:text-amber-200',
  Mythic: 'bg-emerald-500/25 border-emerald-400/80 text-emerald-950 dark:text-emerald-200',
};

export const ShacksView: React.FC<ShacksViewProps> = ({
  avatar,
  onBack,
  onRedirectHome,
}) => {
  const authorized = isShacksAuthorized(avatar.name);
  const [wallet, setWallet] = useState<PlayerPetWallet>(() => getPetWallet());
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [hatchedReveal, setHatchedReveal] = useState<PetDefinition | null>(null);
  const [petFilter, setPetFilter] = useState<'all' | PetEggId>('shack');
  const [petSearch, setPetSearch] = useState('');
  const [showAllStorage, setShowAllStorage] = useState(false);

  useEffect(() => {
    if (!authorized) {
      onRedirectHome();
    }
  }, [authorized, onRedirectHome]);

  useEffect(() => {
    if (!authorized) return;
    setWallet(getPetWallet());
    syncPetWalletFromCloud().then(setWallet).catch(() => {});
    return subscribePetWallet((next) => {
      setWallet(next);
    });
  }, [authorized, avatar.name]);

  const shackEgg = useMemo(() => getEggById('shack'), []);
  const matrixPets = useMemo(() => getPetsForEgg('shack'), []);
  const profile = useMemo(() => getMyProfile(), [avatar.name, wallet]);
  const activeUsername = useMemo(
    () => resolveActiveAccountUsername(avatar.name),
    [avatar.name, wallet]
  );

  const filteredCatalog = useMemo(() => {
    const q = petSearch.trim().toLowerCase();
    return PET_CATALOG.filter((pet) => {
      if (petFilter !== 'all' && pet.eggId !== petFilter) return false;
      if (!q) return true;
      return (
        pet.name.toLowerCase().includes(q) ||
        pet.rarityLabel.toLowerCase().includes(q) ||
        pet.eggId.toLowerCase().includes(q)
      );
    });
  }, [petFilter, petSearch]);

  const rarityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const inst of wallet.ownedPets) {
      const def = getPetById(inst.petId);
      if (!def) continue;
      counts[def.rarityLabel] = (counts[def.rarityLabel] || 0) + 1;
    }
    return counts;
  }, [wallet.ownedPets]);

  const matrixOwnedCount = useMemo(
    () =>
      wallet.ownedPets.filter((inst) => getPetById(inst.petId)?.eggId === 'shack')
        .length,
    [wallet.ownedPets]
  );

  if (!authorized) {
    return null;
  }

  const handleAdd100Coins = async () => {
    sounds.playCoin();
    setNotice(null);
    const res = addCoinsImmediate(100);
    setWallet(res.wallet);
    setNotice({
      ok: true,
      text: `+100 Coins added! Balance is now ${res.wallet.coins.toLocaleString()} Coins.`,
    });
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setNotice({
          ok: false,
          text: syncRes.error || 'Added 100 coins locally, but cloud sync failed.',
        });
      }
    }
  };

  const handleHatchShackEgg = async () => {
    if (!shackEgg) return;
    setNotice(null);
    const res = buyAndHatchEgg('shack');
    if (!res.ok || !res.hatchedPet) {
      sounds.playSpikeDeath();
      setNotice({ ok: false, text: res.error || 'Could not hatch Shack Egg.' });
      return;
    }
    sounds.playVictory();
    setWallet(res.wallet);
    setHatchedReveal(res.hatchedPet);
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setNotice({
          ok: false,
          text: syncRes.error || 'Hatched locally, but cloud sync failed.',
        });
      }
    }
  };

  const handleClaimFreePets = async (petIds: string[], label: string) => {
    sounds.playVictory();
    setNotice(null);
    const res = claimFreePetsFromShacks(petIds);
    if (!res.ok) {
      setNotice({ ok: false, text: res.error || 'Could not claim free pet.' });
      return;
    }
    setWallet(res.wallet);
    setNotice({
      ok: true,
      text: `${label} added to your storage!`,
    });
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setNotice({
          ok: false,
          text: syncRes.error || 'Saved locally, but cloud sync failed.',
        });
      }
    }
  };

  const handleClaimRandomMatrix = () => {
    if (matrixPets.length === 0) return;
    const pick = matrixPets[Math.floor(Math.random() * matrixPets.length)];
    handleClaimFreePets([pick.id], `Free ${pick.name}`);
  };

  const handleClaimThreeRandomAny = () => {
    const pool = [...PET_CATALOG];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, 3);
    handleClaimFreePets(
      chosen.map((p) => p.id),
      chosen.map((p) => p.name).join(', ')
    );
  };

  const handleToggleEquip = async (instanceId: string) => {
    sounds.playClick();
    const res = toggleEquipPet(instanceId);
    setWallet(res.wallet);
    if (res.error) {
      setNotice({ ok: false, text: res.error });
      return;
    }
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setNotice({
          ok: false,
          text: syncRes.error || 'Equipped locally, but cloud sync failed.',
        });
      }
    }
  };

  const visibleOwnedPets = showAllStorage
    ? wallet.ownedPets
    : wallet.ownedPets.slice(0, 9);

  return (
    <FullScreenGlassShell
      title="Secret Hacks"
      badge="/shacks"
      subtitle={`Restricted Matrix vault · Unlocked for ${activeUsername}`}
      icon={<Terminal className="w-5 h-5 text-emerald-500 dark:text-emerald-300" />}
      onBack={onBack}
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-950 dark:text-emerald-200 text-xs font-black flex items-center gap-1.5 shadow-sm">
            <Shield className="w-4 h-4 text-emerald-500" />
            <span>{activeUsername}</span>
          </div>
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-amber-500/20 border border-amber-400/50 text-amber-950 dark:text-amber-200 text-xs font-black flex items-center gap-1.5 shadow-sm">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-mono tabular-nums">
              {wallet.coins.toLocaleString()} Coins
            </span>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {notice && (
          <div
            className={`p-3.5 rounded-2xl backdrop-blur-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              notice.ok
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-950 dark:text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/60 text-rose-950 dark:text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Grid: +100 Coins & See Stuff */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Add 100 Coins Card */}
          <section className="lg:col-span-5 p-5 rounded-3xl backdrop-blur-2xl bg-emerald-950/15 dark:bg-emerald-950/35 border border-emerald-400/45 shadow-xl flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-amber-500/25 border border-amber-400/60 text-amber-600 dark:text-amber-300">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Coin Injector
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Add 100 coins straight to your persistent wallet and cloud storage
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/80 dark:border-white/15 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Current Balance
                </span>
                <span className="text-xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-300">
                  {wallet.coins.toLocaleString()} Coins
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdd100Coins}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
            >
              <Coins className="w-4 h-4" />
              <span>Add 100 Coins</span>
            </button>
          </section>

          {/* See Stuff / Account & Vault Overview */}
          <section className="lg:col-span-7 p-5 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-700 dark:text-emerald-300">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Vault Overview · See Stuff
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Account ID: <span className="font-mono">{profile.id}</span>
                  </p>
                </div>
              </div>

              <span className="px-3 py-1 rounded-xl backdrop-blur-md bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-black text-emerald-900 dark:text-emerald-200">
                Matrix Collection: {matrixOwnedCount}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.06] border border-white/80 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Total Pets
                </div>
                <div className="text-lg font-black font-mono text-slate-900 dark:text-white">
                  {wallet.ownedPets.length}
                </div>
              </div>
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.06] border border-white/80 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Equipped
                </div>
                <div className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-300">
                  {wallet.equippedPetIds.length} / 2
                </div>
              </div>
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.06] border border-white/80 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Daily Streak
                </div>
                <div className="text-lg font-black font-mono text-amber-600 dark:text-amber-300">
                  Day {wallet.dailyStreak || 0}
                </div>
              </div>
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.06] border border-white/80 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Mythic / Legend
                </div>
                <div className="text-lg font-black font-mono text-violet-600 dark:text-violet-300">
                  {(rarityCounts.Mythic || 0) + (rarityCounts.Legendary || 0)}
                </div>
              </div>
            </div>

            {wallet.ownedPets.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-emerald-500" />
                    Your Pet Storage ({wallet.ownedPets.length})
                  </span>
                  {wallet.ownedPets.length > 9 && (
                    <button
                      type="button"
                      onClick={() => setShowAllStorage((v) => !v)}
                      className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      {showAllStorage
                        ? 'Show Less'
                        : `View All (${wallet.ownedPets.length})`}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                  {visibleOwnedPets.map((inst) => {
                    const def = getPetById(inst.petId);
                    if (!def) return null;
                    const isEquipped = wallet.equippedPetIds.includes(inst.instanceId);
                    return (
                      <div
                        key={inst.instanceId}
                        className={`p-2 rounded-2xl backdrop-blur-xl border flex items-center justify-between gap-2 ${
                          isEquipped
                            ? 'bg-emerald-500/20 border-emerald-400/60'
                            : 'bg-white/60 dark:bg-white/[0.06] border-white/80 dark:border-white/15'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PetVisual petId={def.id} size={30} animate={false} />
                          <div className="min-w-0">
                            <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                              {def.name}
                            </div>
                            <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400">
                              STR {def.strength} · HP {def.maxHp}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleEquip(inst.instanceId)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer shrink-0 ${
                            isEquipped
                              ? 'bg-rose-500/25 text-rose-800 dark:text-rose-200 border border-rose-400/50'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {isEquipped ? 'Unequip' : 'Equip'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Secret Shack Egg (2,000 Coins · 20 Matrix Animals) */}
        {shackEgg && (
          <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-emerald-950/20 dark:bg-emerald-950/45 border border-emerald-400/50 shadow-2xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start sm:items-center gap-4">
                <div className="p-3.5 rounded-3xl backdrop-blur-xl bg-slate-950/60 border border-emerald-400/60 shadow-inner shrink-0">
                  <PetVisual eggId="shack" size={82} animate={true} />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-black text-slate-900 dark:text-white">
                      {shackEgg.name}
                    </h2>
                    <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-emerald-500/25 border border-emerald-400/60 text-[10px] font-black uppercase tracking-wider text-emerald-950 dark:text-emerald-200">
                      Secret Tier {shackEgg.tier} · {matrixPets.length} Matrix Animals
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 max-w-2xl">
                    {shackEgg.description} Hatch for {shackEgg.cost.toLocaleString()} coins to roll any of the 20 glowing Matrix animals below.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleHatchShackEgg}
                className={`px-5 py-3.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-lg transition cursor-pointer shrink-0 ${
                  wallet.coins >= shackEgg.cost
                    ? 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white'
                    : 'backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Coins className="w-4 h-4" />
                <span>Hatch Shack Egg · {shackEgg.cost.toLocaleString()} Coins</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {matrixPets.map((pet) => (
                <div
                  key={pet.id}
                  className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-slate-950/55 border border-emerald-400/35 flex items-center gap-2.5"
                >
                  <div className="p-1.5 rounded-xl bg-slate-950/75 border border-emerald-400/40 shrink-0">
                    <PetVisual petId={pet.id} size={36} animate={false} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                      {pet.name}
                    </div>
                    <div className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {pet.chancePct}% · {pet.rarityLabel}
                    </div>
                    <div className="text-[9px] font-bold text-slate-600 dark:text-slate-400">
                      STR {pet.strength} · HP {pet.maxHp}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Get Free Pets & Stuff */}
        <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-2xl backdrop-blur-xl bg-indigo-500/20 border border-indigo-400/50 text-indigo-700 dark:text-indigo-200">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  Get Free Pets
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Claim any pet for free straight into your persistent storage
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleClaimRandomMatrix}
                className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-950 dark:text-emerald-200 text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Free Random Matrix Pet</span>
              </button>
              <button
                type="button"
                onClick={handleClaimThreeRandomAny}
                className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/60 text-indigo-950 dark:text-indigo-200 text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Get 3 Random Free Pets</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPetFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                  petFilter === 'all'
                    ? 'bg-white/85 dark:bg-white/20 border-white text-slate-900 dark:text-white'
                    : 'bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-300'
                }`}
              >
                All ({PET_CATALOG.length})
              </button>
              {EGG_CATALOG.map((egg) => (
                <button
                  key={egg.id}
                  type="button"
                  onClick={() => setPetFilter(egg.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                    petFilter === egg.id
                      ? 'bg-emerald-500/30 border-emerald-400 text-slate-950 dark:text-white'
                      : 'bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {egg.name}
                </button>
              ))}
            </div>

            <div className="relative sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={petSearch}
                onChange={(e) => setPetSearch(e.target.value)}
                placeholder="Search pets or rarity..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[420px] overflow-y-auto pr-1">
            {filteredCatalog.map((pet) => (
              <div
                key={pet.id}
                className="p-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/20 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`p-1.5 rounded-2xl border shrink-0 ${
                      pet.eggId === 'shack'
                        ? 'bg-slate-950/80 border-emerald-400/50'
                        : 'bg-white/70 dark:bg-white/10 border-white/85 dark:border-white/20'
                    }`}
                  >
                    <PetVisual petId={pet.id} size={44} animate={true} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {pet.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md border text-[9px] font-black shrink-0 ${
                          RARITY_BADGE_STYLES[pet.rarityLabel]
                        }`}
                      >
                        {pet.rarityLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Sword className="w-3 h-3 text-rose-500" />
                        {pet.strength}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3 text-emerald-500" />
                        {pet.maxHp}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {pet.chancePct}%
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleClaimFreePets([pet.id], `Free ${pet.name}`)}
                  className="w-full py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer transition"
                >
                  Get Free
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Shack Egg Hatch Reveal Modal */}
      {hatchedReveal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-2xl"
          onClick={() => setHatchedReveal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/80 dark:bg-slate-900/90 border border-emerald-400/60 shadow-2xl p-6 text-center space-y-4"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl backdrop-blur-md bg-emerald-500/25 border border-emerald-400/60 text-emerald-950 dark:text-emerald-200 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hatched from Shack Egg</span>
            </div>

            <div className="w-28 h-28 mx-auto rounded-3xl backdrop-blur-xl bg-slate-950/80 border border-emerald-400/60 flex items-center justify-center shadow-inner">
              <PetVisual petId={hatchedReveal.id} size={86} animate={true} />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                {hatchedReveal.name}
              </h3>
              <div className="flex items-center justify-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${
                    RARITY_BADGE_STYLES[hatchedReveal.rarityLabel]
                  }`}
                >
                  {hatchedReveal.rarityLabel} ({hatchedReveal.chancePct}%)
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                {hatchedReveal.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Attack Strength
                </div>
                <div className="text-xl font-black font-mono text-rose-600 dark:text-rose-300">
                  {hatchedReveal.strength}
                </div>
              </div>
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Max Health
                </div>
                <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-300">
                  {hatchedReveal.maxHp}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setHatchedReveal(null);
              }}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg cursor-pointer transition"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </FullScreenGlassShell>
  );
};
