import { collection, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarConfig,
  LeaderboardCategory,
  LeaderboardEntry,
  PlayerProfile,
} from '../types';
import { fetchAllExploreMaps } from './mapStorage';
import { fetchAllExploreWorlds } from './worldStorage';
import { fetchCommunityAddons } from './addonService';
import { fetchCommunityPlugins, getYourPlugins } from './pluginService';
import { getMyProfile } from './profileService';

const DEFAULT_AVATAR: AvatarConfig = {
  name: 'Player',
  color: '#ffffff',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

const LEADERBOARD_CACHE_TTL_MS = 60_000;
let cachedEntries: LeaderboardEntry[] | null = null;
let cachedAt = 0;
let inFlightPromise: Promise<LeaderboardEntry[]> | null = null;

function isGenericId(id?: string): boolean {
  const clean = (id || '').trim().toLowerCase();
  return (
    !clean ||
    clean === 'unknown' ||
    clean === 'imported' ||
    clean === 'system' ||
    clean === 'builtin' ||
    clean === 'official' ||
    clean === 'player'
  );
}

function isSystemCreatorName(name?: string): boolean {
  const clean = (name || '').trim().toLowerCase();
  return (
    !clean ||
    clean === 'anonymous' ||
    clean === 'creator' ||
    clean === 'community creator' ||
    clean === 'CubioWorkshop dev' ||
    clean === 'platformer studio' ||
    clean === '{deleted account}'
  );
}

function parseProfileAvatar(avatarJson: unknown, fallbackName: string): AvatarConfig {
  if (typeof avatarJson === 'string') {
    try {
      const parsed = JSON.parse(avatarJson);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_AVATAR,
          ...parsed,
          name: String(parsed.name || fallbackName || 'Player'),
        };
      }
    } catch {}
  }
  return {
    ...DEFAULT_AVATAR,
    name: fallbackName || 'Player',
  };
}

export function invalidateLeaderboardCache(): void {
  cachedEntries = null;
  cachedAt = 0;
}

