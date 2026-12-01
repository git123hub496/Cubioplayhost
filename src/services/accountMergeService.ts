import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  AvatarConfig,
  GameMap,
  GameWorld,
  OwnedPetInstance,
  PlayerPetWallet,
  PlayerProfile,
  PublishedAddon,
  PublishedPlugin,
  SoundEditorTrack,
} from '../types';
import {
  hashPassword,
  normalizeAccountId,
  resolveAccountRecord,
  saveStoredAuthSession,
} from './authService';
import {
  invalidateMapsCloudCache,
  syncUserOwnedMapsFromCloud,
} from './mapStorage';
import { invalidatePluginsCloudCache } from './pluginService';
import { invalidateLeaderboardCache } from './leaderboardService';
import { attachLocalSkinToAvatar, stripLocalSkinFromAvatar } from './avatarStyle';

export interface MergeProgressUpdate {
  percent: number;
  step: string;
  detail?: string;
}

export interface MergeSummary {
  primaryUsername: string;
  secondaryUsername: string;
  mapsTransferred: number;
  collabMapsTransferred: number;
  worldRecordsTransferred: number;
  worldsTransferred: number;
  addonsTransferred: number;
  pluginsTransferred: number;
  soundTracksTransferred: number;
  survivalServersTransferred: number;
  chatRoomsUpdated: number;
  giftsTransferred: number;
  coinsTransferred: number;
  petsTransferred: number;
  heartsTransferred: number;
  cosmeticsTransferred: number;
}

export interface MergeAccountsResult {
  success: boolean;
  error?: string;
  summary?: MergeSummary;
  profile?: PlayerProfile;
}

interface ParsedWalletFields {
  coins: number;
  ownedPets: OwnedPetInstance[];
  equippedPetIds: string[];
  starterClaimedIds: string[];
  starterChoiceCompleted: boolean;
  unlockedCosmetics: string[];
  dailyStreak: number;
  lastDailyRewardDay: string;
  lastDailyRewardAt: string;
}

function safeParseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    } catch {}
  }
  return [];
}

