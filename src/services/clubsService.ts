import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig, GameMap, LevelElement } from '../types';
import { getCurrentUsername, getMyCreatorId } from './mapStorage';

export interface ClubColorOption {
  id: string;
  label: string;
  hex: string;
  badgeClass: string;
}

export const CLUB_COLORS: ClubColorOption[] = [
  { id: 'sky', label: 'Sky', hex: '#0ea5e9', badgeClass: 'bg-sky-500 text-white' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981', badgeClass: 'bg-emerald-500 text-white' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b', badgeClass: 'bg-amber-500 text-white' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e', badgeClass: 'bg-rose-500 text-white' },
  { id: 'violet', label: 'Violet', hex: '#8b5cf6', badgeClass: 'bg-violet-500 text-white' },
  { id: 'indigo', label: 'Indigo', hex: '#6366f1', badgeClass: 'bg-indigo-500 text-white' },
];

export const CLUB_MAX_MEMBERS = 40;
const MY_CLUBS_CACHE_KEY = 'cubio_my_club_ids_v1';

export interface Club {
  id: string;
  name: string;
  nameLower: string;
  tag: string;
  description: string;
  color: string;
  isPublic: boolean;
  inviteCode: string;
  ownerId: string;
  ownerName: string;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClubMember {
  id: string;
  clubId: string;
  playerId: string;
  name: string;
  avatarJson?: string;
  avatar?: AvatarConfig;
  role: 'owner' | 'member';
  joinedAt: string;
}

export interface ClubLevel {
  id: string;
  clubId: string;
  mapId: string;
  title: string;
  description: string;
  theme: string;
  difficulty: string;
  authorId: string;
  authorName: string;
  elementsJson: string;
  mapSnapshotJson?: string;
  sharedAt: string;
}

export interface ClubWeeklyScore {
  id: string;
  clubId: string;
  weekKey: string;
  playerId: string;
  playerName: string;
  avatarJson?: string;
  avatar?: AvatarConfig;
  coinsEarned: number;
  mapsCleared: number;
  bestDailyTimeMs?: number;
  updatedAt: string;
}

export interface CreateClubInput {
  name: string;
  tag: string;
  description: string;
  color: string;
  isPublic: boolean;
}

function safeParseAvatar(json?: string): AvatarConfig | undefined {
  if (!json) return undefined;
  try {
    return JSON.parse(json) as AvatarConfig;
  } catch {
    return undefined;
  }
}

function sanitizeId(raw: string, maxLen = 64): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_.:-]/g, '_');
  return (cleaned || 'id').slice(0, maxLen);
}

function getIdentity() {
  const playerId = sanitizeId(getMyCreatorId() || 'guest', 120);
  const playerName = (getCurrentUsername() || 'Player').trim().slice(0, 32) || 'Player';
  return { playerId, playerName };
}

export function getClubColorOption(colorId?: string): ClubColorOption {
  return CLUB_COLORS.find((c) => c.id === colorId) || CLUB_COLORS[0];
}

export function getCurrentWeekKey(date: Date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getCachedClubMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(MY_CLUBS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, string[]>;
  } catch {}
  return {};
}

export function getCachedMyClubIds(playerId?: string): string[] {
  const pid = sanitizeId(playerId || getMyCreatorId() || 'guest', 120);
  const map = getCachedClubMap();
  const list = map[pid];
  return Array.isArray(list) ? list.filter((id) => typeof id === 'string' && id.length > 0).slice(0, 25) : [];
}

function saveCachedMyClubIds(playerId: string, ids: string[]): void {
  try {
    const map = getCachedClubMap();
    map[playerId] = Array.from(new Set(ids)).slice(0, 25);
    localStorage.setItem(MY_CLUBS_CACHE_KEY, JSON.stringify(map));
  } catch {}
}

function addCachedClubId(playerId: string, clubId: string): void {
  const current = getCachedMyClubIds(playerId);
  if (!current.includes(clubId)) {
    saveCachedMyClubIds(playerId, [clubId, ...current]);
  }
}