export async function fetchLeaderboardEntries(
  forceRefresh = false
): Promise<LeaderboardEntry[]> {
  const now = Date.now();
  if (!forceRefresh && cachedEntries && now - cachedAt < LEADERBOARD_CACHE_TTL_MS) {
    return cachedEntries;
  }
  if (!forceRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  const run = async (): Promise<LeaderboardEntry[]> => {
    const myProfile = getMyProfile();

    const [mapsResult, worldsResult, addonsResult, pluginsResult, profilesResult] =
      await Promise.all([
        fetchAllExploreMaps(forceRefresh).catch(() => []),
        fetchAllExploreWorlds(forceRefresh).catch(() => []),
        fetchCommunityAddons().catch(() => []),
        fetchCommunityPlugins(forceRefresh).catch(() => getYourPlugins()),
        getDocs(collection(db, 'profiles'))
          .then((snap) => {
            const list: PlayerProfile[] = [];
            snap.forEach((docSnap) => {
              const data = docSnap.data();
              if (data.deleted === true || (data.isPublic === false && docSnap.id !== myProfile.id)) {
                return;
              }
              const name = String(data.name || 'Player').trim() || 'Player';
              if (name.toLowerCase() === '{deleted account}') return;
              list.push({
                id: String(data.id || docSnap.id),
                name,
                avatar: parseProfileAvatar(data.avatarJson, name),
                isPublic: data.isPublic !== false,
                mapsCleared: Number(data.mapsCleared || 0),
                mapsCreated: Number(data.mapsCreated || 0),
                partiesPlayed: Number(data.partiesPlayed || 0),
                partiesWon: Number(data.partiesWon || 0),
                addonsCreated: Number(data.addonsCreated || 0),
                updatedAt: String(data.updatedAt || ''),
              });
            });
            return list;
          })
          .catch((err) => {
            handleFirestoreError(err, OperationType.LIST, 'profiles');
            return [] as PlayerProfile[];
          }),
      ]);

    const entriesByKey = new Map<string, LeaderboardEntry>();
    const keyById = new Map<string, string>();
    const keyByNameLower = new Map<string, string>();

    const seenMapsPerKey = new Map<string, Set<string>>();
    const seenWorldsPerKey = new Map<string, Set<string>>();
    const seenAddonsPerKey = new Map<string, Set<string>>();
    const seenPluginsPerKey = new Map<string, Set<string>>();
    const seenWrMapsPerKey = new Map<string, Set<string>>();

    const ensureEntry = (
      rawId?: string,
      rawName?: string,
      avatarOverride?: AvatarConfig
    ): LeaderboardEntry | null => {
      const cleanId = (rawId || '').trim();
      const cleanName = (rawName || '').trim();
      const genericId = isGenericId(cleanId);
      const systemName = isSystemCreatorName(cleanName);

      if (genericId && systemName) {
        return null;
      }

      let key: string | undefined;
      if (!genericId && keyById.has(cleanId)) {
        key = keyById.get(cleanId);
      } else if (!systemName && cleanName && keyByNameLower.has(cleanName.toLowerCase())) {
        key = keyByNameLower.get(cleanName.toLowerCase());
      }

      if (!key) {
        key = !genericId ? cleanId : `name:${cleanName.toLowerCase()}`;
      }

      if (!genericId) {
        keyById.set(cleanId, key);
      }
      if (!systemName && cleanName) {
        const lower = cleanName.toLowerCase();
        if (!keyByNameLower.has(lower)) {
          keyByNameLower.set(lower, key);
        }
      }

      let entry = entriesByKey.get(key);
      if (!entry) {
        const displayName = cleanName || 'Player';
        entry = {
          playerId: !genericId ? cleanId : key,
          name: displayName,
          avatar: avatarOverride
            ? { ...DEFAULT_AVATAR, ...avatarOverride, name: displayName }
            : { ...DEFAULT_AVATAR, name: displayName },
          worldRecordsCount: 0,
          petWorldRecordsCount: 0,
          mapsMadeCount: 0,
          worldsMadeCount: 0,
          addonsMadeCount: 0,
          pluginsMadeCount: 0,
          mapsClearedCount: 0,
          partyWinsCount: 0,
          totalLikesCount: 0,
          worldRecordMaps: [],
          petWorldRecordMaps: [],
        };
        entriesByKey.set(key, entry);
      } else {
        if (avatarOverride) {
          entry.avatar = {
            ...DEFAULT_AVATAR,
            ...avatarOverride,
            name: entry.name,
          };
        }
        if (cleanName && (entry.name === 'Player' || entry.name === 'Creator')) {
          entry.name = cleanName;
          entry.avatar = { ...entry.avatar, name: cleanName };
        }
        if (!genericId && entry.playerId.startsWith('name:')) {
          entry.playerId = cleanId;
        }
      }

      return entry;
    };

    const getSeenSet = (map: Map<string, Set<string>>, key: string): Set<string> => {
      let set = map.get(key);
      if (!set) {
        set = new Set<string>();
        map.set(key, set);
      }
      return set;
    };

    // 1. Seed known public profiles + current player profile so avatars and clear stats are accurate
    const allProfiles: PlayerProfile[] = [...profilesResult];
    if (!allProfiles.some((p) => p.id === myProfile.id)) {
      allProfiles.push(myProfile);
    } else {
      const idx = allProfiles.findIndex((p) => p.id === myProfile.id);
      if (idx >= 0) {
        allProfiles[idx] = {
          ...allProfiles[idx],
          name: myProfile.name || allProfiles[idx].name,
          avatar: myProfile.avatar || allProfiles[idx].avatar,
          mapsCleared: Math.max(allProfiles[idx].mapsCleared || 0, myProfile.mapsCleared || 0),
          partiesWon: Math.max(allProfiles[idx].partiesWon || 0, myProfile.partiesWon || 0),
        };
      }
    }

    for (const prof of allProfiles) {
      if (prof.isPublic === false && prof.id !== myProfile.id) continue;
      const entry = ensureEntry(prof.id, prof.name, prof.avatar);
      if (!entry) continue;
      entry.mapsClearedCount = Math.max(entry.mapsClearedCount, prof.mapsCleared || 0);
      entry.partyWinsCount = Math.max(entry.partyWinsCount, prof.partiesWon || 0);
    }

    // 2. Count Maps Made, Map Likes, and World Records Held
    for (const mapItem of mapsResult) {
      // Creator maps count (skip built-in tutorial/starter maps)
      if (!isGenericId(mapItem.authorId) || !isSystemCreatorName(mapItem.authorName)) {
        const creator = ensureEntry(mapItem.authorId, mapItem.authorName);
        if (creator) {
          const mapKey = keyById.get(creator.playerId) || creator.playerId;
          const seen = getSeenSet(seenMapsPerKey, mapKey);
          if (!seen.has(mapItem.id)) {
            seen.add(mapItem.id);
            creator.mapsMadeCount += 1;
            creator.totalLikesCount += Math.max(0, Number(mapItem.likesCount || 0));
          }
        }
      }

      // Active World Record credit (includes records set on built-in maps too)
      if (
        mapItem.verified &&
        typeof mapItem.worldRecordTimeMs === 'number' &&
        mapItem.worldRecordTimeMs > 0 &&
        (!isGenericId(mapItem.worldRecordHolderId) ||
          !isSystemCreatorName(mapItem.worldRecordHolderName))
      ) {
        const holder = ensureEntry(
          mapItem.worldRecordHolderId,
          mapItem.worldRecordHolderName || 'Player'
        );
        if (holder) {
          const holderKey = keyById.get(holder.playerId) || holder.playerId;
          const seenWr = getSeenSet(seenWrMapsPerKey, holderKey);
          if (!seenWr.has(mapItem.id)) {
            seenWr.add(mapItem.id);
            holder.worldRecordsCount += 1;
            holder.worldRecordMaps.push({
              id: mapItem.id,
              title: mapItem.title || 'Untitled Map',
              timeMs: mapItem.worldRecordTimeMs,
            });
            if (
              holder.bestWorldRecordMs === undefined ||
              mapItem.worldRecordTimeMs < holder.bestWorldRecordMs
            ) {
              holder.bestWorldRecordMs = mapItem.worldRecordTimeMs;
            }
          }
        }
      }

      // Pet World Record credit
      if (
        mapItem.verified &&
        typeof mapItem.petWorldRecordTimeMs === 'number' &&
        mapItem.petWorldRecordTimeMs > 0 &&
        (!isGenericId(mapItem.petWorldRecordHolderId) ||
          !isSystemCreatorName(mapItem.petWorldRecordHolderName))
      ) {
        const petHolder = ensureEntry(
          mapItem.petWorldRecordHolderId,
          mapItem.petWorldRecordHolderName || 'Player'
        );
        if (petHolder) {
          const petHolderKey = keyById.get(petHolder.playerId) || petHolder.playerId;
          const seenPetWr = getSeenSet(seenWrMapsPerKey, `pet:${petHolderKey}`);
          if (!seenPetWr.has(mapItem.id)) {
            seenPetWr.add(mapItem.id);
            petHolder.petWorldRecordsCount = (petHolder.petWorldRecordsCount || 0) + 1;
            if (!petHolder.petWorldRecordMaps) {
              petHolder.petWorldRecordMaps = [];
            }
            petHolder.petWorldRecordMaps.push({
              id: mapItem.id,
              title: mapItem.title || 'Untitled Map',
              timeMs: mapItem.petWorldRecordTimeMs,
              ...(mapItem.petWorldRecordPetsLabel
                ? { petsLabel: mapItem.petWorldRecordPetsLabel }
                : {}),
            });
            if (
              petHolder.bestPetWorldRecordMs === undefined ||
              mapItem.petWorldRecordTimeMs < petHolder.bestPetWorldRecordMs
            ) {
              petHolder.bestPetWorldRecordMs = mapItem.petWorldRecordTimeMs;
            }
          }
        }
      }
    }

    // 3. Count Worlds Made & World Likes
    for (const worldItem of worldsResult) {
      if (isGenericId(worldItem.authorId) && isSystemCreatorName(worldItem.authorName)) {
        continue;
      }
      const creator = ensureEntry(worldItem.authorId, worldItem.authorName);
      if (!creator) continue;
      const creatorKey = keyById.get(creator.playerId) || creator.playerId;
      const seen = getSeenSet(seenWorldsPerKey, creatorKey);
      if (!seen.has(worldItem.id)) {
        seen.add(worldItem.id);
        creator.worldsMadeCount += 1;
        creator.totalLikesCount += Math.max(0, Number(worldItem.likesCount || 0));
      }
    }

    // 4. Count Community Add-ons Made (skip built-in official seasonal packs)
    for (const addon of addonsResult) {
      if (addon.id.startsWith('builtin_') || addon.authorId === 'builtin') {
        continue;
      }
      const creator = ensureEntry(addon.authorId, addon.authorName);
      if (!creator) continue;
      const creatorKey = keyById.get(creator.playerId) || creator.playerId;
      const seen = getSeenSet(seenAddonsPerKey, creatorKey);
      if (!seen.has(addon.id)) {
        seen.add(addon.id);
        creator.addonsMadeCount += 1;
        creator.totalLikesCount += Math.max(0, Number(addon.likesCount || 0));
      }
    }

    // 5. Count Community Plugins Made (merged with local plugins)
    const pluginPool = new Map(pluginsResult.map((p) => [p.id, p]));
    for (const localP of getYourPlugins()) {
      if (!pluginPool.has(localP.id)) {
        pluginPool.set(localP.id, localP);
      }
    }
    for (const plugin of pluginPool.values()) {
      const creator = ensureEntry(plugin.authorId, plugin.authorName);
      if (!creator) continue;
      const creatorKey = keyById.get(creator.playerId) || creator.playerId;
      const seen = getSeenSet(seenPluginsPerKey, creatorKey);
      if (!seen.has(plugin.id)) {
        seen.add(plugin.id);
        creator.pluginsMadeCount += 1;
        creator.addonsMadeCount += 1;
        creator.totalLikesCount += Math.max(0, Number(plugin.likesCount || 0));
      }
    }

    const list = Array.from(entriesByKey.values()).map((entry) => ({
      ...entry,
      worldRecordMaps: [...entry.worldRecordMaps].sort((a, b) => a.timeMs - b.timeMs),
      petWorldRecordMaps: [...(entry.petWorldRecordMaps || [])].sort((a, b) => a.timeMs - b.timeMs),
    }));

    cachedEntries = list;
    cachedAt = Date.now();
    return list;
  };

  inFlightPromise = run().finally(() => {
    inFlightPromise = null;
  });

  return inFlightPromise;
}

export function getLeaderboardScore(
  entry: LeaderboardEntry,
  category: LeaderboardCategory
): number {
  switch (category) {
    case 'worldRecords':
      return entry.worldRecordsCount;
    case 'petWorldRecords':
      return entry.petWorldRecordsCount || 0;
    case 'mapsMade':
      return entry.mapsMadeCount;
    case 'worldsMade':
      return entry.worldsMadeCount;
    case 'addonsMade':
      return entry.addonsMadeCount;
    case 'mapsCleared':
      return entry.mapsClearedCount;
    case 'totalLikes':
      return entry.totalLikesCount;
  }
}

export function sortLeaderboardEntries(
  entries: LeaderboardEntry[],
  category: LeaderboardCategory
): LeaderboardEntry[] {
  return entries
    .filter((entry) => getLeaderboardScore(entry, category) > 0)
    .sort((a, b) => {
      const diff = getLeaderboardScore(b, category) - getLeaderboardScore(a, category);
      if (diff !== 0) return diff;

      if (category === 'worldRecords') {
        const aTime = a.bestWorldRecordMs ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.bestWorldRecordMs ?? Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
      }

      if (category === 'petWorldRecords') {
        const aTime = a.bestPetWorldRecordMs ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.bestPetWorldRecordMs ?? Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
      }

      const likeDiff = b.totalLikesCount - a.totalLikesCount;
      if (likeDiff !== 0) return likeDiff;

      const mapDiff = b.mapsMadeCount - a.mapsMadeCount;
      if (mapDiff !== 0) return mapDiff;

      return a.name.localeCompare(b.name);
    });
}
