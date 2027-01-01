import {
  FieldPath,
  Query,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  limit,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig, ChatMessage, ChatRoom } from '../types';
import { getMyCreatorId, getCurrentUsername } from './mapStorage';
import { censorMapTitleForDisplay } from './profanityFilter';
import { getChatDayStartIso, isChatTimestampExpired } from './chatReset';
import { stripLocalSkinFromAvatar } from './avatarStyle';
import { isCurrentUserCubio, isOfficialCubioUser } from './cubioService';

export const CUBIO_BROADCAST_ROOM_ID = 'cubio_official_broadcast';

export function buildDefaultCubioBroadcastRoom(): ChatRoom {
  const baseline = '2026-01-01T00:00:00.000Z';
  return {
    id: CUBIO_BROADCAST_ROOM_ID,
    name: 'Cubio Announcements',
    isGroup: true,
    isBroadcast: true,
    memberIds: ['*'],
    memberNames: ['Everyone'],
    createdById: 'cubio',
    createdByName: 'Cubio',
    lastMessageText: 'Official announcements from Cubio',
    createdAt: baseline,
    updatedAt: baseline,
  };
}

export function isBroadcastChatRoom(room?: Pick<ChatRoom, 'id' | 'isBroadcast'> | null): boolean {
  if (!room) return false;
  return Boolean(room.isBroadcast || room.id === CUBIO_BROADCAST_ROOM_ID);
}

const LOCAL_CHAT_ROOMS_KEY = 'cag_local_chat_rooms_v1';
const LOCAL_CHAT_MSGS_PREFIX = 'cag_local_chat_msgs_v1_';
const LOCAL_BLOCKED_USERS_KEY = 'cag_blocked_chat_users_v1';
const RAW_PLAYER_ID_RE = /^(g|gc|ms|ply)_[A-Za-z0-9_-]{6,}$/;

export interface BlockedChatUser {
  id?: string;
  name: string;
  blockedAt: string;
}

export type ChatRoomMembershipStatus = 'accepted' | 'pending' | 'denied' | 'blocked';

export function getBlockedChatUsers(): BlockedChatUser[] {
  try {
    const raw = localStorage.getItem(LOCAL_BLOCKED_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((u) => u && typeof u.name === 'string' && u.name.trim())
      : [];
  } catch {
    return [];
  }
}

function saveBlockedChatUsers(list: BlockedChatUser[]) {
  try {
    localStorage.setItem(LOCAL_BLOCKED_USERS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('cag_blocked_users_changed'));
  } catch {}
}

export function subscribeBlockedChatUsers(
  onChange: (users: BlockedChatUser[]) => void
): () => void {
  onChange(getBlockedChatUsers());
  const handler = () => onChange(getBlockedChatUsers());
  window.addEventListener('cag_blocked_users_changed', handler);
  return () => window.removeEventListener('cag_blocked_users_changed', handler);
}

export function isChatUserBlocked(name?: string, id?: string): boolean {
  const cleanName = (name || '').trim().toLowerCase();
  const cleanId = (id || '').trim();
  const list = getBlockedChatUsers();
  return list.some(
    (u) =>
      (cleanName && u.name.trim().toLowerCase() === cleanName) ||
      (cleanId && u.id && u.id === cleanId)
  );
}

export async function blockChatUser(name: string, id?: string): Promise<BlockedChatUser[]> {
  const cleanName = (name || '').trim().slice(0, 32);
  if (!cleanName && !id) return getBlockedChatUsers();
  const list = getBlockedChatUsers();
  const exists = list.some(
    (u) =>
      (cleanName && u.name.trim().toLowerCase() === cleanName.toLowerCase()) ||
      (id && u.id && u.id === id)
  );
  const next = exists
    ? list.map((u) =>
        (cleanName && u.name.trim().toLowerCase() === cleanName.toLowerCase()) ||
        (id && u.id && u.id === id)
          ? { ...u, id: u.id || id, name: cleanName || u.name }
          : u
      )
    : [{ id, name: cleanName || id || 'Player', blockedAt: new Date().toISOString() }, ...list];
  saveBlockedChatUsers(next);

  try {
    const myId = getMyCreatorId();
    if (myId) {
      await setDoc(
        doc(db, 'profiles', myId),
        { blockedChatUsersJson: JSON.stringify(next) },
        { merge: true }
      );
    }
  } catch {}

  return next;
}

export async function unblockChatUser(name: string, id?: string): Promise<BlockedChatUser[]> {
  const cleanName = (name || '').trim().toLowerCase();
  const list = getBlockedChatUsers();
  const next = list.filter(
    (u) =>
      !(cleanName && u.name.trim().toLowerCase() === cleanName) &&
      !(id && u.id && u.id === id)
  );
  saveBlockedChatUsers(next);

  try {
    const myId = getMyCreatorId();
    if (myId) {
      await setDoc(
        doc(db, 'profiles', myId),
        { blockedChatUsersJson: JSON.stringify(next) },
        { merge: true }
      );
    }
  } catch {}

  return next;
}

function readLocalRooms(): ChatRoom[] {
  try {
    const raw = localStorage.getItem(LOCAL_CHAT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRooms(rooms: ChatRoom[]) {
  try {
    localStorage.setItem(LOCAL_CHAT_ROOMS_KEY, JSON.stringify(rooms.slice(0, 60)));
  } catch {}
}

function readLocalMessages(roomId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_CHAT_MSGS_PREFIX}${roomId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalMessages(roomId: string, messages: ChatMessage[]) {
  try {
    localStorage.setItem(
      `${LOCAL_CHAT_MSGS_PREFIX}${roomId}`,
      JSON.stringify(messages.slice(-150))
    );
  } catch {}
}

/**
 * onSnapshot that heals itself. The old code fell back to local cache on the first
 * listener error and never reconnected, which is why chat "sometimes stopped working".
 * This restarts the listener with backoff, and also when the browser comes back online or
 * the tab becomes visible again after a long sleep.
 */
function resilientSnapshot(
  makeQuery: () => Query,
  onData: (snap: import('firebase/firestore').QuerySnapshot) => void,
  onFail: (err: unknown) => void,
  label: string
): () => void {
  let unsub: (() => void) | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;
  let stopped = false;
  let lastEventAt = Date.now();
  let hiddenAt = 0;

  const start = () => {
    if (stopped) return;
    if (unsub) {
      try {
        unsub();
      } catch {}
      unsub = null;
    }
    try {
      unsub = onSnapshot(
        makeQuery(),
        (snap) => {
          attempts = 0;
          lastEventAt = Date.now();
          onData(snap);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, label);
          onFail(err);
          if (stopped) return;
          attempts += 1;
          const delay = Math.min(30000, 1000 * 2 ** Math.min(attempts, 5));
          if (retryTimer) clearTimeout(retryTimer);
          retryTimer = setTimeout(start, delay);
        }
      );
    } catch (err) {
      onFail(err);
      retryTimer = setTimeout(start, 5000);
    }
  };

  const onOnline = () => {
    attempts = 0;
    start();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
    } else if (hiddenAt && Date.now() - hiddenAt > 60_000) {
      hiddenAt = 0;
      start();
    }
  };

  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisibility);
  start();

  return () => {
    stopped = true;
    if (retryTimer) clearTimeout(retryTimer);
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisibility);
    if (unsub) {
      try {
        unsub();
      } catch {}
    }
    void lastEventAt;
  };
}

function normalizeMemberNameList(names: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of names) {
    const trimmed = String(raw || '').trim().slice(0, 32);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      clean.push(trimmed);
    }
  }
  return clean;
}

