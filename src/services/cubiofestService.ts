import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getMyProfile } from './profileService';
import { grantCubiofestReward } from './petService';
import { getPetById } from './petCatalog';

export interface CubiofestDayGift {
  day: number; // 1..12 (Oct 13 .. Oct 24, open through Oct 25)
  monthDay: number; // 13..24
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

export const CUBIOFEST_EVENT_MONTH = 10; // October
export const CUBIOFEST_START_DAY = 13;
export const CUBIOFEST_END_DAY = 25;

export const CUBIOFEST_DAYS: CubiofestDayGift[] = [
  {
    day: 1,
    monthDay: 13,
    dateLabel: 'Oct 13',
    title: 'Peppermint Welcome Bag',
    subtitle: 'Kick off the 12 Days of Cubiofest with bonus coins',
    coins: 75,
    boxColor: '#7e22ce',
    ribbonColor: '#facc15',
    glowColor: '#c084fc',
    rarityLabel: 'Festive',
  },
  {
    day: 2,
    monthDay: 14,
    dateLabel: 'Oct 14',
    title: 'Frost Sparkle Parcel',
    subtitle: 'Bonus coin stash for your workshop',
    coins: 110,
    boxColor: '#0284c7',
    ribbonColor: '#e0f2fe',
    glowColor: '#7dd3fc',
    rarityLabel: 'Chilled',
  },
  {
    day: 3,
    monthDay: 15,
    dateLabel: 'Oct 15',
    title: 'Festive Reindeer Companion',
    subtitle: 'A loyal reindeer joins your pet squad plus coins',
    coins: 60,
    petId: 'reindeer',
    boxColor: '#15803d',
    ribbonColor: '#ef4444',
    glowColor: '#86efac',
    rarityLabel: 'Event Pet',
  },
  {
    day: 4,
    monthDay: 16,
    dateLabel: 'Oct 16',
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
    monthDay: 17,
    dateLabel: 'Oct 17',
    title: 'Christmas Pup Crate',
    subtitle: 'Adopt a festive Dog pet plus coins',
    coins: 75,
    petId: 'christmas_dog',
    boxColor: '#b91c1c',
    ribbonColor: '#fde047',
    glowColor: '#fda4af',
    rarityLabel: 'Event Pet',
  },
  {
    day: 6,
    monthDay: 18,
    dateLabel: 'Oct 18',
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
    monthDay: 19,
    dateLabel: 'Oct 19',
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
    monthDay: 20,
    dateLabel: 'Oct 20',
    title: 'Christmas Kitty Gift Box',
    subtitle: 'Adopt a cozy Cat companion plus coin gift',
    coins: 95,
    petId: 'christmas_cat',
    boxColor: '#be123c',
    ribbonColor: '#fef08a',
    glowColor: '#f9a8d4',
    rarityLabel: 'Event Pet',
  },
  {
    day: 9,
    monthDay: 21,
    dateLabel: 'Oct 21',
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
    monthDay: 22,
    dateLabel: 'Oct 22',
    title: 'Snowbound Polar Bear Crate',
    subtitle: 'Strong arctic Polar Bear pet joins your storage',
    coins: 150,
    petId: 'polar_bear',
    boxColor: '#1d4ed8',
    ribbonColor: '#f8fafc',
    glowColor: '#93c5fd',
    rarityLabel: 'Event Pet',
  },
  {
    day: 11,
    monthDay: 23,
    dateLabel: 'Oct 23',
    title: 'Frost Crown Sovereignty',
    subtitle: 'Mythic crystalline spire crown and coin bundle',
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
    monthDay: 24,
    dateLabel: 'Oct 24',
    title: 'Grand Cubiofest Finale',
    subtitle: 'Rudolph companion, Celestial Eclipse Crown, and 500 coins',
    coins: 500,
    petId: 'rudolph',
    cosmeticKind: 'hat',
    cosmeticKey: 'celestialcrown',
    shopItemId: 'shop_hat_celestialcrown',
    boxColor: '#6b21a8',
    ribbonColor: '#fbbf24',
    glowColor: '#fde047',
    rarityLabel: 'Grand Finale',
  },
];

const CLAIMED_STORAGE_PREFIX = 'cag_cubiofest_claimed_v2_';
const PROFILE_STORAGE_KEY = 'cag_player_profile';

interface StoredClaimRecord {
  year: number;
  days: number[];
}

function normalizeDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12)
    )
  ).sort((a, b) => a - b);
}

