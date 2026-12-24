import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig } from '../types';
import { fetchPublicProfile, getMyProfile } from './profileService';
import { getCurrentUsername } from './mapStorage';

const CUBIO_SHOWCASE_CACHE_KEY = 'cag_cubio_showcase';

export const CUBIO_DEFAULT_AVATAR: AvatarConfig = {
  name: 'Cubio',
  color: '#f97316',
  eyeStyle: 'happy',
  hat: 'none',
  trail: 'sparkle',
};

export const ZUBIO_DEFAULT_AVATAR: AvatarConfig = {
  name: 'Zubio',
  color: '#9333ea',
  eyeStyle: 'happy',
  hat: 'none',
  trail: 'stardust',
};

export const CUBIO_DESCRIPTION =
  'Cubio is the official orange hero of CubioWorkshop, exploring every world and blazing new paths alongside his twin brother Zubio.';

export const ZUBIO_DESCRIPTION =
  "Zubio is Cubio's purple twin brother. Take on his ordered world adventure solo as Zubio or team up in split-screen as Cubio & Zubio.";

export interface CubioShowcaseData {
  featuredMapIds: string[];
  updatedAt: string;
  updatedBy?: string;
}

export function isOfficialCubioUser(name?: string, id?: string): boolean {
  const cleanName = (name || '').trim().toLowerCase();
  const cleanId = (id || '').trim().toLowerCase();
  return cleanName === 'cubio' || cleanId === 'cubio';
}

export function isOfficialZubioUser(name?: string, id?: string): boolean {
  const cleanName = (name || '').trim().toLowerCase();
  const cleanId = (id || '').trim().toLowerCase();
  return cleanName === 'zubio' || cleanId === 'zubio';
}

export function isAdrianUser(name?: string, id?: string): boolean {
  const cleanName = (name || '').trim().toLowerCase();
  const cleanId = (id || '').trim().toLowerCase();
  return cleanName === 'adrian_' || cleanId === 'adrian_';
}

export function isOfficialMascotUser(name?: string, id?: string): boolean {
  return isOfficialCubioUser(name, id) || isOfficialZubioUser(name, id);
}

const BT_ACCOUNT_NAMES = new Set([
  'sebby',
  'dominicr',
  'elsbeth',
  'elizabeth',
  'winston-_',
  'august_',
]);

export function isBtUser(name?: string, id?: string): boolean {
  const cleanName = (name || '').trim().toLowerCase();
  const cleanId = (id || '').trim().toLowerCase();
  return BT_ACCOUNT_NAMES.has(cleanName) || BT_ACCOUNT_NAMES.has(cleanId);
}

export function isCurrentUserCubio(avatarName?: string): boolean {
  if ((avatarName || '').trim().toLowerCase() === 'cubio') return true;
  if ((getCurrentUsername() || '').trim().toLowerCase() === 'cubio') return true;
  if ((getMyProfile().name || '').trim().toLowerCase() === 'cubio') return true;
  return false;
}

export function isCurrentUserAdrian(avatarName?: string): boolean {
  if ((avatarName || '').trim().toLowerCase() === 'adrian_') return true;
  if ((getCurrentUsername() || '').trim().toLowerCase() === 'adrian_') return true;
  if ((getMyProfile().name || '').trim().toLowerCase() === 'adrian_') return true;
  return false;
}

export function isDeveloperUser(name?: string, id?: string): boolean {
  return isOfficialCubioUser(name, id) || isAdrianUser(name, id);
}

export function canUseDeveloperTheme(name?: string, id?: string): boolean {
  if (isDeveloperUser(name, id)) return true;
  return isCurrentUserCubio(name) || isCurrentUserAdrian(name);
}

export function canUseMoonLightHillsTheme(name?: string, id?: string): boolean {
  return canUseDeveloperTheme(name, id);
}

export function isCurrentUserZubio(avatarName?: string): boolean {
  if ((avatarName || '').trim().toLowerCase() === 'zubio') return true;
  if ((getCurrentUsername() || '').trim().toLowerCase() === 'zubio') return true;
  if ((getMyProfile().name || '').trim().toLowerCase() === 'zubio') return true;
  return false;
}

function getCachedShowcase(): CubioShowcaseData {
  try {
    const raw = localStorage.getItem(CUBIO_SHOWCASE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.featuredMapIds)) {
        return {
          featuredMapIds: parsed.featuredMapIds.map((id: unknown) => String(id)).filter(Boolean),
          updatedAt: String(parsed.updatedAt || ''),
          updatedBy: parsed.updatedBy ? String(parsed.updatedBy) : undefined,
        };
      }
    }
  } catch {}
  return { featuredMapIds: [], updatedAt: '' };
}