export function isUserInChatRoom(
  room: ChatRoom,
  myId: string,
  myName: string
): boolean {
  if (isBroadcastChatRoom(room)) return true;
  const cleanMyId = (myId || '').trim();
  const cleanMyName = (myName || '').trim().toLowerCase();
  if (cleanMyId && room.createdById === cleanMyId) return true;
  if (cleanMyId && Array.isArray(room.memberIds) && room.memberIds.includes(cleanMyId)) {
    return true;
  }
  if (
    cleanMyName &&
    Array.isArray(room.memberNames) &&
    room.memberNames.some((n) => n.trim().toLowerCase() === cleanMyName)
  ) {
    return true;
  }
  if (
    cleanMyName &&
    room.createdByName &&
    room.createdByName.trim().toLowerCase() === cleanMyName
  ) {
    return true;
  }
  return false;
}

export function getChatRoomStatusForUser(
  room: ChatRoom,
  myId: string,
  myName: string
): ChatRoomMembershipStatus {
  if (isBroadcastChatRoom(room)) return 'accepted';
  const cleanMyId = (myId || '').trim();
  const cleanMyName = (myName || '').trim().toLowerCase();

  // Check if I blocked the sender / other participant or room is marked blocked by me
  if (
    (cleanMyId && Array.isArray(room.blockedByIds) && room.blockedByIds.includes(cleanMyId)) ||
    (cleanMyName &&
      Array.isArray(room.blockedByNames) &&
      room.blockedByNames.some((n) => n.trim().toLowerCase() === cleanMyName))
  ) {
    return 'blocked';
  }

  const isCreator =
    (cleanMyId && room.createdById === cleanMyId) ||
    (cleanMyName && (room.createdByName || '').trim().toLowerCase() === cleanMyName);

  if (!isCreator && isChatUserBlocked(room.createdByName, room.createdById)) {
    return 'blocked';
  }
  if (!room.isGroup) {
    const others = (room.memberNames || []).filter((n) => n.trim().toLowerCase() !== cleanMyName);
    if (others.some((o) => isChatUserBlocked(o))) {
      return 'blocked';
    }
  }

  // Check if denied by me
  if (
    (cleanMyId && Array.isArray(room.deniedMemberIds) && room.deniedMemberIds.includes(cleanMyId)) ||
    (cleanMyName &&
      Array.isArray(room.deniedMemberNames) &&
      room.deniedMemberNames.some((n) => n.trim().toLowerCase() === cleanMyName))
  ) {
    return 'denied';
  }

  if (isCreator) return 'accepted';

  // If room does not track acceptedMemberNames yet (legacy chat), keep accepted
  if (room.acceptedMemberNames === undefined && room.acceptedMemberIds === undefined) {
    return 'accepted';
  }

  const inAcceptedIds =
    Boolean(cleanMyId) &&
    Array.isArray(room.acceptedMemberIds) &&
    room.acceptedMemberIds.includes(cleanMyId);
  const inAcceptedNames =
    Boolean(cleanMyName) &&
    Array.isArray(room.acceptedMemberNames) &&
    room.acceptedMemberNames.some((n) => n.trim().toLowerCase() === cleanMyName);

  return inAcceptedIds || inAcceptedNames ? 'accepted' : 'pending';
}

export function isRoomBlockedByAnyOtherMember(
  room: ChatRoom,
  myId: string,
  myName: string
): boolean {
  const cleanMyId = (myId || '').trim();
  const cleanMyName = (myName || '').trim().toLowerCase();
  const blockedIds = Array.isArray(room.blockedByIds) ? room.blockedByIds : [];
  const blockedNames = Array.isArray(room.blockedByNames) ? room.blockedByNames : [];
  if (blockedIds.some((id) => id && id !== cleanMyId)) return true;
  if (blockedNames.some((n) => n && n.trim().toLowerCase() !== cleanMyName)) return true;
  return false;
}

export function getRoomOtherMemberName(room: ChatRoom, myName: string): string {
  const cleanMyName = (myName || '').trim().toLowerCase();
  const other = (room.memberNames || []).find((n) => n.trim().toLowerCase() !== cleanMyName);
  if (other) return other;
  if (room.createdByName && room.createdByName.trim().toLowerCase() !== cleanMyName) {
    return room.createdByName;
  }
  return room.name || 'Player';
}