function readLocalWalletSnapshot(profileId: string): Partial<PlayerPetWallet> | null {
  try {
    const raw = localStorage.getItem(`cag_pet_wallet_v1_${profileId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function extractWalletFromSources(
  profileData: Record<string, any> | undefined,
  legacyWalletData: Record<string, any> | undefined,
  localWallet: Partial<PlayerPetWallet> | null
): ParsedWalletFields {
  let legacyObj: Record<string, any> = {};
  if (legacyWalletData) {
    if (typeof legacyWalletData.walletJson === 'string' && legacyWalletData.walletJson) {
      try {
        legacyObj = JSON.parse(legacyWalletData.walletJson);
      } catch {}
    } else {
      legacyObj = legacyWalletData;
    }
  }

  const cloudCoins = Math.max(
    0,
    Math.floor(Number(profileData?.coins || 0)),
    Math.floor(Number(legacyObj?.coins || 0))
  );
  const localCoins = Math.max(0, Math.floor(Number(localWallet?.coins || 0)));

  const cloudPets = safeParseJsonArray<OwnedPetInstance>(profileData?.petsJson);
  const legacyPets = safeParseJsonArray<OwnedPetInstance>(legacyObj?.ownedPets);
  const localPets = Array.isArray(localWallet?.ownedPets) ? localWallet.ownedPets : [];

  const petsById = new Map<string, OwnedPetInstance>();
  [...cloudPets, ...legacyPets, ...localPets].forEach((p, idx) => {
    if (!p || typeof p.petId !== 'string') return;
    const id = String(p.instanceId || `legacy_${idx}_${p.petId}`);
    if (!petsById.has(id)) {
      petsById.set(id, { ...p, instanceId: id });
    }
  });

  const cloudEquipped = safeParseJsonArray<string>(profileData?.equippedPetIdsJson).map(String);
  const legacyEquipped = safeParseJsonArray<string>(legacyObj?.equippedPetIds).map(String);
  const localEquipped = Array.isArray(localWallet?.equippedPetIds)
    ? localWallet.equippedPetIds.map(String)
    : [];
  const equippedPetIds = Array.from(
    new Set(localEquipped.length > 0 ? localEquipped : [...cloudEquipped, ...legacyEquipped])
  ).filter((id) => petsById.has(id));

  const starterClaimedIds = Array.from(
    new Set([
      ...safeParseJsonArray<string>(profileData?.starterClaimedIdsJson).map(String),
      ...safeParseJsonArray<string>(legacyObj?.starterClaimedIds).map(String),
      ...(Array.isArray(localWallet?.starterClaimedIds)
        ? localWallet.starterClaimedIds.map(String)
        : []),
    ])
  ).filter(Boolean);

  const unlockedCosmetics = Array.from(
    new Set([
      ...safeParseJsonArray<string>(profileData?.unlockedCosmeticsJson).map(String),
      ...safeParseJsonArray<string>(legacyObj?.unlockedCosmeticKeys).map(String),
      ...safeParseJsonArray<string>(legacyObj?.unlockedCosmetics).map(String),
      ...(Array.isArray(localWallet?.unlockedCosmetics)
        ? localWallet.unlockedCosmetics.map(String)
        : []),
    ])
  ).filter(Boolean);

  return {
    coins: Math.max(cloudCoins, localCoins),
    ownedPets: Array.from(petsById.values()),
    equippedPetIds,
    starterClaimedIds,
    starterChoiceCompleted: Boolean(
      profileData?.starterChoiceCompleted ||
        legacyObj?.starterChoiceCompleted ||
        localWallet?.starterChoiceCompleted
    ),
    unlockedCosmetics,
    dailyStreak: Math.max(
      0,
      Number(profileData?.dailyStreak || 0),
      Number(legacyObj?.dailyStreak || 0),
      Number(localWallet?.dailyStreak || 0)
    ),
    lastDailyRewardDay: String(
      profileData?.lastDailyRewardDay ||
        legacyObj?.lastDailyRewardDay ||
        localWallet?.lastDailyRewardDay ||
        ''
    ),
    lastDailyRewardAt: String(
      profileData?.lastDailyRewardAt ||
        legacyObj?.lastDailyRewardAt ||
        localWallet?.lastDailyRewardAt ||
        ''
    ),
  };
}

function matchesAccountOwner(
  docAuthorId: unknown,
  docAuthorName: unknown,
  accountProfileId: string,
  accountNamesLower: Set<string>
): boolean {
  const aid = String(docAuthorId || '').trim();
  const aname = String(docAuthorName || '').trim().toLowerCase();
  if (aid && aid === accountProfileId) return true;
  if (aname && accountNamesLower.has(aname)) return true;
  return false;
}

async function runInBatches<T>(
  items: T[],
  batchSize: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    await Promise.all(chunk.map((item) => fn(item).catch(() => {})));
  }
}

export async function mergeUserAccounts(params: {
  primaryUsername: string;
  primaryPassword: string;
  secondaryUsername: string;
  secondaryPassword: string;
  onProgress?: (update: MergeProgressUpdate) => void;
}): Promise<MergeAccountsResult> {
  const pUser = params.primaryUsername.trim();
  const pPass = params.primaryPassword;
  const sUser = params.secondaryUsername.trim();
  const sPass = params.secondaryPassword;
  const report = (percent: number, step: string, detail?: string) => {
    params.onProgress?.({ percent, step, detail });
  };

  if (!pUser || !pPass) {
    return { success: false, error: 'Enter your main account username and password.' };
  }
  if (!sUser || !sPass) {
    return { success: false, error: 'Enter the other account username and password.' };
  }
  if (normalizeAccountId(pUser) === normalizeAccountId(sUser) || pUser.toLowerCase() === sUser.toLowerCase()) {
    return { success: false, error: 'Cannot merge an account into itself.' };
  }

  try {
    report(5, 'Verifying both accounts and passwords...');

    const [primaryAcc, secondaryAcc, primaryHash, secondaryHash] = await Promise.all([
      resolveAccountRecord(pUser),
      resolveAccountRecord(sUser),
      hashPassword(pPass),
      hashPassword(sPass),
    ]);

    if (!primaryAcc) {
      return { success: false, error: `Your account "${pUser}" was not found.` };
    }
    if (!secondaryAcc) {
      return { success: false, error: `Other account "${sUser}" was not found.` };
    }
    if (!primaryAcc.data.passwordHash) {
      return {
        success: false,
        error: `"${primaryAcc.data.username || pUser}" does not have a password set yet. Set a password first.`,
      };
    }
    if (!secondaryAcc.data.passwordHash) {
      return {
        success: false,
        error: `"${secondaryAcc.data.username || sUser}" does not have a password set yet. Set a password on that account first.`,
      };
    }
    if (primaryHash !== primaryAcc.data.passwordHash) {
      return { success: false, error: `Incorrect password for your account "${primaryAcc.data.username || pUser}".` };
    }
    if (secondaryHash !== secondaryAcc.data.passwordHash) {
      return { success: false, error: `Incorrect password for other account "${secondaryAcc.data.username || sUser}".` };
    }

    const targetId = primaryAcc.data.profileId;
    const targetName = primaryAcc.data.username || pUser;
    const sourceId = secondaryAcc.data.profileId;
    const sourceName = secondaryAcc.data.username || sUser;

    if (!targetId || !sourceId) {
      return { success: false, error: 'Missing linked profile IDs for one of the accounts.' };
    }
    if (targetId === sourceId) {
      return { success: false, error: 'Both logins point to the same profile ID.' };
    }

    const sourceNamesLower = new Set<string>(
      [sUser, sourceName].map((n) => n.trim().toLowerCase()).filter(Boolean)
    );
    const nowIso = new Date().toISOString();

    report(14, 'Loading profiles and wallets...', `${sourceName} into ${targetName}`);

    const [
      targetProfSnap,
      sourceProfSnap,
      targetLegacyWalletSnap,
      sourceLegacyWalletSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'profiles', targetId)),
      getDoc(doc(db, 'profiles', sourceId)),
      getDoc(doc(db, 'pet_wallets', targetId)).catch(() => null),
      getDoc(doc(db, 'pet_wallets', sourceId)).catch(() => null),
    ]);

    const targetProfData = targetProfSnap.exists() ? targetProfSnap.data() : undefined;
    const sourceProfData = sourceProfSnap.exists() ? sourceProfSnap.data() : undefined;

    let mapsTransferred = 0;
    let collabMapsTransferred = 0;
    let worldRecordsTransferred = 0;
    let worldsTransferred = 0;
    let addonsTransferred = 0;
    let pluginsTransferred = 0;
    let soundTracksTransferred = 0;
    let survivalServersTransferred = 0;
    let chatRoomsUpdated = 0;
    let giftsTransferred = 0;
    let heartsTransferred = 0;

    const transferredMapIds: string[] = [];

    // ---------------------------------------------------------
    // 1. Maps + Map Collab + World Records + Map Hearts
    // ---------------------------------------------------------
    report(22, 'Transferring maps, world records & map hearts...');
    const [mapsSnap, collabSnap] = await Promise.all([
      getDocs(collection(db, 'maps')),
      getDocs(collection(db, 'map_collab')).catch(() => null),
    ]);

    const mapUpdates: Array<{ id: string; patch: Record<string, any> }> = [];
    mapsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const patch: Record<string, any> = {};
      let changed = false;

      if (matchesAccountOwner(data.authorId, data.authorName, sourceId, sourceNamesLower)) {
        patch.authorId = targetId;
        patch.authorName = targetName;
        mapsTransferred++;
        transferredMapIds.push(docSnap.id);
        heartsTransferred += Math.max(0, Number(data.likesCount || 0));
        changed = true;
      }

      if (matchesAccountOwner(data.worldRecordHolderId, data.worldRecordHolderName, sourceId, sourceNamesLower)) {
        patch.worldRecordHolderId = targetId;
        patch.worldRecordHolderName = targetName;
        worldRecordsTransferred++;
        changed = true;
      }

      if (matchesAccountOwner(data.petWorldRecordHolderId, data.petWorldRecordHolderName, sourceId, sourceNamesLower)) {
        patch.petWorldRecordHolderId = targetId;
        patch.petWorldRecordHolderName = targetName;
        worldRecordsTransferred++;
        changed = true;
      }

      const rawCollabIds: string[] = Array.isArray(data.collaboratorIds)
        ? data.collaboratorIds.map(String)
        : [];
      if (rawCollabIds.includes(sourceId)) {
        patch.collaboratorIds = Array.from(
          new Set(rawCollabIds.map((id) => (id === sourceId ? targetId : id)))
        );
        try {
          const parsedCollabs = safeParseJsonArray<any>(data.collaboratorsJson);
          if (parsedCollabs.length > 0) {
            const seenCollab = new Set<string>();
            const nextCollabs: any[] = [];
            for (const c of parsedCollabs) {
              const cid = c?.id === sourceId ? targetId : String(c?.id || '');
              const cname = c?.id === sourceId ? targetName : String(c?.name || 'Creator');
              if (cid && !seenCollab.has(cid)) {
                seenCollab.add(cid);
                nextCollabs.push({ ...c, id: cid, name: cname });
              }
            }
            patch.collaboratorsJson = JSON.stringify(nextCollabs).slice(0, 16000);
          }
        } catch {}
        collabMapsTransferred++;
        if (!transferredMapIds.includes(docSnap.id)) transferredMapIds.push(docSnap.id);
        changed = true;
      }

      if (changed) {
        mapUpdates.push({ id: docSnap.id, patch });
      }
    });

    await runInBatches(mapUpdates, 15, async ({ id, patch }) => {
      await updateDoc(doc(db, 'maps', id), patch);
    });

    if (collabSnap) {
      const collabUpdates: Array<{ id: string; patch: Record<string, any> }> = [];
      collabSnap.forEach((docSnap) => {
        const data = docSnap.data();
        const patch: Record<string, any> = {};
        let changed = false;

        if (matchesAccountOwner(data.ownerId, data.ownerName, sourceId, sourceNamesLower)) {
          patch.ownerId = targetId;
          patch.ownerName = targetName;
          changed = true;
        }
        const rawCollabIds: string[] = Array.isArray(data.collaboratorIds)
          ? data.collaboratorIds.map(String)
          : [];
        if (rawCollabIds.includes(sourceId)) {
          patch.collaboratorIds = Array.from(
            new Set(rawCollabIds.map((id) => (id === sourceId ? targetId : id)))
          );
          try {
            const parsedCollabs = safeParseJsonArray<any>(data.collaboratorsJson);
            if (parsedCollabs.length > 0) {
              const seenCollab = new Set<string>();
              const nextCollabs: any[] = [];
              for (const c of parsedCollabs) {
                const cid = c?.id === sourceId ? targetId : String(c?.id || '');
                const cname = c?.id === sourceId ? targetName : String(c?.name || 'Creator');
                if (cid && !seenCollab.has(cid)) {
                  seenCollab.add(cid);
                  nextCollabs.push({ ...c, id: cid, name: cname });
                }
              }
              patch.collaboratorsJson = JSON.stringify(nextCollabs).slice(0, 16000);
            }
          } catch {}
          changed = true;
        }
        if (changed) collabUpdates.push({ id: docSnap.id, patch });
      });

      await runInBatches(collabUpdates, 15, async ({ id, patch }) => {
        await updateDoc(doc(db, 'map_collab', id), patch);
      });
    }

    // Update ownedMapIds on target account records
    const sourceOwnedIds = new Set<string>(transferredMapIds);
    safeParseJsonArray<string>(secondaryAcc.data.ownedMapIds).forEach((id) => {
      if (id) sourceOwnedIds.add(String(id));
    });
    if (sourceOwnedIds.size > 0) {
      const allTransferredIds = Array.from(sourceOwnedIds);
      const targetUserDocId = normalizeAccountId(targetName);
      await Promise.all([
        setDoc(
          doc(db, 'accounts', targetId),
          { ownedMapIds: arrayUnion(...allTransferredIds), updatedAt: nowIso },
          { merge: true }
        ).catch(() => {}),
        targetUserDocId !== targetId
          ? setDoc(
              doc(db, 'accounts', targetUserDocId),
              { ownedMapIds: arrayUnion(...allTransferredIds), updatedAt: nowIso },
              { merge: true }
            ).catch(() => {})
          : Promise.resolve(),
      ]);
    }

    // Update local saved maps if present on this device
    try {
      const rawLocalMaps = localStorage.getItem('cag_local_saved_maps');
      if (rawLocalMaps) {
        const localMaps: GameMap[] = JSON.parse(rawLocalMaps);
        if (Array.isArray(localMaps)) {
          let localChanged = false;
          const updatedLocal = localMaps.map((m) => {
            let next = m;
            if (matchesAccountOwner(m.authorId, m.authorName, sourceId, sourceNamesLower)) {
              next = { ...next, authorId: targetId, authorName: targetName };
              localChanged = true;
            }
            if (
              matchesAccountOwner(
                m.worldRecordHolderId,
                m.worldRecordHolderName,
                sourceId,
                sourceNamesLower
              )
            ) {
              next = {
                ...next,
                worldRecordHolderId: targetId,
                worldRecordHolderName: targetName,
              };
              localChanged = true;
            }
            if (
              matchesAccountOwner(
                m.petWorldRecordHolderId,
                m.petWorldRecordHolderName,
                sourceId,
                sourceNamesLower
              )
            ) {
              next = {
                ...next,
                petWorldRecordHolderId: targetId,
                petWorldRecordHolderName: targetName,
              };
              localChanged = true;
            }
            return next;
          });
          if (localChanged) {
            localStorage.setItem('cag_local_saved_maps', JSON.stringify(updatedLocal));
          }
        }
      }
    } catch {}

    // ---------------------------------------------------------
    // 2. Worlds + World Hearts
    // ---------------------------------------------------------
    report(40, 'Transferring worlds & world hearts...');
    const worldsSnap = await getDocs(collection(db, 'worlds'));
    const worldUpdates: string[] = [];
    worldsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (matchesAccountOwner(data.authorId, data.authorName, sourceId, sourceNamesLower)) {
        worldUpdates.push(docSnap.id);
        worldsTransferred++;
        heartsTransferred += Math.max(0, Number(data.likesCount || 0));
      }
    });
    await runInBatches(worldUpdates, 15, async (id) => {
      await updateDoc(doc(db, 'worlds', id), {
        authorId: targetId,
        authorName: targetName,
        updatedAt: nowIso,
      });
    });

    try {
      const rawWorlds = localStorage.getItem('cag_local_worlds');
      if (rawWorlds) {
        const list: GameWorld[] = JSON.parse(rawWorlds);
        if (Array.isArray(list)) {
          const updated = list.map((w) =>
            matchesAccountOwner(w.authorId, w.authorName, sourceId, sourceNamesLower)
              ? { ...w, authorId: targetId, authorName: targetName, updatedAt: nowIso }
              : w
          );
          localStorage.setItem('cag_local_worlds', JSON.stringify(updated));
        }
      }
    } catch {}

    // ---------------------------------------------------------
    // 3. Add-ons, Plugins & Sound Tracks + Hearts
    // ---------------------------------------------------------
    report(56, 'Transferring add-ons, plugins & sound tracks...');
    const [addonsSnap, pluginsSnap, soundsSnap] = await Promise.all([
      getDocs(collection(db, 'addons')),
      getDocs(collection(db, 'plugins')),
      getDocs(collection(db, 'sound_tracks')),
    ]);

    const addonUpdateIds: string[] = [];
    addonsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (matchesAccountOwner(data.authorId, data.authorName, sourceId, sourceNamesLower)) {
        addonUpdateIds.push(docSnap.id);
        addonsTransferred++;
        heartsTransferred += Math.max(0, Number(data.likesCount || 0));
      }
    });

    const pluginUpdateIds: string[] = [];
    pluginsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (matchesAccountOwner(data.authorId, data.authorName, sourceId, sourceNamesLower)) {
        pluginUpdateIds.push(docSnap.id);
        pluginsTransferred++;
        heartsTransferred += Math.max(0, Number(data.likesCount || 0));
      }
    });

    const soundUpdates: Array<{ id: string; trackJson?: string }> = [];
    soundsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (matchesAccountOwner(data.authorId, data.authorName, sourceId, sourceNamesLower)) {
        let nextTrackJson = typeof data.trackJson === 'string' ? data.trackJson : undefined;
        if (nextTrackJson) {
          try {
            const parsed = JSON.parse(nextTrackJson);
            parsed.authorId = targetId;
            parsed.authorName = targetName;
            nextTrackJson = JSON.stringify(parsed);
          } catch {}
        }
        soundUpdates.push({ id: docSnap.id, trackJson: nextTrackJson });
        soundTracksTransferred++;
      }
    });

    await Promise.all([
      runInBatches(addonUpdateIds, 15, async (id) => {
        await updateDoc(doc(db, 'addons', id), {
          authorId: targetId,
          authorName: targetName,
          updatedAt: nowIso,
        });
      }),
      runInBatches(pluginUpdateIds, 15, async (id) => {
        await updateDoc(doc(db, 'plugins', id), {
          authorId: targetId,
          authorName: targetName,
          updatedAt: nowIso,
        });
      }),
      runInBatches(soundUpdates, 15, async ({ id, trackJson }) => {
        await updateDoc(doc(db, 'sound_tracks', id), {
          authorId: targetId,
          authorName: targetName,
          ...(trackJson ? { trackJson } : {}),
          updatedAt: nowIso,
        });
      }),
    ]);

    try {
      const rawAddons = localStorage.getItem('cag_installed_addons_data');
      if (rawAddons) {
        const list: PublishedAddon[] = JSON.parse(rawAddons);
        if (Array.isArray(list)) {
          localStorage.setItem(
            'cag_installed_addons_data',
            JSON.stringify(
              list.map((a) =>
                matchesAccountOwner(a.authorId, a.authorName, sourceId, sourceNamesLower)
                  ? { ...a, authorId: targetId, authorName: targetName }
                  : a
              )
            )
          );
        }
      }
      for (const pKey of ['cag_local_plugins_data', 'cag_installed_plugins_data']) {
        const rawPlugins = localStorage.getItem(pKey);
        if (rawPlugins) {
          const list: PublishedPlugin[] = JSON.parse(rawPlugins);
          if (Array.isArray(list)) {
            localStorage.setItem(
              pKey,
              JSON.stringify(
                list.map((p) =>
                  matchesAccountOwner(p.authorId, p.authorName, sourceId, sourceNamesLower)
                    ? { ...p, authorId: targetId, authorName: targetName }
                    : p
                )
              )
            );
          }
        }
      }
      const rawTracks = localStorage.getItem('cag_sound_editor_tracks');
      if (rawTracks) {
        const list: SoundEditorTrack[] = JSON.parse(rawTracks);
        if (Array.isArray(list)) {
          localStorage.setItem(
            'cag_sound_editor_tracks',
            JSON.stringify(
              list.map((t) =>
                matchesAccountOwner(t.authorId, t.authorName, sourceId, sourceNamesLower)
                  ? { ...t, authorId: targetId, authorName: targetName }
                  : t
              )
            )
          );
        }
      }
    } catch {}

    // ---------------------------------------------------------
    // 4. Survival Servers, Chat Rooms & Pending Gifts
    // ---------------------------------------------------------
    report(70, 'Transferring survival worlds, chats & gifts...');
    const [survivalSnap, chatSnap, giftsByIdSnap] = await Promise.all([
      getDocs(collection(db, 'survival_servers')).catch(() => null),
      getDocs(collection(db, 'chat_rooms')).catch(() => null),
      getDocs(query(collection(db, 'gifts'), where('toUserId', '==', sourceId))).catch(() => null),
    ]);

    if (survivalSnap) {
      const serverIds: string[] = [];
      survivalSnap.forEach((docSnap) => {
        const data = docSnap.data();
        if (matchesAccountOwner(data.ownerId, data.ownerName, sourceId, sourceNamesLower)) {
          serverIds.push(docSnap.id);
          survivalServersTransferred++;
        }
      });
      await runInBatches(serverIds, 12, async (id) => {
        await updateDoc(doc(db, 'survival_servers', id), {
          ownerId: targetId,
          ownerName: targetName,
          updatedAt: nowIso,
        });
      });
    }

    try {
      const rawServers = localStorage.getItem('cag_survival_servers');
      if (rawServers) {
        const list = JSON.parse(rawServers);
        if (Array.isArray(list)) {
          localStorage.setItem(
            'cag_survival_servers',
            JSON.stringify(
              list.map((s: any) =>
                matchesAccountOwner(s?.ownerId, s?.ownerName, sourceId, sourceNamesLower)
                  ? { ...s, ownerId: targetId, ownerName: targetName }
                  : s
              )
            )
          );
        }
      }
    } catch {}

    if (chatSnap) {
      const chatUpdates: Array<{ id: string; patch: Record<string, any> }> = [];
      chatSnap.forEach((docSnap) => {
        const data = docSnap.data();
        const mIds: string[] = Array.isArray(data.memberIds) ? data.memberIds.map(String) : [];
        const mNames: string[] = Array.isArray(data.memberNames)
          ? data.memberNames.map(String)
          : [];
        const hasSourceId = mIds.includes(sourceId);
        const hasSourceCreator = data.createdById === sourceId;
        const hasSourceName = mNames.some((n) => sourceNamesLower.has(n.trim().toLowerCase()));

        if (hasSourceId || hasSourceCreator || hasSourceName) {
          const nextMemberIds = Array.from(
            new Set(mIds.map((id) => (id === sourceId ? targetId : id)).concat(targetId))
          );
          const nextMemberNames = Array.from(
            new Set(
              mNames.map((n) => (sourceNamesLower.has(n.trim().toLowerCase()) ? targetName : n))
            )
          );
          if (!nextMemberNames.some((n) => n.toLowerCase() === targetName.toLowerCase())) {
            nextMemberNames.push(targetName);
          }
          chatUpdates.push({
            id: docSnap.id,
            patch: {
              memberIds: nextMemberIds,
              memberNames: nextMemberNames,
              ...(hasSourceCreator ? { createdById: targetId, createdByName: targetName } : {}),
              updatedAt: nowIso,
            },
          });
          chatRoomsUpdated++;
        }
      });
      await runInBatches(chatUpdates, 12, async ({ id, patch }) => {
        await updateDoc(doc(db, 'chat_rooms', id), patch);
      });
    }

    const giftDocIds = new Set<string>();
    if (giftsByIdSnap) {
      giftsByIdSnap.forEach((d) => {
        if (!d.data()?.claimed) giftDocIds.add(d.id);
      });
    }
    for (const sLower of sourceNamesLower) {
      try {
        const gByName = await getDocs(
          query(collection(db, 'gifts'), where('toUsernameLower', '==', sLower))
        );
        gByName.forEach((d) => {
          if (!d.data()?.claimed) giftDocIds.add(d.id);
        });
      } catch {}
    }
    if (giftDocIds.size > 0) {
      giftsTransferred = giftDocIds.size;
      await runInBatches(Array.from(giftDocIds), 12, async (id) => {
        await updateDoc(doc(db, 'gifts', id), {
          toUserId: targetId,
          toUsername: targetName,
          toUsernameLower: targetName.toLowerCase(),
        });
      });
    }

    // ---------------------------------------------------------
    // 5. Coins, Pets, Cosmetics, Hearts & Profile Stats
    // ---------------------------------------------------------
    report(84, 'Merging coins, pets, cosmetics & hearts...');

    const targetWallet = extractWalletFromSources(
      targetProfData,
      targetLegacyWalletSnap?.exists() ? targetLegacyWalletSnap.data() : undefined,
      readLocalWalletSnapshot(targetId)
    );
    const sourceWallet = extractWalletFromSources(
      sourceProfData,
      sourceLegacyWalletSnap?.exists() ? sourceLegacyWalletSnap.data() : undefined,
      readLocalWalletSnapshot(sourceId)
    );

    const combinedCoins = targetWallet.coins + sourceWallet.coins;

    // Combine all pets from both accounts (re-mint instanceId only if it collides)
    const seenPetInstanceIds = new Set<string>(targetWallet.ownedPets.map((p) => p.instanceId));
    const combinedPets: OwnedPetInstance[] = [...targetWallet.ownedPets];
    let sourcePetsAdded = 0;

    sourceWallet.ownedPets.forEach((pet, idx) => {
      let nextInstanceId = pet.instanceId;
      if (!nextInstanceId || seenPetInstanceIds.has(nextInstanceId)) {
        nextInstanceId = `merged_${Date.now().toString(36)}_${idx}_${Math.random()
          .toString(36)
          .slice(2, 6)}`;
      }
      seenPetInstanceIds.add(nextInstanceId);
      combinedPets.push({
        ...pet,
        instanceId: nextInstanceId,
      });
      sourcePetsAdded++;
    });

    const combinedEquipped = [...targetWallet.equippedPetIds];
    if (combinedEquipped.length < 2 && sourceWallet.equippedPetIds.length > 0) {
      for (const oldEqId of sourceWallet.equippedPetIds) {
        if (combinedEquipped.length >= 2) break;
        const match = combinedPets.find((p) => p.instanceId === oldEqId);
        if (match && !combinedEquipped.includes(match.instanceId)) {
          combinedEquipped.push(match.instanceId);
        }
      }
    }

    const targetCosmeticsSet = new Set(targetWallet.unlockedCosmetics);
    const newlyAddedCosmetics = sourceWallet.unlockedCosmetics.filter(
      (c) => !targetCosmeticsSet.has(c)
    );
    const combinedCosmetics = Array.from(
      new Set([...targetWallet.unlockedCosmetics, ...sourceWallet.unlockedCosmetics])
    );

    const combinedStarterClaimed = Array.from(
      new Set([...targetWallet.starterClaimedIds, ...sourceWallet.starterClaimedIds])
    );

    const combinedDailyStreak = Math.max(targetWallet.dailyStreak, sourceWallet.dailyStreak);

    // Combine profile stats & hearts
    const mergedMapsCleared =
      Number(targetProfData?.mapsCleared || 0) + Number(sourceProfData?.mapsCleared || 0);
    const mergedMapsCreated =
      Number(targetProfData?.mapsCreated || 0) + Number(sourceProfData?.mapsCreated || 0);
    const mergedPartiesPlayed =
      Number(targetProfData?.partiesPlayed || 0) + Number(sourceProfData?.partiesPlayed || 0);
    const mergedPartiesWon =
      Number(targetProfData?.partiesWon || 0) + Number(sourceProfData?.partiesWon || 0);
    const mergedAddonsCreated =
      Number(targetProfData?.addonsCreated || 0) + Number(sourceProfData?.addonsCreated || 0);

    // Account-level hearts field if present + all hearts on transferred creations
    const sourceProfileHearts = Math.max(
      0,
      Number(sourceProfData?.hearts || 0),
      Number(sourceProfData?.totalLikesCount || 0)
    );
    const targetProfileHearts = Math.max(
      0,
      Number(targetProfData?.hearts || 0),
      Number(targetProfData?.totalLikesCount || 0)
    );
    const totalHeartsBroughtOver = heartsTransferred + sourceProfileHearts;
    const mergedProfileHearts = targetProfileHearts + totalHeartsBroughtOver;

    let targetAvatar: AvatarConfig = {
      name: targetName,
      color: '#ffffff',
      eyeStyle: 'normal',
      hat: 'none',
      trail: 'none',
    };
    try {
      if (targetProfData?.avatarJson) {
        targetAvatar = stripLocalSkinFromAvatar({
          ...targetAvatar,
          ...JSON.parse(targetProfData.avatarJson),
          name: targetName,
        });
      }
    } catch {}

    const mergedWallet: PlayerPetWallet = {
      coins: combinedCoins,
      ownedPets: combinedPets,
      equippedPetIds: combinedEquipped.slice(0, 2),
      lastDailyRewardDay: targetWallet.lastDailyRewardDay || sourceWallet.lastDailyRewardDay,
      lastDailyRewardAt: targetWallet.lastDailyRewardAt || sourceWallet.lastDailyRewardAt,
      dailyStreak: combinedDailyStreak,
      starterClaimedIds: combinedStarterClaimed,
      starterChoiceCompleted:
        targetWallet.starterChoiceCompleted || sourceWallet.starterChoiceCompleted,
      unlockedCosmetics: combinedCosmetics,
      updatedAt: nowIso,
    };

    const mergedProfile: PlayerProfile = {
      id: targetId,
      name: targetName,
      avatar: targetAvatar,
      isPublic: targetProfData?.isPublic !== undefined ? Boolean(targetProfData.isPublic) : true,
      mapsCleared: mergedMapsCleared,
      mapsCreated: mergedMapsCreated,
      partiesPlayed: mergedPartiesPlayed,
      partiesWon: mergedPartiesWon,
      addonsCreated: mergedAddonsCreated,
      updatedAt: nowIso,
    };

    report(93, 'Saving merged account & clearing old balance...');

    // Save merged target profile+wallet & zero out transferred wallet balance on secondary so coins/pets move cleanly
    await Promise.all([
      setDoc(
        doc(db, 'profiles', targetId),
        {
          id: targetId,
          name: targetName,
          nameLower: targetName.toLowerCase(),
          avatarJson: JSON.stringify(stripLocalSkinFromAvatar(targetAvatar)),
          isPublic: mergedProfile.isPublic,
          mapsCleared: mergedMapsCleared,
          mapsCreated: mergedMapsCreated,
          partiesPlayed: mergedPartiesPlayed,
          partiesWon: mergedPartiesWon,
          addonsCreated: mergedAddonsCreated,
          hearts: mergedProfileHearts,
          totalLikesCount: mergedProfileHearts,
          coins: mergedWallet.coins,
          petsJson: JSON.stringify(mergedWallet.ownedPets),
          equippedPetIdsJson: JSON.stringify(mergedWallet.equippedPetIds),
          lastDailyRewardDay: mergedWallet.lastDailyRewardDay,
          lastDailyRewardAt: mergedWallet.lastDailyRewardAt,
          dailyStreak: mergedWallet.dailyStreak,
          starterClaimedIdsJson: JSON.stringify(mergedWallet.starterClaimedIds),
          starterChoiceCompleted: mergedWallet.starterChoiceCompleted,
          unlockedCosmeticsJson: JSON.stringify(mergedWallet.unlockedCosmetics),
          updatedAt: nowIso,
        },
        { merge: true }
      ),
      setDoc(
        doc(db, 'profiles', sourceId),
        {
          coins: 0,
          petsJson: '[]',
          equippedPetIdsJson: '[]',
          unlockedCosmeticsJson: '[]',
          starterClaimedIdsJson: '[]',
          hearts: 0,
          totalLikesCount: 0,
          mapsCleared: 0,
          mapsCreated: 0,
          partiesPlayed: 0,
          partiesWon: 0,
          addonsCreated: 0,
          mergedIntoProfileId: targetId,
          mergedIntoUsername: targetName,
          mergedAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      ),
      sourceLegacyWalletSnap?.exists()
        ? setDoc(
            doc(db, 'pet_wallets', sourceId),
            {
              coins: 0,
              walletJson: JSON.stringify({ coins: 0, ownedPets: [], equippedPetIds: [] }),
              updatedAt: nowIso,
            },
            { merge: true }
          ).catch(() => {})
        : Promise.resolve(),
    ]);

    // Persist local merged session as the primary account
    try {
      const localTargetAvatar = attachLocalSkinToAvatar(targetAvatar);
      localStorage.setItem('cag_party_player_id', targetId);
      localStorage.setItem('cag_my_creator_id', targetId);
      localStorage.setItem('cag_player_profile', JSON.stringify({ ...mergedProfile, avatar: localTargetAvatar }));
      localStorage.setItem('cag_player_avatar', JSON.stringify(localTargetAvatar));
      localStorage.setItem(`cag_pet_wallet_v1_${targetId}`, JSON.stringify(mergedWallet));
      localStorage.removeItem(`cag_pet_wallet_v1_${sourceId}`);
    } catch {}

    saveStoredAuthSession({
      username: targetName,
      profileId: targetId,
      hasPassword: true,
      authenticated: true,
      authProvider: primaryAcc.data.provider,
    });

    invalidateMapsCloudCache();
    invalidatePluginsCloudCache();
    invalidateLeaderboardCache();

    await syncUserOwnedMapsFromCloud(targetId, targetName).catch(() => []);

    window.dispatchEvent(new CustomEvent('cag_wallet_update'));
    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    window.dispatchEvent(new CustomEvent('cag_maps_updated'));

    report(100, 'Merge complete!');

    return {
      success: true,
      profile: mergedProfile,
      summary: {
        primaryUsername: targetName,
        secondaryUsername: sourceName,
        mapsTransferred,
        collabMapsTransferred,
        worldRecordsTransferred,
        worldsTransferred,
        addonsTransferred,
        pluginsTransferred,
        soundTracksTransferred,
        survivalServersTransferred,
        chatRoomsUpdated,
        giftsTransferred,
        coinsTransferred: sourceWallet.coins,
        petsTransferred: sourcePetsAdded,
        heartsTransferred: totalHeartsBroughtOver,
        cosmeticsTransferred: newlyAddedCosmetics.length,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Account merge failed. Please try again.',
    };
  }
}