function removeCachedClubId(playerId: string, clubId: string): void {
  const current = getCachedMyClubIds(playerId);
  saveCachedMyClubIds(
    playerId,
    current.filter((id) => id !== clubId)
  );
}

function serializeAvatar(avatar?: AvatarConfig): string {
  if (!avatar) return '';
  try {
    const json = JSON.stringify(avatar);
    return json.length <= 7500 ? json : '';
  } catch {
    return '';
  }
}

function mapDocToClub(data: Record<string, any>, id: string): Club {
  return {
    id: String(data.id || id),
    name: String(data.name || 'Club'),
    nameLower: String(data.nameLower || (data.name || 'club')).toLowerCase(),
    tag: String(data.tag || 'CLB').toUpperCase().slice(0, 5),
    description: String(data.description || ''),
    color: String(data.color || 'sky'),
    isPublic: Boolean(data.isPublic),
    inviteCode: String(data.inviteCode || ''),
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Host'),
    memberCount: Math.max(0, Number(data.memberCount || 0)),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
  };
}

export async function createClub(input: CreateClubInput, avatar?: AvatarConfig): Promise<Club> {
  const { playerId, playerName } = getIdentity();
  const name = input.name.trim().slice(0, 40);
  const tag = input.tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const description = input.description.trim().slice(0, 180);
  const color = getClubColorOption(input.color).id;

  if (name.length < 2) {
    throw new Error('Club name must be at least 2 characters.');
  }
  if (tag.length < 2) {
    throw new Error('Club tag must be 2 to 5 letters or numbers.');
  }

  const now = new Date().toISOString();
  const clubId = `club_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const inviteCode = generateInviteCode();

  const club: Club = {
    id: clubId,
    name,
    nameLower: name.toLowerCase(),
    tag,
    description,
    color,
    isPublic: Boolean(input.isPublic),
    inviteCode,
    ownerId: playerId,
    ownerName: playerName,
    memberCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  const member: Record<string, any> = {
    id: playerId,
    clubId,
    playerId,
    name: playerName,
    role: 'owner',
    joinedAt: now,
  };
  const avatarJson = serializeAvatar(avatar);
  if (avatarJson) member.avatarJson = avatarJson;

  try {
    await setDoc(doc(db, 'clubs', clubId), club);
    await setDoc(doc(db, 'clubs', clubId, 'members', playerId), member);
    addCachedClubId(playerId, clubId);
    return club;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `clubs/${clubId}`);
    throw err;
  }
}

export async function listPublicClubs(maxCount = 24): Promise<Club[]> {
  try {
    const q = query(collection(db, 'clubs'), where('isPublic', '==', true), limit(maxCount));
    const snap = await getDocs(q);
    const clubs = snap.docs.map((d) => mapDocToClub(d.data() as Record<string, any>, d.id));
    clubs.sort((a, b) => b.memberCount - a.memberCount || b.updatedAt.localeCompare(a.updatedAt));
    return clubs;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clubs');
    return [];
  }
}

export async function listMyClubs(): Promise<Club[]> {
  const { playerId } = getIdentity();
  const clubsById = new Map<string, Club>();

  // 1. Owned clubs (works across devices with zero cache)
  try {
    const ownerQuery = query(collection(db, 'clubs'), where('ownerId', '==', playerId), limit(15));
    const ownerSnap = await getDocs(ownerQuery);
    for (const d of ownerSnap.docs) {
      const club = mapDocToClub(d.data() as Record<string, any>, d.id);
      clubsById.set(club.id, club);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clubs');
  }

  // 2. Cached joined clubs verified against Firestore membership doc
  const cachedIds = getCachedMyClubIds(playerId);
  const validIds: string[] = Array.from(clubsById.keys());

  await Promise.all(
    cachedIds
      .filter((id) => !clubsById.has(id))
      .map(async (clubId) => {
        try {
          const [clubSnap, memberSnap] = await Promise.all([
            getDoc(doc(db, 'clubs', clubId)),
            getDoc(doc(db, 'clubs', clubId, 'members', playerId)),
          ]);
          if (clubSnap.exists() && memberSnap.exists()) {
            const club = mapDocToClub(clubSnap.data() as Record<string, any>, clubSnap.id);
            clubsById.set(club.id, club);
            validIds.push(club.id);
          }
        } catch {}
      })
  );

  saveCachedMyClubIds(playerId, validIds);
  return Array.from(clubsById.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function joinClubById(clubId: string, avatar?: AvatarConfig): Promise<Club> {
  const { playerId, playerName } = getIdentity();
  const safeClubId = sanitizeId(clubId, 64);
  const clubRef = doc(db, 'clubs', safeClubId);
  const memberRef = doc(db, 'clubs', safeClubId, 'members', playerId);

  try {
    const joinedClub = await runTransaction(db, async (tx) => {
      const clubSnap = await tx.get(clubRef);
      if (!clubSnap.exists()) {
        throw new Error('Club not found.');
      }
      const club = mapDocToClub(clubSnap.data() as Record<string, any>, clubSnap.id);
      const memberSnap = await tx.get(memberRef);
      if (memberSnap.exists()) {
        return club;
      }
      if (club.memberCount >= CLUB_MAX_MEMBERS) {
        throw new Error(`This club is full (${CLUB_MAX_MEMBERS} members max).`);
      }

      const now = new Date().toISOString();
      const memberData: Record<string, any> = {
        id: playerId,
        clubId: safeClubId,
        playerId,
        name: playerName,
        role: club.ownerId === playerId ? 'owner' : 'member',
        joinedAt: now,
      };
      const avatarJson = serializeAvatar(avatar);
      if (avatarJson) memberData.avatarJson = avatarJson;

      tx.set(memberRef, memberData);
      tx.update(clubRef, {
        memberCount: club.memberCount + 1,
        updatedAt: now,
      });

      return { ...club, memberCount: club.memberCount + 1, updatedAt: now };
    });

    addCachedClubId(playerId, safeClubId);
    return joinedClub;
  } catch (err) {
    if (err instanceof Error && /Club not found|full/.test(err.message)) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `clubs/${safeClubId}/members/${playerId}`);
    throw err;
  }
}

export async function joinClubByCode(rawCode: string, avatar?: AvatarConfig): Promise<Club> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    throw new Error('Enter a valid club invite code.');
  }

  try {
    const q = query(collection(db, 'clubs'), where('inviteCode', '==', code), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('No club matched that invite code.');
    }
    return await joinClubById(snap.docs[0].id, avatar);
  } catch (err) {
    if (err instanceof Error && /invite code|full|not found/i.test(err.message)) {
      throw err;
    }
    handleFirestoreError(err, OperationType.LIST, 'clubs');
    throw err;
  }
}

export async function leaveClub(clubId: string): Promise<void> {
  const { playerId } = getIdentity();
  const safeClubId = sanitizeId(clubId, 64);
  const clubRef = doc(db, 'clubs', safeClubId);
  const memberRef = doc(db, 'clubs', safeClubId, 'members', playerId);

  try {
    await runTransaction(db, async (tx) => {
      const clubSnap = await tx.get(clubRef);
      if (!clubSnap.exists()) return;
      const club = mapDocToClub(clubSnap.data() as Record<string, any>, clubSnap.id);
      if (club.ownerId === playerId && club.memberCount > 1) {
        throw new Error('Owners cannot leave while other members are in the club.');
      }
      const memberSnap = await tx.get(memberRef);
      if (memberSnap.exists()) {
        tx.delete(memberRef);
        tx.update(clubRef, {
          memberCount: Math.max(0, club.memberCount - 1),
          updatedAt: new Date().toISOString(),
        });
      }
    });
    removeCachedClubId(playerId, safeClubId);
  } catch (err) {
    if (err instanceof Error && /Owners cannot leave/.test(err.message)) {
      throw err;
    }
    handleFirestoreError(err, OperationType.DELETE, `clubs/${safeClubId}/members/${playerId}`);
    throw err;
  }
}

export async function regenerateInviteCode(clubId: string): Promise<string> {
  const safeClubId = sanitizeId(clubId, 64);
  const nextCode = generateInviteCode();
  try {
    await updateDoc(doc(db, 'clubs', safeClubId), {
      inviteCode: nextCode,
      updatedAt: new Date().toISOString(),
    });
    return nextCode;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clubs/${safeClubId}`);
    throw err;
  }
}