function hydrateRoom(id: string, data: Record<string, any>): ChatRoom {
  const broadcast = Boolean(data.isBroadcast || id === CUBIO_BROADCAST_ROOM_ID);
  return {
    id,
    name: broadcast ? 'Cubio Announcements' : censorMapTitleForDisplay(String(data.name || 'Chat'), 'Chat'),
    isGroup: broadcast ? true : Boolean(data.isGroup),
    ...(broadcast ? { isBroadcast: true } : {}),
    memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
    memberNames: Array.isArray(data.memberNames) ? data.memberNames.map(String) : [],
    ...(Array.isArray(data.acceptedMemberIds)
      ? { acceptedMemberIds: data.acceptedMemberIds.map(String) }
      : {}),
    ...(Array.isArray(data.acceptedMemberNames)
      ? { acceptedMemberNames: data.acceptedMemberNames.map(String) }
      : {}),
    ...(Array.isArray(data.deniedMemberIds)
      ? { deniedMemberIds: data.deniedMemberIds.map(String) }
      : {}),
    ...(Array.isArray(data.deniedMemberNames)
      ? { deniedMemberNames: data.deniedMemberNames.map(String) }
      : {}),
    ...(Array.isArray(data.blockedByIds)
      ? { blockedByIds: data.blockedByIds.map(String) }
      : {}),
    ...(Array.isArray(data.blockedByNames)
      ? { blockedByNames: data.blockedByNames.map(String) }
      : {}),
    createdById: String(data.createdById || ''),
    createdByName: String(data.createdByName || 'Player'),
    lastMessageText: data.lastMessageText ? String(data.lastMessageText) : undefined,
    lastMessageAt: data.lastMessageAt ? String(data.lastMessageAt) : undefined,
    lastMessageSenderId: data.lastMessageSenderId ? String(data.lastMessageSenderId) : undefined,
    lastMessageSenderName: data.lastMessageSenderName ? String(data.lastMessageSenderName) : undefined,
    createdAt: String(data.createdAt || new Date().toISOString()),
    updatedAt: String(data.updatedAt || data.createdAt || new Date().toISOString()),
  };
}

function hydrateMessage(id: string, roomId: string, data: Record<string, any>): ChatMessage {
  return {
    id,
    roomId,
    senderId: String(data.senderId || ''),
    senderName: String(data.senderName || 'Player'),
    ...(typeof data.senderAvatarJson === 'string' && data.senderAvatarJson
      ? { senderAvatarJson: data.senderAvatarJson }
      : {}),
    text: String(data.text || ''),
    type:
      data.type === 'party_invite'
        ? 'party_invite'
        : data.type === 'map_share'
        ? 'map_share'
        : data.type === 'system'
        ? 'system'
        : 'text',
    ...(data.partyCode ? { partyCode: String(data.partyCode) } : {}),
    ...(data.partyScope === 'wifi' || data.partyScope === 'online'
      ? { partyScope: data.partyScope }
      : {}),
    ...(data.partyMapTitle ? { partyMapTitle: String(data.partyMapTitle) } : {}),
    ...(data.mapId ? { mapId: String(data.mapId) } : {}),
    ...(data.mapTitle ? { mapTitle: String(data.mapTitle) } : {}),
    ...(data.mapAuthor ? { mapAuthor: String(data.mapAuthor) } : {}),
    ...(data.reactions && typeof data.reactions === 'object'
      ? { reactions: hydrateReactions(data.reactions) }
      : {}),
    createdAt: String(data.createdAt || new Date().toISOString()),
  };
}

function hydrateReactions(raw: Record<string, unknown>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [emoji, who] of Object.entries(raw)) {
    if (Array.isArray(who) && who.length > 0) out[emoji] = who.map(String);
  }
  return out;
}

export function parseAvatarJsonSafe(raw: string | undefined, fallbackName: string): AvatarConfig | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        name: String(parsed.name || fallbackName || 'Player'),
        color: String(parsed.color || '#38bdf8'),
        eyeStyle: parsed.eyeStyle || 'normal',
        hat: parsed.hat || 'none',
        trail: parsed.trail || 'none',
      };
    }
  } catch {}
  return null;
}

export async function fetchDiscoverablePlayers(): Promise<
  Array<{ id: string; name: string; avatar?: AvatarConfig | null }>
