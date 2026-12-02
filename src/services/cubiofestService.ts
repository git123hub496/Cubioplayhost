import { getMyProfile } from './profileService';
import { grantCubiofestReward } from './petService';
import { getPetById } from './petCatalog';

export interface CubiofestDayGift {
  day: number; // 1..12 (Dec 14 .. Dec 25)
  monthDay: number; // 14..25
  dateLabel: string;
  title: string;
  subtitle: string;
  coins: number;
  petId?: string;
  cosmeticKind?: 'hat' | 'trail' | 'eye';
  cosmeticKey?: string;
  shopItemId?: string;
  boxColor: string;
  ribbonColor: string;
  glowColor: string;
  rarityLabel: string;
}

export const CUBIOFEST_DAYS: CubiofestDayGift[] = [
  {
    day: 1,
    monthDay: 14,
    dateLabel: 'Dec 14',
    title: 'Peppermint Welcome Bag',
    subtitle: 'Kick off the 12 Days countdown with holiday coins',
    coins: 75,
    boxColor: '#dc2626',
    ribbonColor: '#facc15',
    glowColor: '#fca5a5',
    rarityLabel: 'Festive',
  },
  {
    day: 2,
    monthDay: 15,
    dateLabel: 'Dec 15',
    title: 'Frost Sparkle Parcel',
    subtitle: 'Bonus winter coin stash for your workshop',
    coins: 110,
    boxColor: '#0284c7',
    ribbonColor: '#e0f2fe',
    glowColor: '#7dd3fc',
    rarityLabel: 'Chilled',
  },
  {
    day: 3,
    monthDay: 16,
    dateLabel: 'Dec 16',
    title: 'Festive Reindeer Companion',
    subtitle: 'A loyal holiday reindeer joins your pet squad plus coins',
    coins: 60,
    petId: 'reindeer',
    boxColor: '#15803d',
    ribbonColor: '#ef4444',
    glowColor: '#86efac',
    rarityLabel: 'Holiday Pet',
  },
  {
    day: 4,
    monthDay: 17,
    dateLabel: 'Dec 17',
    title: 'Glacier Slipstream Trail',
    subtitle: 'Crystalline frosted wake trail for your avatar plus coins',
    coins: 80,
    cosmeticKind: 'trail',
    cosmeticKey: 'glacier',
    shopItemId: 'shop_trail_glacier',
    boxColor: '#0ea5e9',
    ribbonColor: '#ffffff',
    glowColor: '#bae6fd',
    rarityLabel: 'Epic Trail',
  },
  {
    day: 5,
    monthDay: 18,
    dateLabel: 'Dec 18',
    title: 'Christmas Pup Crate',
    subtitle: 'Adopt a holiday-themed Christmas Dog pet plus coins',
    coins: 75,
    petId: 'christmas_dog',
    boxColor: '#b91c1c',
    ribbonColor: '#fde047',
    glowColor: '#fda4af',
    rarityLabel: 'Holiday Pet',
  },
  {
    day: 6,
    monthDay: 19,
    dateLabel: 'Dec 19',
    title: 'Silver Bell Coin Cache',
    subtitle: 'Mid-countdown coin surge for egg hatching and items',
    coins: 200,
    boxColor: '#0f766e',
    ribbonColor: '#fde68a',
    glowColor: '#5eead4',
    rarityLabel: 'Rare Vault',
  },
  {
    day: 7,
    monthDay: 20,
    dateLabel: 'Dec 20',
    title: 'Northern Aurora Trail',
    subtitle: 'Shimmering polar ribbon trail unlocked for your cube',
    coins: 90,
    cosmeticKind: 'trail',
    cosmeticKey: 'aurora',
    shopItemId: 'shop_trail_aurora',
    boxColor: '#0d9488',
    ribbonColor: '#c4b5fd',
    glowColor: '#99f6e4',
    rarityLabel: 'Legendary Trail',
  },
  {
    day: 8,
    monthDay: 21,
    dateLabel: 'Dec 21',
    title: 'Christmas Kitty Gift Box',
    subtitle: 'Adopt a cozy Christmas Cat companion plus coin gift',
    coins: 95,
    petId: 'christmas_cat',
    boxColor: '#be123c',
    ribbonColor: '#fef08a',
    glowColor: '#f9a8d4',
    rarityLabel: 'Holiday Pet',
  },
  {
    day: 9,
    monthDay: 22,
    dateLabel: 'Dec 22',
    title: 'Frostfire Ember Trail',
    subtitle: 'Dual glacial ice and blazing hearth spark trail',
    coins: 120,
    cosmeticKind: 'trail',
    cosmeticKey: 'frostfire',
    shopItemId: 'shop_trail_frostfire',
    boxColor: '#0369a1',
    ribbonColor: '#fb923c',
    glowColor: '#fdba74',
    rarityLabel: 'Mythic Trail',
  },
  {
    day: 10,
    monthDay: 23,
    dateLabel: 'Dec 23',
    title: 'Snowbound Polar Bear Crate',
    subtitle: 'Strong arctic Polar Bear pet joins your storage',
    coins: 150,
    petId: 'polar_bear',
    boxColor: '#1d4ed8',
    ribbonColor: '#f8fafc',
    glowColor: '#93c5fd',
    rarityLabel: 'Holiday Pet',
  },
  {
    day: 11,
    monthDay: 24,
    dateLabel: 'Dec 24',
    title: 'Frost Crown Sovereignty',
    subtitle: 'Christmas Eve mythic crystalline spire crown and coin bundle',
    coins: 250,
    cosmeticKind: 'hat',
    cosmeticKey: 'frostcrown',
    shopItemId: 'shop_hat_frostcrown',
    boxColor: '#0891b2',
    ribbonColor: '#fde047',
    glowColor: '#a5f3fc',
    rarityLabel: 'Mythic Crown',
  },
  {
    day: 12,
    monthDay: 25,
    dateLabel: 'Dec 25',
    title: 'Grand Cubiofest Finale',
    subtitle: 'Rudolph companion, Celestial Eclipse Crown, and 500 coins',
    coins: 500,
    petId: 'rudolph',
    cosmeticKind: 'hat',
    cosmeticKey: 'celestialcrown',
    shopItemId: 'shop_hat_celestialcrown',
    boxColor: '#dc2626',
    ribbonColor: '#fbbf24',
    glowColor: '#fde047',
    rarityLabel: 'Grand Finale',
  },
];