function getStorageKey(profileId: string): string {
  return `${CLAIMED_STORAGE_PREFIX}${profileId || 'default'}`;
}

function isLocalOnlyProfileId(profileId: string, isLocalAccount?: boolean): boolean {
  return Boolean(isLocalAccount || !profileId || profileId.startsWith('loc_'));
}

function readStoredClaimRecord(profileId: string, fallbackYear: number): StoredClaimRecord {
  try {
    const raw = localStorage.getItem(getStorageKey(profileId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const year = Number(parsed.year || 0);
        const days = normalizeDays(parsed.days);
        if (year > 2000) return { year, days };
      } else if (Array.isArray(parsed)) {
        return { year: fallbackYear, days: normalizeDays(parsed) };
      }
    }
  } catch {}
  return { year: fallbackYear, days: [] };
}

function writeStoredClaimRecord(profileId: string, year: number, days: number[]): number[] {
  const unique = normalizeDays(days);
  try {
    const record: StoredClaimRecord = { year, days: unique };
    localStorage.setItem(getStorageKey(profileId), JSON.stringify(record));

    const rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (parsed && (!parsed.id || parsed.id === profileId)) {
        parsed.cubiofestClaimedDays = unique;
        parsed.cubiofestClaimedYear = year;
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(parsed));
      }
    }

    window.dispatchEvent(new CustomEvent('cag_cubiofest_update'));
  } catch {}
  return unique;
}

export function getClaimedCubiofestDays(
  profileId?: string,
  now: Date = new Date()
): number[] {
  const profile = getMyProfile();
  const pid = profileId || profile.id;
  const currentYear = now.getFullYear();

  const stored = readStoredClaimRecord(pid, currentYear);
  const localDays = stored.year === currentYear ? stored.days : [];

  if (
    pid === profile.id &&
    profile.cubiofestClaimedYear === currentYear &&
    Array.isArray(profile.cubiofestClaimedDays)
  ) {
    return normalizeDays([...localDays, ...profile.cubiofestClaimedDays]);
  }
  return localDays;
}

