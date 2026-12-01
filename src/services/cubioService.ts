import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig } from '../types';
import { fetchPublicProfile, getMyProfile } from './profileService';
import { getCurrentUsername } from './mapStorage';

const CUBIO_SHOWCASE_CACHE_KEY = 'cag_cubio_showcase';

export const CUBIO_DEFAULT_AVATAR: AvatarConfig = {
  name: 'Cubio',
  color: '#38bdf8',
  eyeStyle: 'happy',
  hat: 'crown',
  trail: 'sparkle',
};

export const CUBIO_DESCRIPTION =
  'Cubio is the official mascot of CubioWorkshop, exploring the worlds and seeing what is new! Everything here was built off of the CubioWorkshop Platform.';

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
      return {
        ...CUBIO_DEFAULT_AVATAR,
        ...profile.avatar,
        name: 'Cubio',
      };
    }
  } catch {}
  return CUBIO_DEFAULT_AVATAR;
}