const CLAIMED_STORAGE_PREFIX = 'cag_cubiofest_claimed_v1_';

function getStorageKey(profileId: string): string {
  return `${CLAIMED_STORAGE_PREFIX}${profileId || 'default'}`;
}

export function getClaimedCubiofestDays(profileId?: string): number[] {
  const pid = profileId || getMyProfile().id;
  try {
    const raw = localStorage.getItem(getStorageKey(pid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12);
  } catch {
    return [];
  }
}

function saveClaimedCubiofestDays(profileId: string, days: number[]): void {
  try {
    const unique = Array.from(new Set(days)).sort((a, b) => a - b);
    localStorage.setItem(getStorageKey(profileId), JSON.stringify(unique));
    window.dispatchEvent(new CustomEvent('cag_cubiofest_update'));
  } catch {}
}

export interface CubiofestStatus {
  month: number; // 1..12
  date: number; // 1..31
  isActiveWindow: boolean; // Dec 14..25
  isPostChristmas: boolean; // Dec 26..31
  daysUntilStart: number;
  currentEventDay: number; // 0 before Dec 14, 1..12 during Dec 14..25, 12 after
  claimedDays: number[];
  unclaimedUnlockedCount: number;
}

export function getCubiofestStatus(now: Date = new Date()): CubiofestStatus {
  const month = now.getMonth() + 1;
  const date = now.getDate();
  const year = now.getFullYear();
  const claimedDays = getClaimedCubiofestDays();

  let currentEventDay = 0;
  let isActiveWindow = false;
  let isPostChristmas = false;
  let daysUntilStart = 0;

  if (month === 12) {
    if (date >= 14 && date <= 25) {
      isActiveWindow = true;
      currentEventDay = date - 13;
    } else if (date > 25) {
      isPostChristmas = true;
      currentEventDay = 12;
    } else {
      daysUntilStart = 14 - date;
    }
  } else {
    const target = new Date(year, 11, 14, 0, 0, 0, 0);
    const todayMidnight = new Date(year, now.getMonth(), date, 0, 0, 0, 0);
    daysUntilStart = Math.max(
      1,
      Math.ceil((target.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))
    );
  }

  let unclaimedUnlockedCount = 0;
  for (let d = 1; d <= currentEventDay; d++) {
    if (!claimedDays.includes(d)) unclaimedUnlockedCount++;
  }

  return {
    month,
    date,
    isActiveWindow,
    isPostChristmas,
    daysUntilStart,
    currentEventDay,
    claimedDays,
    unclaimedUnlockedCount,
  };
}

export function isCubiofestDayUnlocked(day: number, now: Date = new Date()): boolean {
  const st = getCubiofestStatus(now);
  return day >= 1 && day <= st.currentEventDay;
}

export async function claimCubiofestDay(day: number): Promise<{
  ok: boolean;
  error?: string;
  gift?: CubiofestDayGift;
  petName?: string;
}> {
  const gift = CUBIOFEST_DAYS.find((d) => d.day === day);
  if (!gift) return { ok: false, error: 'Gift day not found.' };

  if (!isCubiofestDayUnlocked(day)) {
    return {
      ok: false,
      error: `Unlocks on ${gift.dateLabel} (12 days before Christmas).`,
    };
  }

  const profile = getMyProfile();
  const claimed = getClaimedCubiofestDays(profile.id);
  if (claimed.includes(day)) {
    return { ok: false, error: 'Already claimed this Cubiofest gift.' };
  }

  await grantCubiofestReward({
    coins: gift.coins,
    petId: gift.petId,
    cosmeticKind: gift.cosmeticKind,
    cosmeticKey: gift.cosmeticKey,
    shopItemId: gift.shopItemId,
    sourceLabel: `Cubiofest Day ${day}`,
  });

  saveClaimedCubiofestDays(profile.id, [...claimed, day]);

  const petName = gift.petId ? getPetById(gift.petId)?.name : undefined;
  return {
    ok: true,
    gift,
    petName,
  };
}