function saveCachedShowcase(data: CubioShowcaseData): void {
  try {
    localStorage.setItem(CUBIO_SHOWCASE_CACHE_KEY, JSON.stringify(data));
  } catch {}
}

export async function fetchCubioShowcase(): Promise<CubioShowcaseData> {
  const cached = getCachedShowcase();
  try {
    const snap = await getDoc(doc(db, 'cubio', 'showcase'));
    if (snap.exists()) {
      const data = snap.data();
      let ids: string[] = [];
      if (typeof data.featuredMapIdsJson === 'string') {
        try {
          const parsed = JSON.parse(data.featuredMapIdsJson);
          if (Array.isArray(parsed)) {
            ids = parsed.map((id) => String(id)).filter(Boolean);
          }
        } catch {}
      } else if (Array.isArray(data.featuredMapIds)) {
        ids = data.featuredMapIds.map((id: unknown) => String(id)).filter(Boolean);
      }
      const hydrated: CubioShowcaseData = {
        featuredMapIds: Array.from(new Set(ids)),
        updatedAt: String(data.updatedAt || ''),
        updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
      };
      saveCachedShowcase(hydrated);
      return hydrated;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'cubio/showcase');
  }
  return cached;
}

export async function saveCubioFeaturedMaps(
  featuredMapIds: string[],
  updatedBy = 'Cubio'
): Promise<CubioShowcaseData> {
  const cleanIds = Array.from(new Set(featuredMapIds.map((id) => id.trim()).filter(Boolean)));
  const payload: CubioShowcaseData = {
    featuredMapIds: cleanIds,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  saveCachedShowcase(payload);

  try {
    await setDoc(
      doc(db, 'cubio', 'showcase'),
      {
        featuredMapIdsJson: JSON.stringify(cleanIds),
        updatedAt: payload.updatedAt,
        updatedBy,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'cubio/showcase');
  }

  return payload;
}

export async function fetchCubioAvatar(): Promise<AvatarConfig> {
  try {
    const profile = await fetchPublicProfile('', 'Cubio');
    if (profile && profile.isPublic !== false && profile.avatar) {
      const legacySky = (profile.avatar.color || '').toLowerCase() === '#38bdf8';
      return {
        ...CUBIO_DEFAULT_AVATAR,
        ...profile.avatar,
        color: legacySky ? CUBIO_DEFAULT_AVATAR.color : profile.avatar.color || CUBIO_DEFAULT_AVATAR.color,
        hat: profile.avatar.hat === 'crown' ? 'none' : profile.avatar.hat || 'none',
        name: 'Cubio',
      };
    }
  } catch {}
  return CUBIO_DEFAULT_AVATAR;
}

export async function fetchZubioAvatar(): Promise<AvatarConfig> {
  try {
    const profile = await fetchPublicProfile('zubio', 'Zubio');
    if (profile && profile.isPublic !== false && profile.avatar) {
      return {
        ...ZUBIO_DEFAULT_AVATAR,
        ...profile.avatar,
        color: profile.avatar.color || ZUBIO_DEFAULT_AVATAR.color,
        hat: profile.avatar.hat === 'crown' ? 'none' : profile.avatar.hat || 'none',
        name: 'Zubio',
      };
    }
  } catch {}
  return ZUBIO_DEFAULT_AVATAR;
}

let zubioSeedAttempted = false;

export async function ensureOfficialZubioAccount(): Promise<void> {
  if (zubioSeedAttempted) return;
  zubioSeedAttempted = true;
  try {
    const profRef = doc(db, 'profiles', 'zubio');
    const profSnap = await getDoc(profRef);
    const now = new Date().toISOString();
    const avatarJson = JSON.stringify(ZUBIO_DEFAULT_AVATAR);

    if (!profSnap.exists()) {
      await setDoc(
        profRef,
        {
          id: 'zubio',
          name: 'Zubio',
          nameLower: 'zubio',
          avatarJson,
          isPublic: true,
          mapsCleared: 0,
          mapsCreated: 0,
          partiesPlayed: 0,
          partiesWon: 0,
          addonsCreated: 0,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    const accRef = doc(db, 'accounts', 'zubio');
    const accSnap = await getDoc(accRef);
    if (!accSnap.exists()) {
      await setDoc(
        accRef,
        {
          username: 'Zubio',
          usernameLower: 'zubio',
          profileId: 'zubio',
          avatarJson,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  } catch {
    // Non-fatal if offline or guest rules block write
  }
}
