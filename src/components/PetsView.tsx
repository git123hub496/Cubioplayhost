import React, { useState, useEffect, useMemo } from 'react';
import {
  Coins,
  Sparkles,
  Gift,
  Calendar,
  Check,
  ShieldAlert,
  Sword,
  Heart,
  Package,
  ShoppingBag,
  X,
  Trophy,
  Info,
  Shuffle,
  Store,
  Clock,
  Crown,
} from 'lucide-react';
import {
  AvatarConfig,
  EggDefinition,
  EyeStyle,
  PetDefinition,
  PetEggId,
  PlayerPetWallet,
} from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarFaceSvg, AvatarHatSvg, AvatarTrailSvg } from './AvatarRenderer';
import { PetVisual } from './PetVisual';
import { PetGiftSection } from './PetGiftSection';
import {
  DAILY_REWARD_SCHEDULE,
  EGG_CATALOG,
  PET_CATALOG,
  PUBLIC_EGG_CATALOG,
  getAccountFreeStarterInfo,
  getPetById,
  getPetsForEgg,
} from '../services/petCatalog';
import {
  buyAndHatchEgg,
  claimCustomStarterPets,
  claimDailyReward,
  fetchPendingGifts,
  getDailyRewardStatus,
  getPetSellBackValue,
  getPetWallet,
  isCosmeticKeyUnlocked,
  purchaseShopCosmetic,
  resolveActiveAccountUsername,
  sellPetForRefund,
  subscribePetWallet,
  syncPetWalletFromCloud,
  toggleEquipPet,
} from '../services/petService';
import {
  formatShopCountdown,
  getRotatingShopShelves,
  ShopCosmeticItem,
} from '../services/cosmeticShopService';
import {
  beginLocalAvatarEdit,
  getMyProfile,
  saveMyProfile,
} from '../services/profileService';
import { sounds } from '../services/sound';

interface PetsViewProps {
  avatar: AvatarConfig;
  initialTab?: 'storage' | 'eggs' | 'shop' | 'gifts';
  onOpenMarket?: () => void;
  onBack: () => void;
}

const RARITY_BADGE_STYLES: Record<PetDefinition['rarityLabel'], string> = {
  Common: 'bg-slate-500/20 border-slate-400/50 text-slate-800 dark:text-slate-200',
  Uncommon: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-800 dark:text-emerald-200',
  Rare: 'bg-sky-500/20 border-sky-400/50 text-sky-800 dark:text-sky-200',
  Epic: 'bg-violet-500/20 border-violet-400/50 text-violet-800 dark:text-violet-200',
  Legendary: 'bg-amber-500/25 border-amber-400/60 text-amber-900 dark:text-amber-200',
  Mythic: 'bg-rose-500/25 border-rose-400/70 text-rose-900 dark:text-rose-200',
};