async function persistClaimsToCloud(
  profileId: string,
  year: number,
  days: number[]
): Promise<boolean> {
  const unique = normalizeDays(days);
  const path = `profiles/${profileId}`;
  try {
    await setDoc(
      doc(db, 'profiles', profileId),
      {
        cubiofestClaimedDays: unique,
        cubiofestClaimedYear: year,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    return false;
  }
}

export async function syncCubiofestClaimsFromCloud(
  profileId?: string,
  now: Date = new Date()
): Promise<number[]> {
  const profile = getMyProfile();
  const pid = profileId || profile.id;
  const currentYear = now.getFullYear();
  const localDays = getClaimedCubiofestDays(pid, now);

  if (isLocalOnlyProfileId(pid, pid === profile.id ? profile.isLocalAccount : false)) {
    return localDays;
  }

  const path = `profiles/${pid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', pid));
    if (snap.exists()) {
      const data = snap.data();
      const cloudYear = Number(data.cubiofestClaimedYear || 0);
      const cloudDays =
        cloudYear === currentYear ? normalizeDays(data.cubiofestClaimedDays) : [];
      const merged = normalizeDays([...localDays, ...cloudDays]);

      writeStoredClaimRecord(pid, currentYear, merged);

      const cloudDiffers =
        cloudYear !== currentYear ||
        merged.length !== cloudDays.length ||
        merged.some((d, idx) => d !== cloudDays[idx]);

      if (merged.length > 0 && cloudDiffers) {
        await persistClaimsToCloud(pid, currentYear, merged);
      }

      return merged;
    }

    if (localDays.length > 0) {
      await persistClaimsToCloud(pid, currentYear, localDays);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  return localDays;
}

export interface CubiofestStatus {
  year: number;
  month: number; // 1..12
  date: number; // 1..31
  isActiveWindow: boolean; // Oct 13..25
  isEventEnded: boolean; // After Oct 25 in the same year
  daysUntilStart: number;
  currentEventDay: number; // 0 outside Oct 13..25, 1..12 during Oct 13..25
  claimedDays: number[];
  unclaimedUnlockedCount: number;
}

export function getCubiofestStatus(now: Date = new Date()): CubiofestStatus {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const date = now.getDate();
  const claimedDays = getClaimedCubiofestDays(undefined, now);

  let currentEventDay = 0;
  let isActiveWindow = false;
  let isEventEnded = false;
  let daysUntilStart = 0;

  if (month === CUBIOFEST_EVENT_MONTH && date >= CUBIOFEST_START_DAY && date <= CUBIOFEST_END_DAY) {
    isActiveWindow = true;
    currentEventDay = date >= 24 ? 12 : date - (CUBIOFEST_START_DAY - 1);
  } else {
    const todayMidnight = new Date(year, now.getMonth(), date, 0, 0, 0, 0);
    const thisYearStart = new Date(year, CUBIOFEST_EVENT_MONTH - 1, CUBIOFEST_START_DAY, 0, 0, 0, 0);
    const thisYearEnd = new Date(year, CUBIOFEST_EVENT_MONTH - 1, CUBIOFEST_END_DAY, 0, 0, 0, 0);

    if (todayMidnight.getTime() > thisYearEnd.getTime()) {
      isEventEnded = true;
    }

    const target =
      todayMidnight.getTime() < thisYearStart.getTime()
        ? thisYearStart
        : new Date(year + 1, CUBIOFEST_EVENT_MONTH - 1, CUBIOFEST_START_DAY, 0, 0, 0, 0);

    daysUntilStart = Math.max(
      1,
      Math.ceil((target.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))
    );
  }

  let unclaimedUnlockedCount = 0;
  if (isActiveWindow) {
    for (let d = 1; d <= currentEventDay; d++) {
      if (!claimedDays.includes(d)) unclaimedUnlockedCount++;
    }
  }

  return {
    year,
    month,
    date,
    isActiveWindow,
    isEventEnded,
    daysUntilStart,
    currentEventDay,
    claimedDays,
    unclaimedUnlockedCount,
  };
}

export function isCubiofestDayUnlocked(day: number, now: Date = new Date()): boolean {
  const st = getCubiofestStatus(now);
  return st.isActiveWindow && day >= 1 && day <= st.currentEventDay;
}

export async function claimCubiofestDay(day: number): Promise<{
  ok: boolean;
  error?: string;
  gift?: CubiofestDayGift;
  petName?: string;
  cloudSaved?: boolean;
}> {
  const gift = CUBIOFEST_DAYS.find((d) => d.day === day);
  if (!gift) return { ok: false, error: 'Gift day not found.' };

  const now = new Date();
  const year = now.getFullYear();

  if (!isCubiofestDayUnlocked(day, now)) {
    return {
      ok: false,
      error: `Opens on ${gift.dateLabel} during the Cubio Event (Oct 13 - Oct 25).`,
    };
  }

  const profile = getMyProfile();
  const isLocal = isLocalOnlyProfileId(profile.id, profile.isLocalAccount);
  const existingClaims = isLocal
    ? getClaimedCubiofestDays(profile.id, now)
    : await syncCubiofestClaimsFromCloud(profile.id, now);

  if (existingClaims.includes(day)) {
    return { ok: false, error: 'Already opened this Cubiofest gift.' };
  }

  await grantCubiofestReward({
    coins: gift.coins,
    petId: gift.petId,
    cosmeticKind: gift.cosmeticKind,
    cosmeticKey: gift.cosmeticKey,
    shopItemId: gift.shopItemId,
    sourceLabel: `Cubiofest Day ${day}`,
  });

  const nextDays = writeStoredClaimRecord(profile.id, year, [...existingClaims, day]);
  const cloudSaved = isLocal ? false : await persistClaimsToCloud(profile.id, year, nextDays);

  const petName = gift.petId ? getPetById(gift.petId)?.name : undefined;
  return {
    ok: true,
    gift,
    petName,
    cloudSaved,
  };
}