> {
  const byLowerName = new Map<string, { id: string; name: string; avatar?: AvatarConfig | null }>();
  const addCandidate = (id: string, name: string, avatar?: AvatarConfig | null) => {
    const cleanName = (name || '').trim();
    if (!cleanName || RAW_PLAYER_ID_RE.test(cleanName)) return;
    const key = cleanName.toLowerCase();
    const existing = byLowerName.get(key);
    if (!existing) {
      byLowerName.set(key, { id: id || key, name: cleanName, ...(avatar ? { avatar } : {}) });
    } else if (!existing.avatar && avatar) {
      existing.avatar = avatar;
    }
  };

  try {
    const [profilesSnap, accountsSnap] = await Promise.all([
      getDocs(collection(db, 'profiles')),
      getDocs(collection(db, 'accounts')),
    ]);
    profilesSnap.forEach((d) => {
      const data = d.data();
      const nm = String(data.name || '');
      if (data.deleted === true || nm.trim().toLowerCase() === '{deleted account}') return;
      addCandidate(d.id, nm, parseAvatarJsonSafe(data.avatarJson, nm));
    });
    accountsSnap.forEach((d) => {
      const data = d.data();
      const nm = String(data.username || data.name || '');
      if (data.deleted === true || nm.trim().toLowerCase() === '{deleted account}') return;
      addCandidate(String(data.profileId || data.creatorId || d.id), nm, parseAvatarJsonSafe(data.avatarJson, nm));
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'profiles');
  }

  return Array.from(byLowerName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function subscribeChatRooms(
  myId: string,
  myName: string,
  onChange: (rooms: ChatRoom[]) => void
): () => void {
  let latestList: ChatRoom[] = readLocalRooms();
  const deliverFiltered = (list: ChatRoom[]) => {
    const broadcastFromList = list.find((r) => isBroadcastChatRoom(r));
    const broadcastRoom: ChatRoom = broadcastFromList
      ? {
          ...buildDefaultCubioBroadcastRoom(),
          ...broadcastFromList,
          id: CUBIO_BROADCAST_ROOM_ID,
          name: 'Cubio Announcements',
          isGroup: true,
          isBroadcast: true,
        }
      : buildDefaultCubioBroadcastRoom();
    const filtered = list
      .filter((r) => {
        if (isBroadcastChatRoom(r)) return false;
        if (!isUserInChatRoom(r, myId, myName)) return false;
        const status = getChatRoomStatusForUser(r, myId, myName);
        return status !== 'denied' && status !== 'blocked';
      })
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    onChange([broadcastRoom, ...filtered]);
  };

  deliverFiltered(latestList);

  const onBlockedChanged = () => {
    deliverFiltered(latestList);
  };
  window.addEventListener('cag_blocked_users_changed', onBlockedChanged);

  const sources = new Map<string, Map<string, ChatRoom>>();
  const publish = () => {
    const merged = new Map<string, ChatRoom>();
    sources.forEach((m) => m.forEach((room, id) => merged.set(id, room)));
    const list = Array.from(merged.values());
    if (list.length > 0) {
      latestList = list;
      writeLocalRooms(list);
    }
    deliverFiltered(list.length > 0 ? list : readLocalRooms());
  };
  const collect = (key: string) => (snap: import('firebase/firestore').QuerySnapshot) => {
    const m = new Map<string, ChatRoom>();
    snap.forEach((d) => m.set(d.id, hydrateRoom(d.id, d.data())));
    sources.set(key, m);
    publish();
  };
  const failSoft = () => deliverFiltered(readLocalRooms());

  const unsubs: Array<() => void> = [
    resilientSnapshot(
      () => query(collection(db, 'chat_rooms'), orderBy('updatedAt', 'desc'), limit(200)),
      collect('recent'),
      failSoft,
      'chat_rooms'
    ),
  ];
  if (myId) {
    unsubs.push(
      resilientSnapshot(
        () => query(collection(db, 'chat_rooms'), where('memberIds', 'array-contains', myId)),
        collect('byId'),
        failSoft,
        'chat_rooms(memberIds)'
      )
    );
  }
  if (myName) {
    unsubs.push(
      resilientSnapshot(
        () => query(collection(db, 'chat_rooms'), where('memberNames', 'array-contains', myName)),
        collect('byName'),
        failSoft,
        'chat_rooms(memberNames)'
      )
    );
  }

  return () => {
    window.removeEventListener('cag_blocked_users_changed', onBlockedChanged);
    unsubs.forEach((u) => u());
  };
}

export async function createChatRoom(params: {
  name: string;
  isGroup: boolean;
  memberNames: string[];
  creatorId?: string;
  creatorName?: string;
}): Promise<ChatRoom> {
  const creatorId = params.creatorId || getMyCreatorId();
  const creatorName = (params.creatorName || getCurrentUsername() || 'Player').trim().slice(0, 32);

  for (const m of params.memberNames) {
    if (isChatUserBlocked(m)) {
      throw new Error(`You have blocked ${m}. Unblock them first to start a chat.`);
    }
  }

  const memberNames = normalizeMemberNameList([creatorName, ...params.memberNames]);
  const cleanTitle = censorMapTitleForDisplay(
    params.name.trim() ||
      (params.isGroup
        ? `${creatorName}'s Group`
        : memberNames.filter((n) => n.toLowerCase() !== creatorName.toLowerCase()).join(', ') || 'Direct Chat'),
    'Group Chat'
  ).slice(0, 60);

  const nowIso = new Date().toISOString();
  const roomId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const room: ChatRoom = {
    id: roomId,
    name: cleanTitle,
    isGroup: params.isGroup || memberNames.length > 2,
    memberIds: [creatorId],
    memberNames,
    acceptedMemberIds: [creatorId],
    acceptedMemberNames: [creatorName],
    deniedMemberIds: [],
    deniedMemberNames: [],
    blockedByIds: [],
    blockedByNames: [],
    createdById: creatorId,
    createdByName: creatorName,
    lastMessageText: params.isGroup ? 'Group invite sent' : 'Chat request sent',
    lastMessageAt: nowIso,
    lastMessageSenderId: creatorId,
    lastMessageSenderName: creatorName,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const local = readLocalRooms();
  writeLocalRooms([room, ...local.filter((r) => r.id !== roomId)]);

  try {
    await setDoc(doc(db, 'chat_rooms', roomId), room);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `chat_rooms/${roomId}`);
  }

  return room;
}

export async function acceptChatRoom(
  room: ChatRoom,
  myId?: string,
  myName?: string
): Promise<ChatRoom> {
  const cleanId = (myId || getMyCreatorId() || '').trim();
  const cleanName = (myName || getCurrentUsername() || 'Player').trim().slice(0, 32);
  const nextMemberIds = cleanId
    ? Array.from(new Set([...(room.memberIds || []), cleanId]))
    : [...(room.memberIds || [])];
  const nextMemberNames = normalizeMemberNameList([...(room.memberNames || []), cleanName]);
  const nextAcceptedIds = cleanId
    ? Array.from(new Set([...(room.acceptedMemberIds || []), cleanId]))
    : [...(room.acceptedMemberIds || [])];
  const nextAcceptedNames = normalizeMemberNameList([
    ...(room.acceptedMemberNames || []),
    room.createdByName,
    cleanName,
  ]);
  const nextDeniedIds = (room.deniedMemberIds || []).filter((id) => id !== cleanId);
  const nextDeniedNames = (room.deniedMemberNames || []).filter(
    (n) => n.trim().toLowerCase() !== cleanName.toLowerCase()
  );

  const nextUpdated = new Date().toISOString();
  const updated: ChatRoom = {
    ...room,
    memberIds: nextMemberIds,
    memberNames: nextMemberNames,
    acceptedMemberIds: nextAcceptedIds,
    acceptedMemberNames: nextAcceptedNames,
    deniedMemberIds: nextDeniedIds,
    deniedMemberNames: nextDeniedNames,
    updatedAt: nextUpdated,
  };

  writeLocalRooms(readLocalRooms().map((r) => (r.id === room.id ? updated : r)));

  try {
    await setDoc(
      doc(db, 'chat_rooms', room.id),
      {
        memberIds: nextMemberIds,
        memberNames: nextMemberNames,
        acceptedMemberIds: nextAcceptedIds,
        acceptedMemberNames: nextAcceptedNames,
        deniedMemberIds: nextDeniedIds,
        deniedMemberNames: nextDeniedNames,
        updatedAt: nextUpdated,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chat_rooms/${room.id}`);
  }

  return updated;
}

export async function denyChatRoom(
  room: ChatRoom,
  myId?: string,
  myName?: string
): Promise<void> {
  const cleanId = (myId || getMyCreatorId() || '').trim();
  const cleanName = (myName || getCurrentUsername() || 'Player').trim().slice(0, 32);
  const nextDeniedIds = cleanId
    ? Array.from(new Set([...(room.deniedMemberIds || []), cleanId]))
    : [...(room.deniedMemberIds || [])];
  const nextDeniedNames = normalizeMemberNameList([...(room.deniedMemberNames || []), cleanName]);
  const nextAcceptedIds = (room.acceptedMemberIds || []).filter((id) => id !== cleanId);
  const nextAcceptedNames = (room.acceptedMemberNames || []).filter(
    (n) => n.trim().toLowerCase() !== cleanName.toLowerCase()
  );
  const nextUpdated = new Date().toISOString();

  writeLocalRooms(
    readLocalRooms().map((r) =>
      r.id === room.id
        ? {
            ...r,
            acceptedMemberIds: nextAcceptedIds,
            acceptedMemberNames: nextAcceptedNames,
            deniedMemberIds: nextDeniedIds,
            deniedMemberNames: nextDeniedNames,
            updatedAt: nextUpdated,
          }
        : r
    )
  );

  try {
    await setDoc(
      doc(db, 'chat_rooms', room.id),
      {
        acceptedMemberIds: nextAcceptedIds,
        acceptedMemberNames: nextAcceptedNames,
        deniedMemberIds: nextDeniedIds,
        deniedMemberNames: nextDeniedNames,
        updatedAt: nextUpdated,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chat_rooms/${room.id}`);
  }
}

export async function blockChatFromRoom(
  room: ChatRoom,
  myId?: string,
  myName?: string,
  targetNameOverride?: string
): Promise<void> {
  const cleanId = (myId || getMyCreatorId() || '').trim();
  const cleanName = (myName || getCurrentUsername() || 'Player').trim().slice(0, 32);
  const targetName = targetNameOverride || getRoomOtherMemberName(room, cleanName);
  const targetId =
    room.createdByName?.trim().toLowerCase() === targetName.trim().toLowerCase()
      ? room.createdById
      : undefined;

  await blockChatUser(targetName, targetId);

  const nextBlockedIds = cleanId
    ? Array.from(new Set([...(room.blockedByIds || []), cleanId]))
    : [...(room.blockedByIds || [])];
  const nextBlockedNames = normalizeMemberNameList([...(room.blockedByNames || []), cleanName]);
  const nextDeniedIds = cleanId
    ? Array.from(new Set([...(room.deniedMemberIds || []), cleanId]))
    : [...(room.deniedMemberIds || [])];
  const nextDeniedNames = normalizeMemberNameList([...(room.deniedMemberNames || []), cleanName]);
  const nextAcceptedIds = (room.acceptedMemberIds || []).filter((id) => id !== cleanId);
  const nextAcceptedNames = (room.acceptedMemberNames || []).filter(
    (n) => n.trim().toLowerCase() !== cleanName.toLowerCase()
  );
  const nextUpdated = new Date().toISOString();

  writeLocalRooms(
    readLocalRooms().map((r) =>
      r.id === room.id
        ? {
            ...r,
            acceptedMemberIds: nextAcceptedIds,
            acceptedMemberNames: nextAcceptedNames,
            deniedMemberIds: nextDeniedIds,
            deniedMemberNames: nextDeniedNames,
            blockedByIds: nextBlockedIds,
            blockedByNames: nextBlockedNames,
            updatedAt: nextUpdated,
          }
        : r
    )
  );

  try {
    await setDoc(
      doc(db, 'chat_rooms', room.id),
      {
        acceptedMemberIds: nextAcceptedIds,
        acceptedMemberNames: nextAcceptedNames,
        deniedMemberIds: nextDeniedIds,
        deniedMemberNames: nextDeniedNames,
        blockedByIds: nextBlockedIds,
        blockedByNames: nextBlockedNames,
        updatedAt: nextUpdated,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chat_rooms/${room.id}`);
  }
}

export async function addMemberToChatRoom(room: ChatRoom, newMemberName: string): Promise<ChatRoom> {
  const cleanMember = newMemberName.trim().slice(0, 32);
  if (!cleanMember) return room;
  if (isChatUserBlocked(cleanMember)) {
    throw new Error(`You have blocked ${cleanMember}. Unblock them first to add them.`);
  }
  const nextNames = normalizeMemberNameList([...room.memberNames, cleanMember]);
  const existingAcceptedNames = Array.isArray(room.acceptedMemberNames)
    ? room.acceptedMemberNames
    : room.memberNames.filter((n) => n.trim().toLowerCase() !== cleanMember.toLowerCase());
  const nextDeniedNames = (room.deniedMemberNames || []).filter(
    (n) => n.trim().toLowerCase() !== cleanMember.toLowerCase()
  );
  const nextUpdated = new Date().toISOString();
  const updated: ChatRoom = {
    ...room,
    isGroup: room.isGroup || nextNames.length > 2,
    memberNames: nextNames,
    acceptedMemberNames: existingAcceptedNames,
    deniedMemberNames: nextDeniedNames,
    updatedAt: nextUpdated,
  };

  const local = readLocalRooms().map((r) => (r.id === room.id ? updated : r));
  writeLocalRooms(local);

  try {
    await updateDoc(doc(db, 'chat_rooms', room.id), {
      isGroup: updated.isGroup,
      memberNames: updated.memberNames,
      acceptedMemberNames: existingAcceptedNames,
      deniedMemberNames: nextDeniedNames,
      updatedAt: updated.updatedAt,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chat_rooms/${room.id}`);
  }

  return updated;
}

export async function removeMemberFromChatRoom(
  room: ChatRoom,
  memberNameToRemove: string
): Promise<void> {
  const targetLower = memberNameToRemove.trim().toLowerCase();
  const nextNames = room.memberNames.filter((n) => n.trim().toLowerCase() !== targetLower);
  const nextUpdated = new Date().toISOString();
  const local = readLocalRooms().map((r) =>
    r.id === room.id ? { ...r, memberNames: nextNames, updatedAt: nextUpdated } : r
  );
  writeLocalRooms(local);

  try {
    await updateDoc(doc(db, 'chat_rooms', room.id), {
      memberNames: nextNames,
      updatedAt: nextUpdated,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chat_rooms/${room.id}`);
  }
}

export async function deleteChatRoom(roomId: string): Promise<void> {
  if (roomId === CUBIO_BROADCAST_ROOM_ID) {
    return;
  }
  writeLocalRooms(readLocalRooms().filter((r) => r.id !== roomId));
  try {
    localStorage.removeItem(`${LOCAL_CHAT_MSGS_PREFIX}${roomId}`);
  } catch {}

  try {
    const msgsSnap = await getDocs(collection(db, 'chat_rooms', roomId, 'messages'));
    await Promise.all(
      msgsSnap.docs.map((d) => deleteDoc(doc(db, 'chat_rooms', roomId, 'messages', d.id)))
    );
    await deleteDoc(doc(db, 'chat_rooms', roomId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `chat_rooms/${roomId}`);
  }
}

export function subscribeChatMessages(
  roomId: string,
  onChange: (messages: ChatMessage[]) => void
): () => void {
  const isBroadcast = roomId === CUBIO_BROADCAST_ROOM_ID;
  const notExpired = (list: ChatMessage[]) =>
    isBroadcast ? list : list.filter((m) => !isChatTimestampExpired(m.createdAt));
  const initialFiltered = notExpired(readLocalMessages(roomId));
  writeLocalMessages(roomId, initialFiltered);
  onChange(initialFiltered);
  if (!roomId) return () => {};

  let lastList: ChatMessage[] = initialFiltered;
  let activeDayStart = getChatDayStartIso();
  let unsubscribe = () => {};

  const attachListener = () => {
    unsubscribe();
    activeDayStart = getChatDayStartIso();
    unsubscribe = resilientSnapshot(
      () =>
        isBroadcast
          ? query(
              collection(db, 'chat_rooms', roomId, 'messages'),
              orderBy('createdAt', 'desc'),
              limit(100)
            )
          : query(
              collection(db, 'chat_rooms', roomId, 'messages'),
              where('createdAt', '>=', getChatDayStartIso()),
              orderBy('createdAt', 'desc'),
              limit(150)
            ),
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((d) => {
          list.push(hydrateMessage(d.id, roomId, d.data()));
        });
        list.reverse();
        const fresh = notExpired(list);
        lastList = fresh;
        writeLocalMessages(roomId, fresh);
        onChange(fresh);
      },
      () => onChange(notExpired(lastList.length ? lastList : readLocalMessages(roomId))),
      `chat_rooms/${roomId}/messages`
    );
  };

  attachListener();

  if (isBroadcast) {
    return () => {
      unsubscribe();
    };
  }

  // Midnight watchdog: drop yesterday's messages from screen and re-subscribe for the new day.
  const dayTimer = window.setInterval(() => {
    const currentDayStart = getChatDayStartIso();
    const kept = notExpired(lastList);
    if (kept.length !== lastList.length) {
      lastList = kept;
      writeLocalMessages(roomId, kept);
      onChange(kept);
    }
    if (currentDayStart !== activeDayStart) {
      lastList = [];
      writeLocalMessages(roomId, []);
      onChange([]);
      attachListener();
    }
  }, 15_000);

  return () => {
    window.clearInterval(dayTimer);
    unsubscribe();
  };
}

const CHAT_COOLDOWN_MS = 1200;
const CHAT_BURST_WINDOW_MS = 10_000;
const CHAT_BURST_MAX = 5;
const CHAT_DUPLICATE_WINDOW_MS = 8_000;

interface ChatRateTracker {
  lastAt: number;
  recentTs: number[];
  lastText: string;
  lastTextAt: number;
}
const chatRateTrackers = new Map<string, ChatRateTracker>();

export async function sendChatMessage(
  roomId: string,
  params: {
    senderId?: string;
    senderName?: string;
    senderAvatarJson?: string;
    text: string;
    type?: 'text' | 'party_invite' | 'map_share';
    partyCode?: string;
    partyScope?: 'wifi' | 'online';
    partyMapTitle?: string;
    mapId?: string;
    mapTitle?: string;
    mapAuthor?: string;
  }
): Promise<ChatMessage> {
  const senderId = params.senderId || getMyCreatorId();
  const senderName = (params.senderName || getCurrentUsername() || 'Player').trim().slice(0, 32);
  const isBroadcast = roomId === CUBIO_BROADCAST_ROOM_ID;
  if (isBroadcast && !isOfficialCubioUser(senderName, senderId) && !isCurrentUserCubio(senderName)) {
    throw new Error('Only the official Cubio account can post in Cubio Announcements.');
  }
  let senderAvatarJson: string | undefined = params.senderAvatarJson
    ? params.senderAvatarJson.slice(0, 1200)
    : undefined;
  if (!senderAvatarJson) {
    try {
      const rawAv = localStorage.getItem('cag_player_avatar');
      if (rawAv) {
        const parsedAv = JSON.parse(rawAv);
        senderAvatarJson = JSON.stringify(stripLocalSkinFromAvatar(parsedAv)).slice(0, 1200);
      }
    } catch {}
  }
  const cleanText = censorMapTitleForDisplay(params.text.trim(), '...').slice(0, 500);
  const msgType =
    params.type === 'party_invite' ? 'party_invite' : params.type === 'map_share' ? 'map_share' : 'text';

  if (msgType === 'text' && !cleanText) {
    throw new Error('Please enter a message.');
  }

  if (msgType !== 'party_invite') {
    const nowMs = Date.now();
    const rateKey = `${roomId}:${senderId}`;
    const tracker = chatRateTrackers.get(rateKey) || {
      lastAt: 0,
      recentTs: [],
      lastText: '',
      lastTextAt: 0,
    };
    const normalizedText = cleanText.toLowerCase();
    const recentTs = tracker.recentTs.filter((ts) => nowMs - ts <= CHAT_BURST_WINDOW_MS);

    if (nowMs - tracker.lastAt < CHAT_COOLDOWN_MS) {
      throw new Error('Slow down! Wait a moment before sending another message.');
    }
    if (recentTs.length >= CHAT_BURST_MAX) {
      throw new Error('Too many messages at once. Please wait a few seconds.');
    }
    if (
      normalizedText &&
      tracker.lastText === normalizedText &&
      nowMs - tracker.lastTextAt < CHAT_DUPLICATE_WINDOW_MS
    ) {
      throw new Error('Please avoid sending duplicate messages repeatedly.');
    }

    recentTs.push(nowMs);
    chatRateTrackers.set(rateKey, {
      lastAt: nowMs,
      recentTs,
      lastText: normalizedText,
      lastTextAt: nowMs,
    });
  }

  const nowIso = new Date().toISOString();
  const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const msg: ChatMessage = {
    id: msgId,
    roomId,
    senderId,
    senderName,
    ...(senderAvatarJson ? { senderAvatarJson } : {}),
    text: cleanText,
    type: msgType,
    ...(params.partyCode ? { partyCode: params.partyCode } : {}),
    ...(params.partyScope ? { partyScope: params.partyScope } : {}),
    ...(params.partyMapTitle ? { partyMapTitle: params.partyMapTitle } : {}),
    ...(params.mapId ? { mapId: params.mapId.slice(0, 64) } : {}),
    ...(params.mapTitle
      ? { mapTitle: censorMapTitleForDisplay(params.mapTitle, 'Untitled Map').slice(0, 80) }
      : {}),
    ...(params.mapAuthor ? { mapAuthor: params.mapAuthor.slice(0, 40) } : {}),
    createdAt: nowIso,
  };

  const prevMsgs = readLocalMessages(roomId);
  writeLocalMessages(roomId, [...prevMsgs, msg]);

  const previewText =
    msg.type === 'party_invite' && msg.partyCode
      ? `Quick Party: ${msg.partyCode}`
      : msg.type === 'map_share' && msg.mapTitle
        ? `Map: ${msg.mapTitle}`
        : cleanText.slice(0, 90);
  writeLocalRooms(
    readLocalRooms().map((r) =>
      r.id === roomId
        ? {
            ...r,
            lastMessageText: previewText,
            lastMessageAt: nowIso,
            lastMessageSenderId: senderId,
            lastMessageSenderName: senderName,
            updatedAt: nowIso,
          }
        : r
    )
  );

  try {
    await setDoc(doc(db, 'chat_rooms', roomId, 'messages', msgId), msg);
    await setDoc(
      doc(db, 'chat_rooms', roomId),
      isBroadcast
        ? {
            id: CUBIO_BROADCAST_ROOM_ID,
            name: 'Cubio Announcements',
            isGroup: true,
            isBroadcast: true,
            memberIds: ['*'],
            memberNames: ['Everyone'],
            createdById: 'cubio',
            createdByName: 'Cubio',
            createdAt: nowIso,
            lastMessageText: previewText,
            lastMessageAt: nowIso,
            lastMessageSenderId: senderId,
            lastMessageSenderName: senderName,
            updatedAt: nowIso,
          }
        : {
            lastMessageText: previewText,
            lastMessageAt: nowIso,
            lastMessageSenderId: senderId,
            lastMessageSenderName: senderName,
            updatedAt: nowIso,
          },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `chat_rooms/${roomId}/messages/${msgId}`);
    throw new Error('Message could not be delivered. Check your connection and try again.');
  }

  return msg;
}

/** Add or remove my reaction on a message. Returns the new reaction map. */
export async function toggleMessageReaction(
  roomId: string,
  message: ChatMessage,
  reactionKey: string,
  myName?: string
): Promise<Record<string, string[]>> {
  if (roomId === CUBIO_BROADCAST_ROOM_ID) {
    return message.reactions || {};
  }
  const cleanKey = String(reactionKey || 'like').trim().slice(0, 24) || 'like';
  const who = (myName || getCurrentUsername() || 'Player').trim().slice(0, 32);
  const current = { ...(message.reactions || {}) };
  const already = (current[cleanKey] || []).some((n) => n.toLowerCase() === who.toLowerCase());
  const next = already
    ? (current[cleanKey] || []).filter((n) => n.toLowerCase() !== who.toLowerCase())
    : [...(current[cleanKey] || []), who];
  if (next.length) current[cleanKey] = next;
  else delete current[cleanKey];

  writeLocalMessages(
    roomId,
    readLocalMessages(roomId).map((m) => (m.id === message.id ? { ...m, reactions: current } : m))
  );

  const msgRef = doc(db, 'chat_rooms', roomId, 'messages', message.id);
  try {
    await updateDoc(msgRef, new FieldPath('reactions', cleanKey), already ? arrayRemove(who) : arrayUnion(who));
  } catch {
    try {
      await setDoc(msgRef, { reactions: current }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chat_rooms/${roomId}/messages/${message.id}`);
    }
  }
  return current;
}

export async function fetchUnreadCountForRoom(
  roomId: string,
  sinceIso: string,
  myId: string,
  myName: string
): Promise<number> {
  if (!roomId) return 0;
  const cleanMyName = (myName || '').trim().toLowerCase();
  const isFromMe = (m: ChatMessage) =>
    (myId && m.senderId === myId) ||
    (cleanMyName && (m.senderName || '').trim().toLowerCase() === cleanMyName);

  try {
    const q = query(
      collection(db, 'chat_rooms', roomId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    const msgs: ChatMessage[] = [];
    snap.forEach((d) => {
      msgs.push(hydrateMessage(d.id, roomId, d.data()));
    });
    msgs.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    writeLocalMessages(roomId, msgs);
    return msgs.filter(
      (m) =>
        (!sinceIso || m.createdAt > sinceIso) &&
        !isFromMe(m) &&
        (roomId === CUBIO_BROADCAST_ROOM_ID || !isChatTimestampExpired(m.createdAt))
    ).length;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `chat_rooms/${roomId}/messages`);
    const local = readLocalMessages(roomId);
    return local.filter((m) => (!sinceIso || m.createdAt > sinceIso) && !isFromMe(m)).length;
  }
}

export async function deleteChatMessage(roomId: string, messageId: string): Promise<void> {
  if (roomId === CUBIO_BROADCAST_ROOM_ID && !isCurrentUserCubio()) {
    return;
  }
  const remaining = readLocalMessages(roomId).filter((m) => m.id !== messageId);
  writeLocalMessages(roomId, remaining);

  try {
    await deleteDoc(doc(db, 'chat_rooms', roomId, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `chat_rooms/${roomId}/messages/${messageId}`);
  }
}

export async function postUsernameRenameNoticesInChatRooms(
  oldUsername: string,
  newUsername: string,
  profileId?: string,
  includeCloud = true
): Promise<number> {
  const cleanOld = (oldUsername || '').trim();
  const cleanNew = (newUsername || '').trim();
  if (!cleanOld || !cleanNew || cleanOld === cleanNew) return 0;

  const oldLower = cleanOld.toLowerCase();
  const cleanPid = (profileId || '').trim();
  const noticeText = `"${cleanOld}" is now "${cleanNew}"`.slice(0, 500);
  const nowIso = new Date().toISOString();

  const newLower = cleanNew.toLowerCase();
  const matchesRoomData = (dt: Record<string, any>): boolean => {
    if (cleanPid && String(dt.createdById || '').trim() === cleanPid) return true;
    const creatorLower = String(dt.createdByName || '').trim().toLowerCase();
    if (oldLower && creatorLower === oldLower) return true;
    if (newLower && creatorLower === newLower) return true;
    const memberIds: string[] = Array.isArray(dt.memberIds) ? dt.memberIds.map(String) : [];
    if (cleanPid && memberIds.includes(cleanPid)) return true;
    const memberNames: string[] = Array.isArray(dt.memberNames) ? dt.memberNames.map(String) : [];
    if (oldLower && memberNames.some((n) => n.trim().toLowerCase() === oldLower)) return true;
    if (newLower && memberNames.some((n) => n.trim().toLowerCase() === newLower)) return true;
    return false;
  };

  const targetRoomIds = new Set<string>();
  const localRooms = readLocalRooms();
  localRooms.forEach((r) => {
    if (r?.id && matchesRoomData(r as unknown as Record<string, any>)) {
      targetRoomIds.add(r.id);
    }
  });

  if (includeCloud) {
    try {
      const snap = await getDocs(collection(db, 'chat_rooms'));
      snap.forEach((d) => {
        if (matchesRoomData(d.data() || {})) {
          targetRoomIds.add(d.id);
        }
      });
    } catch {}
  }

  targetRoomIds.delete(CUBIO_BROADCAST_ROOM_ID);
  if (targetRoomIds.size === 0) return 0;

  const updatedRooms = localRooms.map((r) =>
    targetRoomIds.has(r.id)
      ? {
          ...r,
          lastMessageText: noticeText.slice(0, 90),
          lastMessageAt: nowIso,
          lastMessageSenderId: cleanPid || r.lastMessageSenderId || 'system',
          lastMessageSenderName: cleanNew.slice(0, 32),
          updatedAt: nowIso,
        }
      : r
  );
  writeLocalRooms(updatedRooms);

  const cloudWrites: Promise<unknown>[] = [];
  let postedCount = 0;

  for (const roomId of targetRoomIds) {
    const msgId = `msg_${Date.now().toString(36)}_ren_${Math.random().toString(36).slice(2, 6)}`;
    const msg: ChatMessage = {
      id: msgId,
      roomId,
      senderId: cleanPid || 'system',
      senderName: cleanNew.slice(0, 32),
      text: noticeText,
      type: 'system',
      createdAt: nowIso,
    };

    const prevMsgs = readLocalMessages(roomId);
    writeLocalMessages(roomId, [...prevMsgs, msg]);
    postedCount += 1;

    if (includeCloud) {
      cloudWrites.push(
        setDoc(doc(db, 'chat_rooms', roomId, 'messages', msgId), msg).catch(() => {})
      );
      cloudWrites.push(
        setDoc(
          doc(db, 'chat_rooms', roomId),
          {
            lastMessageText: noticeText.slice(0, 90),
            lastMessageAt: nowIso,
            lastMessageSenderId: cleanPid || 'system',
            lastMessageSenderName: cleanNew.slice(0, 32),
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => {})
      );
    }
  }

  if (cloudWrites.length > 0) {
    await Promise.allSettled(cloudWrites);
  }

  return postedCount;
}