export async function getClubMembers(clubId: string): Promise<ClubMember[]> {
  const safeClubId = sanitizeId(clubId, 64);
  try {
    const q = query(collection(db, 'clubs', safeClubId, 'members'), limit(60));
    const snap = await getDocs(q);
    const list: ClubMember[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      return {
        id: String(data.id || d.id),
        clubId: String(data.clubId || safeClubId),
        playerId: String(data.playerId || d.id),
        name: String(data.name || 'Player'),
        avatarJson: data.avatarJson ? String(data.avatarJson) : undefined,
        avatar: safeParseAvatar(data.avatarJson),
        role: data.role === 'owner' ? 'owner' : 'member',
        joinedAt: String(data.joinedAt || ''),
      };
    });
    list.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
      return a.joinedAt.localeCompare(b.joinedAt);
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `clubs/${safeClubId}/members`);
    return [];
  }
}

export async function kickClubMember(clubId: string, targetPlayerId: string): Promise<void> {
  const safeClubId = sanitizeId(clubId, 64);
  const safeTargetId = sanitizeId(targetPlayerId, 128);
  const clubRef = doc(db, 'clubs', safeClubId);
  const memberRef = doc(db, 'clubs', safeClubId, 'members', safeTargetId);

  try {
    await runTransaction(db, async (tx) => {
      const clubSnap = await tx.get(clubRef);
      const memberSnap = await tx.get(memberRef);
      if (!memberSnap.exists()) return;
      tx.delete(memberRef);
      if (clubSnap.exists()) {
        const current = Math.max(0, Number(clubSnap.data().memberCount || 1));
        tx.update(clubRef, {
          memberCount: Math.max(0, current - 1),
          updatedAt: new Date().toISOString(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clubs/${safeClubId}/members/${safeTargetId}`);
    throw err;
  }
}

export async function shareMapToClub(clubId: string, map: GameMap): Promise<ClubLevel> {
  const { playerId, playerName } = getIdentity();
  const safeClubId = sanitizeId(clubId, 64);
  const safeMapId = sanitizeId(map.id || `map_${Date.now().toString(36)}`, 80);
  const levelId = sanitizeId(`lvl_${safeMapId}`, 92);
  const now = new Date().toISOString();

  const elementsJson = JSON.stringify(map.elements || []);
  if (elementsJson.length > 440000) {
    throw new Error('This level is too large to share in a club.');
  }

  const snapshotObj: Record<string, any> = {
    id: `club_${safeClubId}_${safeMapId}`,
    title: String(map.title || 'Club Level').slice(0, 80),
    description: String(map.description || '').slice(0, 240),
    authorName: String(map.authorName || playerName).slice(0, 32),
    authorId: String(map.authorId || playerId).slice(0, 128),
    difficulty: map.difficulty || 'Normal',
    theme: map.theme || 'grassland',
    ...(map.gameMode ? { gameMode: map.gameMode } : {}),
    ...(typeof map.timeLimitSec === 'number' ? { timeLimitSec: map.timeLimitSec } : {}),
    ...(map.disableBottomDeathLine ? { disableBottomDeathLine: true } : {}),
    ...(map.customTheme ? { customTheme: map.customTheme } : {}),
    ...(map.themeZones ? { themeZones: map.themeZones } : {}),
    elements: map.elements || [],
  };
  let mapSnapshotJson = JSON.stringify(snapshotObj);
  if (mapSnapshotJson.length > 440000) {
    mapSnapshotJson = '';
  }

  const payload: Record<string, any> = {
    id: levelId,
    clubId: safeClubId,
    mapId: safeMapId,
    title: String(map.title || 'Club Level').slice(0, 80),
    description: String(map.description || '').slice(0, 240),
    theme: String(map.theme || 'grassland').slice(0, 60),
    difficulty: String(map.difficulty || 'Normal').slice(0, 24),
    authorId: playerId,
    authorName: String(map.authorName || playerName).slice(0, 32),
    elementsJson,
    sharedAt: now,
  };
  if (mapSnapshotJson) {
    payload.mapSnapshotJson = mapSnapshotJson;
  }

  try {
    await setDoc(doc(db, 'clubs', safeClubId, 'levels', levelId), payload);
    return {
      id: levelId,
      clubId: safeClubId,
      mapId: safeMapId,
      title: payload.title,
      description: payload.description,
      theme: payload.theme,
      difficulty: payload.difficulty,
      authorId: payload.authorId,
      authorName: payload.authorName,
      elementsJson,
      mapSnapshotJson: mapSnapshotJson || undefined,
      sharedAt: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `clubs/${safeClubId}/levels/${levelId}`);
    throw err;
  }
}

export function clubLevelToGameMap(level: ClubLevel): GameMap {
  if (level.mapSnapshotJson) {
    try {
      const parsed = JSON.parse(level.mapSnapshotJson) as GameMap;
      if (Array.isArray(parsed.elements)) {
        return {
          ...parsed,
          id: parsed.id || `club_${level.clubId}_${level.mapId}`,
          title: parsed.title || level.title,
          authorName: parsed.authorName || level.authorName,
          verified: true,
        };
      }
    } catch {}
  }

  let elements: LevelElement[] = [];
  try {
    const parsed = JSON.parse(level.elementsJson);
    if (Array.isArray(parsed)) elements = parsed as LevelElement[];
  } catch {}

  return {
    id: `club_${level.clubId}_${level.mapId}`,
    title: level.title,
    description: level.description,
    authorName: level.authorName,
    authorId: level.authorId,
    elements,
    verified: true,
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    difficulty: (['Easy', 'Normal', 'Hard', 'Insane'].includes(level.difficulty)
      ? level.difficulty
      : 'Normal') as GameMap['difficulty'],
    theme: level.theme || 'grassland',
    createdAt: level.sharedAt,
  };
}

export async function getClubLevels(clubId: string): Promise<ClubLevel[]> {
  const safeClubId = sanitizeId(clubId, 64);
  try {
    const q = query(collection(db, 'clubs', safeClubId, 'levels'), limit(40));
    const snap = await getDocs(q);
    const list: ClubLevel[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      return {
        id: String(data.id || d.id),
        clubId: String(data.clubId || safeClubId),
        mapId: String(data.mapId || ''),
        title: String(data.title || 'Club Level'),
        description: String(data.description || ''),
        theme: String(data.theme || 'grassland'),
        difficulty: String(data.difficulty || 'Normal'),
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'Creator'),
        elementsJson: String(data.elementsJson || '[]'),
        mapSnapshotJson: data.mapSnapshotJson ? String(data.mapSnapshotJson) : undefined,
        sharedAt: String(data.sharedAt || ''),
      };
    });
    list.sort((a, b) => b.sharedAt.localeCompare(a.sharedAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `clubs/${safeClubId}/levels`);
    return [];
  }
}

export async function deleteClubLevel(clubId: string, levelId: string): Promise<void> {
  const safeClubId = sanitizeId(clubId, 64);
  const safeLevelId = sanitizeId(levelId, 96);
  try {
    await deleteDoc(doc(db, 'clubs', safeClubId, 'levels', safeLevelId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clubs/${safeClubId}/levels/${safeLevelId}`);
    throw err;
  }
}

export async function getClubWeeklyScores(
  clubId: string,
  weekKey: string = getCurrentWeekKey()
): Promise<ClubWeeklyScore[]> {
  const safeClubId = sanitizeId(clubId, 64);
  try {
    const q = query(
      collection(db, 'clubs', safeClubId, 'scores'),
      where('weekKey', '==', weekKey),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      const rawDaily = Number(data.bestDailyTimeMs);
      return {
        id: String(data.id || d.id),
        clubId: String(data.clubId || safeClubId),
        weekKey: String(data.weekKey || weekKey),
        playerId: String(data.playerId || ''),
        playerName: String(data.playerName || 'Player'),
        avatarJson: data.avatarJson ? String(data.avatarJson) : undefined,
        avatar: safeParseAvatar(data.avatarJson),
        coinsEarned: Math.max(0, Number(data.coinsEarned || 0)),
        mapsCleared: Math.max(0, Number(data.mapsCleared || 0)),
        ...(Number.isFinite(rawDaily) && rawDaily > 0 ? { bestDailyTimeMs: rawDaily } : {}),
        updatedAt: String(data.updatedAt || ''),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `clubs/${safeClubId}/scores`);
    return [];
  }
}

export async function recordClubActivity(params: {
  coinsEarned?: number;
  mapsCleared?: number;
  dailyTimeMs?: number;
  avatar?: AvatarConfig;
}): Promise<void> {
  const { playerId, playerName } = getIdentity();
  const clubIds = getCachedMyClubIds(playerId);
  if (clubIds.length === 0) return;

  const coinsDelta = Math.max(0, Math.round(params.coinsEarned || 0));
  const clearsDelta = Math.max(0, Math.round(params.mapsCleared || 0));
  const dailyTimeMs = params.dailyTimeMs && params.dailyTimeMs > 0 ? Math.round(params.dailyTimeMs) : 0;
  if (coinsDelta === 0 && clearsDelta === 0 && dailyTimeMs === 0) return;

  const weekKey = getCurrentWeekKey();
  const scoreId = sanitizeId(`${weekKey}_${playerId}`, 150);
  const now = new Date().toISOString();
  const avatarJson = serializeAvatar(params.avatar);

  await Promise.all(
    clubIds.slice(0, 10).map(async (clubId) => {
      const safeClubId = sanitizeId(clubId, 64);
      const ref = doc(db, 'clubs', safeClubId, 'scores', scoreId);
      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists()) {
            const payload: Record<string, any> = {
              id: scoreId,
              clubId: safeClubId,
              weekKey,
              playerId,
              playerName,
              coinsEarned: coinsDelta,
              mapsCleared: clearsDelta,
              updatedAt: now,
            };
            if (dailyTimeMs > 0) payload.bestDailyTimeMs = dailyTimeMs;
            if (avatarJson) payload.avatarJson = avatarJson;
            tx.set(ref, payload);
            return;
          }

          const existing = snap.data() as Record<string, any>;
          const prevDaily = Number(existing.bestDailyTimeMs || 0);
          const update: Record<string, any> = {
            playerName,
            coinsEarned: Math.max(0, Number(existing.coinsEarned || 0)) + coinsDelta,
            mapsCleared: Math.max(0, Number(existing.mapsCleared || 0)) + clearsDelta,
            updatedAt: now,
          };
          if (dailyTimeMs > 0 && (prevDaily <= 0 || dailyTimeMs < prevDaily)) {
            update.bestDailyTimeMs = dailyTimeMs;
          }
          if (avatarJson) {
            update.avatarJson = avatarJson;
          }
          tx.update(ref, update);
        });
      } catch {
        // Ignore transient scoreboard errors so gameplay victory never blocks
      }
    })
  );
}

const PENDING_CLUB_COINS_KEY = 'cubio_pending_club_coins_v1';
let pendingCoinsFlushTimer: number | null = null;

function readPendingClubCoins(): number {
  try {
    const raw = Number(localStorage.getItem(PENDING_CLUB_COINS_KEY) || 0);
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

function writePendingClubCoins(value: number): void {
  try {
    if (value <= 0) {
      localStorage.removeItem(PENDING_CLUB_COINS_KEY);
    } else {
      localStorage.setItem(PENDING_CLUB_COINS_KEY, String(Math.floor(value)));
    }
  } catch {}
}

export function queueClubCoins(delta: number): void {
  const safe = Math.floor(delta);
  if (safe <= 0) return;
  const clubIds = getCachedMyClubIds();
  if (clubIds.length === 0) return;

  const next = readPendingClubCoins() + safe;
  writePendingClubCoins(next);

  if (typeof window !== 'undefined') {
    if (pendingCoinsFlushTimer !== null) {
      window.clearTimeout(pendingCoinsFlushTimer);
    }
    pendingCoinsFlushTimer = window.setTimeout(() => {
      pendingCoinsFlushTimer = null;
      void flushQueuedClubCoins();
    }, 5000);
  }
}

export async function flushQueuedClubCoins(avatar?: AvatarConfig): Promise<number> {
  if (typeof window !== 'undefined' && pendingCoinsFlushTimer !== null) {
    window.clearTimeout(pendingCoinsFlushTimer);
    pendingCoinsFlushTimer = null;
  }
  const amount = readPendingClubCoins();
  if (amount <= 0) return 0;
  writePendingClubCoins(0);
  await recordClubActivity({ coinsEarned: amount, avatar });
  return amount;
}

export const CLUB_MESSAGE_MAX_LENGTH = 600;

export interface ClubMessage {
  id: string;
  clubId: string;
  senderId: string;
  senderName: string;
  senderAvatarJson?: string;
  senderAvatar?: AvatarConfig;
  text: string;
  createdAt: string;
  createdAtMs: number;
}

export function subscribeClubMessages(
  clubId: string,
  onMessages: (messages: ClubMessage[]) => void,
  onError?: (err: unknown) => void,
  maxMessages = 100
): () => void {
  const safeClubId = sanitizeId(clubId, 64);
  const path = `clubs/${safeClubId}/messages`;
  const q = query(
    collection(db, 'clubs', safeClubId, 'messages'),
    orderBy('createdAtMs', 'desc'),
    limit(Math.max(10, Math.min(200, maxMessages)))
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: ClubMessage[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, any>;
          return {
            id: String(data.id || d.id),
            clubId: String(data.clubId || safeClubId),
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Player'),
            senderAvatarJson: data.senderAvatarJson ? String(data.senderAvatarJson) : undefined,
            senderAvatar: safeParseAvatar(data.senderAvatarJson),
            text: String(data.text || ''),
            createdAt: String(data.createdAt || ''),
            createdAtMs: Number(data.createdAtMs || 0),
          };
        })
        .reverse();
      onMessages(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
      onError?.(err);
    }
  );
}

export async function sendClubMessage(
  clubId: string,
  rawText: string,
  avatar?: AvatarConfig
): Promise<ClubMessage> {
  const safeClubId = sanitizeId(clubId, 64);
  const { playerId, playerName } = getIdentity();
  const text = rawText.trim().slice(0, CLUB_MESSAGE_MAX_LENGTH);
  if (!text) {
    throw new Error('Message cannot be empty.');
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const msgId = `msg_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const avatarJson = serializeAvatar(avatar);

  const payload: Record<string, any> = {
    id: msgId,
    clubId: safeClubId,
    senderId: playerId,
    senderName: playerName,
    text,
    createdAt: nowIso,
    createdAtMs: nowMs,
  };
  if (avatarJson) payload.senderAvatarJson = avatarJson;

  try {
    await setDoc(doc(db, 'clubs', safeClubId, 'messages', msgId), payload);
    return {
      id: msgId,
      clubId: safeClubId,
      senderId: playerId,
      senderName: playerName,
      senderAvatarJson: avatarJson || undefined,
      senderAvatar: avatar,
      text,
      createdAt: nowIso,
      createdAtMs: nowMs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `clubs/${safeClubId}/messages/${msgId}`);
    throw err;
  }
}

export async function deleteClubMessage(clubId: string, messageId: string): Promise<void> {
  const safeClubId = sanitizeId(clubId, 64);
  const safeMsgId = sanitizeId(messageId, 96);
  try {
    await deleteDoc(doc(db, 'clubs', safeClubId, 'messages', safeMsgId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clubs/${safeClubId}/messages/${safeMsgId}`);
    throw err;
  }
}