export const PetsView: React.FC<PetsViewProps> = ({
  avatar,
  initialTab = 'storage',
  onOpenMarket,
  onBack,
}) => {
  const [wallet, setWallet] = useState<PlayerPetWallet>(() => getPetWallet());
  const [activeTab, setActiveTab] = useState<'storage' | 'eggs' | 'shop' | 'gifts'>(initialTab);
  const [shopNow, setShopNow] = useState<Date>(() => new Date());
  const [buyingShopId, setBuyingShopId] = useState<string | null>(null);
  const [confirmSellInstanceId, setConfirmSellInstanceId] = useState<string | null>(null);
  const [pendingGiftCount, setPendingGiftCount] = useState(0);
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [hatchedReveal, setHatchedReveal] = useState<{
    pet: PetDefinition;
    eggName: string;
  } | null>(null);
  const [dailyReveal, setDailyReveal] = useState<{
    coins: number;
    streakDay: number;
    bonusPet?: PetDefinition;
    bonusEggName?: string;
  } | null>(null);
  const [starterPicks, setStarterPicks] = useState<string[]>([]);
  const [starterFilterEgg, setStarterFilterEgg] = useState<'all' | PetEggId>('all');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const timer = window.setInterval(() => setShopNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setWallet(getPetWallet());
    syncPetWalletFromCloud().then(setWallet).catch(() => {});
    fetchPendingGifts()
      .then((list) => setPendingGiftCount(list.length))
      .catch(() => {});
    return subscribePetWallet((next) => {
      setWallet(next);
    });
  }, [avatar.name]);

  const dailyStatus = useMemo(() => getDailyRewardStatus(), [wallet]);
  const activeAccountName = useMemo(
    () => resolveActiveAccountUsername(avatar.name),
    [avatar.name, wallet]
  );
  const shopPlayerKey = useMemo(
    () => getMyProfile().id || activeAccountName || 'player',
    [activeAccountName, wallet]
  );
  const shopShelves = useMemo(
    () => getRotatingShopShelves(shopNow, shopPlayerKey),
    [shopNow, shopPlayerKey]
  );
  const starterInfo = useMemo(
    () => getAccountFreeStarterInfo(activeAccountName),
    [activeAccountName]
  );

  const equippedInstances = useMemo(() => {
    const map = new Map(wallet.ownedPets.map((p) => [p.instanceId, p]));
    return wallet.equippedPetIds
      .map((id) => map.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [wallet]);

  const handleToggleEquip = async (instanceId: string) => {
    sounds.playClick();
    setActionNotice(null);
    const res = toggleEquipPet(instanceId);
    setWallet(res.wallet);
    if (res.error) {
      setActionNotice({ ok: false, text: res.error });
      return;
    }
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setActionNotice({
          ok: false,
          text: syncRes.error || 'Saved locally, but could not sync to the cloud.',
        });
      }
    }
  };

  const handleBuyEgg = async (egg: EggDefinition) => {
    setActionNotice(null);
    const res = buyAndHatchEgg(egg.id);
    if (!res.ok || !res.hatchedPet) {
      sounds.playSpikeDeath();
      setActionNotice({ ok: false, text: res.error || 'Could not buy egg.' });
      return;
    }
    sounds.playVictory();
    setWallet(res.wallet);
    setHatchedReveal({
      pet: res.hatchedPet,
      eggName: egg.name,
    });
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setActionNotice({
          ok: false,
          text: syncRes.error || 'Hatched locally, but could not sync to the cloud.',
        });
      }
    }
  };

  const handleClaimDaily = async () => {
    setActionNotice(null);
    const res = claimDailyReward();
    if (!res.ok) {
      setActionNotice({ ok: false, text: res.error || 'Already claimed today.' });
      return;
    }
    sounds.playVictory();
    setWallet(res.wallet);
    const bonusEgg = res.bonusEggId
      ? EGG_CATALOG.find((e) => e.id === res.bonusEggId)
      : undefined;
    setDailyReveal({
      coins: res.coinsAwarded,
      streakDay: res.streakDay,
      bonusPet: res.hatchedBonusPet,
      bonusEggName: bonusEgg?.name,
    });
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setActionNotice({
          ok: false,
          text: syncRes.error || 'Claimed locally, but cloud sync failed.',
        });
      }
    }
  };

  const handlePickThreeRandom = () => {
    sounds.playClick();
    const pool = [...PET_CATALOG];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setStarterPicks(pool.slice(0, 3).map((p) => p.id));
  };

  const handleClaimStarterPicks = async () => {
    setActionNotice(null);
    const res = claimCustomStarterPets(starterPicks, activeAccountName);
    if (!res.ok) {
      setActionNotice({ ok: false, text: res.error || 'Pick 3 pets first.' });
      return;
    }
    sounds.playVictory();
    setWallet(res.wallet);
    setStarterPicks([]);
    if (res.cloudSyncPromise) {
      const syncRes = await res.cloudSyncPromise;
      if (!syncRes.ok) {
        setActionNotice({
          ok: false,
          text: syncRes.error || 'Added to storage locally, but cloud sync failed.',
        });
        return;
      }
    }
    setActionNotice({
      ok: true,
      text: 'Your 3 free starter pets were added to your storage and synced to the cloud!',
    });
  };

  const filteredStarterPets = useMemo(() => {
    if (starterFilterEgg === 'all') return PET_CATALOG;
    return PET_CATALOG.filter((p) => p.eggId === starterFilterEgg);
  }, [starterFilterEgg]);

  const handleEquipShopCosmetic = async (item: ShopCosmeticItem) => {
    sounds.playClick();
    beginLocalAvatarEdit();
    const updatedAvatar: AvatarConfig =
      item.kind === 'hat'
        ? { ...avatar, hat: item.cosmeticKey, customHatImg: undefined }
        : item.kind === 'eye'
        ? { ...avatar, eyeStyle: item.cosmeticKey as EyeStyle }
        : { ...avatar, trail: item.cosmeticKey };
    try {
      localStorage.setItem('cag_player_avatar', JSON.stringify(updatedAvatar));
      window.dispatchEvent(new CustomEvent('cag_profile_update'));
    } catch {}
    saveMyProfile({ name: updatedAvatar.name?.trim() || undefined }, updatedAvatar).catch(() => {});
    setActionNotice({ ok: true, text: `Equipped ${item.name} to your avatar!` });
  };

  const handleBuyShopCosmetic = async (item: ShopCosmeticItem) => {
    setActionNotice(null);
    setBuyingShopId(item.id);
    const res = await purchaseShopCosmetic(item.id);
    setBuyingShopId(null);
    setWallet(res.wallet);
    if (!res.ok) {
      sounds.playSpikeDeath();
      setActionNotice({ ok: false, text: res.error || 'Could not purchase cosmetic.' });
      return;
    }
    sounds.playVictory();
    setActionNotice({
      ok: true,
      text: res.error
        ? `${item.name} unlocked locally (${res.error})`
        : `Purchased ${item.name} and saved to your account!`,
    });
  };

  return (
    <FullScreenGlassShell
      title="Pets & Eggs"
      badge="/pets"
      subtitle="Collect coins, hatch themed eggs, equip up to 2 battle pets, and gift friends"
      icon={<Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-300" />}
      onBack={onBack}
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-amber-500/20 border border-amber-400/50 text-amber-950 dark:text-amber-200 text-xs font-black flex items-center gap-1.5 shadow-sm">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-mono tabular-nums">{wallet.coins.toLocaleString()} Coins</span>
          </div>
          <div className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black">
            Equipped {equippedInstances.length} / 2
          </div>
          {onOpenMarket && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenMarket();
              }}
              className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/60 text-emerald-950 dark:text-emerald-100 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>Pet Market</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Daily Rewards & World Record Warning Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Daily Reward Card */}
          <div className="lg:col-span-8 p-5 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-md bg-amber-500/20 border border-amber-400/50 text-amber-600 dark:text-amber-300">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    Daily Rewards · Streak Day {dailyStatus.nextStreakDay} / 7
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Claim daily coins and bonus themed eggs every day
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!dailyStatus.canClaim}
                onClick={handleClaimDaily}
                className={`px-4 py-2.5 rounded-2xl text-xs font-black flex items-center gap-1.5 shadow-md transition ${
                  dailyStatus.canClaim
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white cursor-pointer'
                    : 'backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                }`}
              >
                {dailyStatus.canClaim ? (
                  <>
                    <Gift className="w-4 h-4" />
                    <span>Claim Day {dailyStatus.nextStreakDay} ({dailyStatus.step.label})</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    <span>Claimed Today</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {DAILY_REWARD_SCHEDULE.map((step) => {
                const isNext = dailyStatus.canClaim && dailyStatus.nextStreakDay === step.day;
                const isCompleted = dailyStatus.canClaim
                  ? step.day < dailyStatus.nextStreakDay
                  : step.day <= dailyStatus.nextStreakDay;
                return (
                  <div
                    key={step.day}
                    className={`p-2 rounded-2xl backdrop-blur-xl border text-center space-y-1 ${
                      isNext
                        ? 'bg-amber-500/25 border-amber-400 ring-2 ring-amber-400/50'
                        : isCompleted
                        ? 'bg-emerald-500/15 border-emerald-400/50'
                        : 'bg-white/55 dark:bg-white/[0.06] border-white/80 dark:border-white/15'
                    }`}
                  >
                    <div className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
                      Day {step.day}
                    </div>
                    <div className="h-8 flex items-center justify-center">
                      {step.bonusEggId ? (
                        <PetVisual eggId={step.bonusEggId} size={30} animate={isNext} />
                      ) : (
                        <Coins className="w-5 h-5 text-amber-500" />
                      )}
                    </div>
                    <div className="text-[10px] font-black text-slate-900 dark:text-white leading-tight">
                      +{step.coins}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rules & Active Equip Summary */}
          <div className="lg:col-span-4 p-5 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>World Records &amp; Co-op Pet Control</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                Pets follow you, fight enemies with strength &amp; HP based on egg tier and rarity, and can be played with Arrow Keys from the in-game Pause Menu.
              </p>
            </div>

            <div
              className={`p-3 rounded-2xl backdrop-blur-xl border text-xs font-bold flex items-start gap-2 ${
                equippedInstances.length > 0
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-950 dark:text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              {equippedInstances.length > 0 ? (
                <>
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    Pets equipped ({equippedInstances.length}/2): World Records do not count until you unequip all pets.
                  </span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
                  <span>
                    No pets equipped: World Records are active and eligible!
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Special Account Free Starter Pack Banner */}
        {starterInfo.eligible && (
          <section className="p-5 rounded-3xl backdrop-blur-2xl bg-indigo-500/15 dark:bg-indigo-500/15 border border-indigo-300/70 dark:border-indigo-400/40 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-indigo-500/25 border border-indigo-400/50 text-indigo-700 dark:text-indigo-200">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {starterInfo.label}
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    {starterInfo.allowCustomPickCount > 0
                      ? wallet.starterChoiceCompleted
                        ? 'Your 3 free starter pets have been claimed!'
                        : `Select any ${starterInfo.allowCustomPickCount} pets below to add to your storage for free.`
                      : 'All 3 special starter pets are automatically unlocked in your storage!'}
                  </p>
                </div>
              </div>
              {starterInfo.allowCustomPickCount > 0 && !wallet.starterChoiceCompleted && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePickThreeRandom}
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/85 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                    <span>Pick 3 Random</span>
                  </button>
                  <button
                    type="button"
                    disabled={starterPicks.length !== 3}
                    onClick={handleClaimStarterPicks}
                    className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-black shadow-md transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    Claim 3 Free Pets ({starterPicks.length}/3)
                  </button>
                </div>
              )}
            </div>

            {starterInfo.allowCustomPickCount > 0 && !wallet.starterChoiceCompleted && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStarterFilterEgg('all')}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      starterFilterEgg === 'all'
                        ? 'bg-white/85 dark:bg-white/20 border-white text-slate-900 dark:text-white'
                        : 'bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    All Pets
                  </button>
                  {PUBLIC_EGG_CATALOG.map((egg) => (
                    <button
                      key={egg.id}
                      type="button"
                      onClick={() => setStarterFilterEgg(egg.id)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        starterFilterEgg === egg.id
                          ? 'bg-white/85 dark:bg-white/20 border-white text-slate-900 dark:text-white'
                          : 'bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {egg.name}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredStarterPets.map((pet) => {
                    const picked = starterPicks.includes(pet.id);
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setStarterPicks((prev) => {
                            if (picked) return prev.filter((x) => x !== pet.id);
                            if (prev.length >= 3) return prev;
                            return [...prev, pet.id];
                          });
                        }}
                        className={`p-2.5 rounded-2xl backdrop-blur-xl border flex flex-col items-center text-center gap-1 transition cursor-pointer ${
                          picked
                            ? 'bg-indigo-500/30 border-indigo-400 ring-2 ring-indigo-400/60'
                            : 'bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/20'
                        }`}
                      >
                        <PetVisual petId={pet.id} size={40} animate={picked} />
                        <div className="text-[11px] font-black text-slate-900 dark:text-white truncate w-full">
                          {pet.name}
                        </div>
                        <div className="text-[9px] font-bold text-slate-600 dark:text-slate-300">
                          STR {pet.strength} · HP {pet.maxHp}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {actionNotice && (
          <div
            className={`p-3.5 rounded-2xl backdrop-blur-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              actionNotice.ok
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-950 dark:text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/50 text-rose-950 dark:text-rose-200'
            }`}
          >
            <span>{actionNotice.text}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="p-1.5 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 shadow-sm flex flex-wrap gap-1.5">
          {[
            {
              id: 'storage' as const,
              label: `My Pets (${wallet.ownedPets.length})`,
              icon: Package,
            },
            {
              id: 'eggs' as const,
              label: `Egg Shop (${PUBLIC_EGG_CATALOG.length})`,
              icon: ShoppingBag,
            },
            {
              id: 'shop' as const,
              label: 'Cosmetic Shop',
              icon: Store,
            },
            {
              id: 'gifts' as const,
              label:
                pendingGiftCount > 0
                  ? `Gifting & Inbox (${pendingGiftCount})`
                  : 'Gifting & Inbox',
              icon: Gift,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveTab(tab.id);
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer ${
                  active
                    ? 'backdrop-blur-xl bg-white/85 dark:bg-white/20 text-slate-950 dark:text-white border border-white dark:border-white/30 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white/45 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: MY PETS & EQUIPPING */}
        {activeTab === 'storage' && (
          <div className="space-y-6">
            {/* Active Equipped Slots */}
            <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Equipped Companions ({equippedInstances.length} / 2 Max)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Equipped pets follow you in levels, battle enemies beside you, and can be controlled in the Pause Menu
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[0, 1].map((slotIdx) => {
                  const inst = equippedInstances[slotIdx];
                  const def = inst ? getPetById(inst.petId) : undefined;
                  if (!inst || !def) {
                    return (
                      <div
                        key={`empty-slot-${slotIdx}`}
                        className="p-5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.04] border border-dashed border-slate-400/50 dark:border-white/20 flex items-center justify-center text-xs font-bold text-slate-500 dark:text-slate-400 min-h-[96px]"
                      >
                        Slot {slotIdx + 1} Empty · Equip a pet below
                      </div>
                    );
                  }
                  return (
                    <div
                      key={inst.instanceId}
                      className="p-4 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/15 border border-emerald-400/60 shadow-md flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-2xl backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20">
                          <PetVisual petId={def.id} size={50} animate={true} />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {def.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${
                                RARITY_BADGE_STYLES[def.rarityLabel]
                              }`}
                            >
                              {def.rarityLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            <span className="inline-flex items-center gap-1">
                              <Sword className="w-3 h-3 text-rose-500" />
                              STR {def.strength}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Heart className="w-3 h-3 text-emerald-500" />
                              HP {def.maxHp}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-300">
                            Slot {slotIdx + 1} · {def.movementStyle === 'rolling' ? 'Rolls beside you' : `Style: ${def.movementStyle}`}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleEquip(inst.instanceId)}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-xs font-black cursor-pointer shrink-0 transition"
                      >
                        Unequip
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Full Pet Storage Inventory */}
            <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Pet Storage ({wallet.ownedPets.length})
                </h3>
                {wallet.ownedPets.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveTab('eggs');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer"
                  >
                    Open Egg Shop
                  </button>
                )}
              </div>

              {wallet.ownedPets.length === 0 ? (
                <div className="p-10 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">
                    Your pet storage is empty.
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Claim your Daily Reward or collect coins inside levels to hatch your first themed egg!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {wallet.ownedPets.map((inst) => {
                    const def = getPetById(inst.petId);
                    if (!def) return null;
                    const isEquipped = wallet.equippedPetIds.includes(inst.instanceId);
                    return (
                      <div
                        key={inst.instanceId}
                        className={`p-4 rounded-2xl backdrop-blur-xl border shadow-sm flex flex-col justify-between gap-3 transition ${
                          isEquipped
                            ? 'bg-emerald-500/15 border-emerald-400/60'
                            : 'bg-white/65 dark:bg-white/10 border-white/85 dark:border-white/20'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-2xl backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20 shrink-0">
                            <PetVisual petId={def.id} size={52} animate={true} />
                          </div>
                          <div className="min-w-0 space-y-1 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                {def.name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${
                                  RARITY_BADGE_STYLES[def.rarityLabel]
                                }`}
                              >
                                {def.rarityLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                              {def.description}
                            </p>
                            <div className="flex items-center gap-3 pt-1 text-[11px] font-bold text-slate-800 dark:text-slate-200">
                              <span className="inline-flex items-center gap-1">
                                <Sword className="w-3 h-3 text-rose-500" />
                                STR {def.strength}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Heart className="w-3 h-3 text-emerald-500" />
                                HP {def.maxHp}
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                {def.chancePct}% hatch
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/60 dark:border-white/10 flex-wrap">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            {inst.source === 'cubio_grant'
                              ? 'Cubio Grant'
                              : inst.source === 'shacks'
                              ? 'Secret Shacks'
                              : inst.source === 'gift'
                              ? `Gift from ${inst.giftedBy || 'Player'}`
                              : inst.source === 'starter'
                              ? 'Free Starter'
                              : inst.source === 'market'
                              ? `Market (${inst.giftedBy || 'Trader'})`
                              : 'Hatched'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {(() => {
                              const refundVal = getPetSellBackValue(def.id);
                              const confirming = confirmSellInstanceId === inst.instanceId;
                              return (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!confirming) {
                                      sounds.playClick();
                                      setConfirmSellInstanceId(inst.instanceId);
                                      return;
                                    }
                                    setConfirmSellInstanceId(null);
                                    const res = sellPetForRefund(inst.instanceId);
                                    setWallet(res.wallet);
                                    if (!res.ok) {
                                      sounds.playSpikeDeath();
                                      setActionNotice({ ok: false, text: res.error || 'Could not sell pet.' });
                                      return;
                                    }
                                    sounds.playVictory();
                                    setActionNotice({
                                      ok: true,
                                      text: `Sold ${res.petName} for +${res.refundCoins.toLocaleString()} Coins (75% refund)!`,
                                    });
                                    if (res.cloudSyncPromise) {
                                      await res.cloudSyncPromise;
                                    }
                                  }}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border cursor-pointer transition ${
                                    confirming
                                      ? 'bg-emerald-600 text-white border-emerald-400'
                                      : 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/55 text-amber-900 dark:text-amber-200'
                                  }`}
                                >
                                  {confirming ? `Confirm +${refundVal}c` : `Sell 75% (+${refundVal}c)`}
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => handleToggleEquip(inst.instanceId)}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition ${
                                isEquipped
                                  ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-800 dark:text-rose-200'
                                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                              }`}
                            >
                              {isEquipped ? 'Unequip' : 'Equip'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: THEMED EGG SHOP */}
        {activeTab === 'eggs' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PUBLIC_EGG_CATALOG.map((egg) => {
              const pets = getPetsForEgg(egg.id);
              const canAfford = wallet.coins >= egg.cost;
              return (
                <section
                  key={egg.id}
                  className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-3xl backdrop-blur-xl bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20 shadow-inner shrink-0">
                      <PetVisual eggId={egg.id} size={74} animate={true} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-lg font-black text-slate-900 dark:text-white">
                          {egg.name}
                        </h3>
                        <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20 text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Tier {egg.tier} · {egg.themeName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {egg.description}
                      </p>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 pt-0.5">
                        <Info className="w-3.5 h-3.5 text-sky-500" />
                        <span>{pets.length} Pets inside · Higher tiers have stronger stats</span>
                      </div>
                    </div>
                  </div>

                  {/* Drop Chances Table */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {pets.map((pet) => (
                      <div
                        key={pet.id}
                        className="p-2 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center gap-2"
                      >
                        <PetVisual petId={pet.id} size={32} animate={false} />
                        <div className="min-w-0">
                          <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                            {pet.name}
                          </div>
                          <div className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                            {pet.chancePct}% · STR {pet.strength}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleBuyEgg(egg)}
                    className={`w-full py-3 rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-md transition cursor-pointer ${
                      canAfford
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white'
                        : 'backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Coins className="w-4 h-4" />
                    <span>
                      Hatch {egg.name} · {egg.cost.toLocaleString()} Coins
                    </span>
                  </button>
                </section>
              );
            })}
          </div>
        )}

        {/* TAB 3: LIMITED-TIME COSMETIC SHOP */}
        {activeTab === 'shop' && (
          <div className="space-y-6">
            <div className="p-4 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-md bg-indigo-500/20 border border-indigo-400/45 text-indigo-700 dark:text-indigo-200">
                  <Store className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    Personal Shop Rotation for {activeAccountName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Random hats, eye styles, and trails chosen uniquely for your account. Purchased items unlock in your profile.
                  </div>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-2xl backdrop-blur-md bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-black text-slate-800 dark:text-slate-100 tabular-nums">
                {shopShelves.daily.length + shopShelves.threeday.length + shopShelves.weekly.length} Items Today
              </div>
            </div>

            {[
              {
                key: 'daily' as const,
                title: '1-Day Midnight Showcase',
                subtitle: 'Rarest limited hats, eyes & trails · Picks 10 random items for you every day at 12:00 AM',
                resetLabel: formatShopCountdown(shopShelves.dailyResetMs),
                accent: 'from-rose-500/20 to-amber-500/20 border-rose-400/40',
                badgeClass: 'bg-rose-500/20 border-rose-400/50 text-rose-800 dark:text-rose-200',
                items: shopShelves.daily,
              },
              {
                key: 'threeday' as const,
                title: '3-Day Rotation Shelf',
                subtitle: 'Mid-tier styles & effects · Picks 8 random items for you every 3 days at midnight',
                resetLabel: formatShopCountdown(shopShelves.threeDayResetMs),
                accent: 'from-indigo-500/20 to-cyan-500/20 border-cyan-400/40',
                badgeClass: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-800 dark:text-cyan-200',
                items: shopShelves.threeday,
              },
              {
                key: 'weekly' as const,
                title: '7-Day Weekly Vault',
                subtitle: 'Weekly collection · Picks 10 random items for you every Sunday at midnight',
                resetLabel: formatShopCountdown(shopShelves.weeklyResetMs),
                accent: 'from-emerald-500/20 to-sky-500/20 border-emerald-400/40',
                badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-800 dark:text-emerald-200',
                items: shopShelves.weekly,
              },
            ].map((shelf) => (
              <section
                key={shelf.key}
                className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Crown className="w-4 h-4 text-amber-500" />
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        {shelf.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {shelf.subtitle}
                    </p>
                  </div>

                  <div
                    className={`px-3.5 py-2 rounded-2xl border backdrop-blur-md text-xs font-black flex items-center gap-1.5 ${shelf.badgeClass}`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">Refreshes in {shelf.resetLabel}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {shelf.items.map((item) => {
                    const owned = isCosmeticKeyUnlocked(item.kind, item.cosmeticKey, wallet);
                    const equipped =
                      item.kind === 'hat'
                        ? avatar.hat === item.cosmeticKey
                        : item.kind === 'eye'
                        ? avatar.eyeStyle === item.cosmeticKey
                        : avatar.trail === item.cosmeticKey;
                    const canAfford = wallet.coins >= item.price;
                    const busy = buyingShopId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-2xl backdrop-blur-xl border shadow-sm flex flex-col justify-between gap-3 transition ${
                          equipped
                            ? 'bg-emerald-500/15 border-emerald-400/60'
                            : 'bg-white/65 dark:bg-white/10 border-white/85 dark:border-white/20'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-14 rounded-2xl backdrop-blur-md bg-white/75 dark:bg-slate-900/50 border border-white/85 dark:border-white/20 flex items-center justify-center shrink-0">
                            {item.kind === 'hat' ? (
                              <AvatarHatSvg hat={item.cosmeticKey} className="w-12 h-8" />
                            ) : item.kind === 'eye' ? (
                              <AvatarFaceSvg
                                eyeStyle={item.cosmeticKey as EyeStyle}
                                className="w-12 h-8"
                              />
                            ) : (
                              <AvatarTrailSvg trail={item.cosmeticKey} className="w-12 h-8" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                {item.name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${
                                  RARITY_BADGE_STYLES[item.rarity]
                                }`}
                              >
                                {item.rarity}
                              </span>
                            </div>
                            <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                              {item.kind === 'hat'
                                ? 'Hat Accessory'
                                : item.kind === 'eye'
                                ? 'Eye Style'
                                : 'Motion Trail'}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/60 dark:border-white/10">
                          {owned ? (
                            <>
                              <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                {equipped ? 'Equipped' : 'Owned'}
                              </span>
                              <button
                                type="button"
                                disabled={equipped}
                                onClick={() => handleEquipShopCosmetic(item)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition ${
                                  equipped
                                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-800 dark:text-emerald-200 cursor-default'
                                    : 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer shadow-sm'
                                }`}
                              >
                                {equipped ? 'Equipped' : 'Equip'}
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-xs font-black text-amber-800 dark:text-amber-300 flex items-center gap-1 font-mono">
                                <Coins className="w-3.5 h-3.5 text-amber-500" />
                                {item.price.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleBuyShopCosmetic(item)}
                                className={`px-4 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                                  canAfford
                                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white shadow-sm'
                                    : 'backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {busy ? 'Buying...' : 'Buy'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* TAB 4: GIFTING & CUBIO GRANTS */}
        {activeTab === 'gifts' && (
          <PetGiftSection
            avatar={avatar}
            wallet={wallet}
            onWalletChange={(next) => {
              setWallet(next);
              fetchPendingGifts()
                .then((list) => setPendingGiftCount(list.length))
                .catch(() => {});
            }}
          />
        )}
      </div>

      {/* Hatch Reveal Glass Modal */}
      {hatchedReveal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-2xl"
          onClick={() => setHatchedReveal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/80 dark:bg-slate-900/85 border border-white/90 dark:border-white/25 shadow-2xl p-6 text-center space-y-4"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl backdrop-blur-md bg-amber-500/20 border border-amber-400/50 text-amber-900 dark:text-amber-200 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hatched from {hatchedReveal.eggName}</span>
            </div>

            <div className="w-28 h-28 mx-auto rounded-3xl backdrop-blur-xl bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20 flex items-center justify-center shadow-inner">
              <PetVisual petId={hatchedReveal.pet.id} size={86} animate={true} />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                {hatchedReveal.pet.name}
              </h3>
              <div className="flex items-center justify-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${
                    RARITY_BADGE_STYLES[hatchedReveal.pet.rarityLabel]
                  }`}
                >
                  {hatchedReveal.pet.rarityLabel} ({hatchedReveal.pet.chancePct}%)
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                {hatchedReveal.pet.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Attack Strength
                </div>
                <div className="text-xl font-black font-mono text-rose-600 dark:text-rose-300">
                  {hatchedReveal.pet.strength}
                </div>
              </div>
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/15">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Max Health
                </div>
                <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-300">
                  {hatchedReveal.pet.maxHp}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setHatchedReveal(null);
              }}
              className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-lg cursor-pointer transition"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}

      {/* Daily Reward Claimed Modal */}
      {dailyReveal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-2xl"
          onClick={() => setDailyReveal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/80 dark:bg-slate-900/85 border border-white/90 dark:border-white/25 shadow-2xl p-6 text-center space-y-4"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl backdrop-blur-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-900 dark:text-emerald-200 text-[11px] font-black uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5" />
              <span>Daily Reward Claimed · Day {dailyReveal.streakDay}</span>
            </div>

            <div className="text-3xl font-black font-mono text-amber-600 dark:text-amber-300 flex items-center justify-center gap-2">
              <Coins className="w-7 h-7" />
              <span>+{dailyReveal.coins} Coins</span>
            </div>

            {dailyReveal.bonusPet && (
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/20 space-y-2">
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  Bonus {dailyReveal.bonusEggName} Hatched: {dailyReveal.bonusPet.name}!
                </div>
                <div className="flex justify-center">
                  <PetVisual petId={dailyReveal.bonusPet.id} size={64} animate={true} />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setDailyReveal(null);
              }}
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black shadow-lg cursor-pointer transition"
            >
              Collect
            </button>
          </div>
        </div>
      )}
    </FullScreenGlassShell>
  );
};
