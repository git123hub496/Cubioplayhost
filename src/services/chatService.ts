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

const LOCAL_CHAT_ROOMS_KEY = 'cag_local_chat_rooms_v1';
const LOCAL_CHAT_MSGS_PREFIX = 'cag_local_chat_msgs_v1_';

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

function hydrateRoom(id: string, data: Record<string, any>): ChatRoom {
  return {
    id,
    name: censorMapTitleForDisplay(String(data.name || 'Chat'), 'Chat'),
    isGroup: Boolean(data.isGroup),
    memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
    memberNames: Array.isArray(data.memberNames) ? data.memberNames.map(String) : [],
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
      data.type === 'party_invite' ? 'party_invite' : data.type === 'map_share' ? 'map_share' : 'text',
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
    if (!cleanName) return;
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
      addCandidate(d.id, nm, parseAvatarJsonSafe(data.avatarJson, nm));
    });
    accountsSnap.forEach((d) => {
      const data = d.data();
      const nm = String(data.username || data.name || d.id);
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
  const deliverFiltered = (list: ChatRoom[]) => {
    const filtered = list
      .filter((r) => isUserInChatRoom(r, myId, myName))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    onChange(filtered);
  };

  deliverFiltered(readLocalRooms());

  // The old single query only looked at the 80 most recently active rooms of ALL players and
  // filtered client-side, so your own rooms silently dropped out once the site got busy.
  // Now we also ask Firestore directly for the rooms that contain you.
  const sources = new Map<string, Map<string, ChatRoom>>();
  const publish = () => {
    const merged = new Map<string, ChatRoom>();
    sources.forEach((m) => m.forEach((room, id) => merged.set(id, room)));
    const list = Array.from(merged.values());
    if (list.length > 0) writeLocalRooms(list);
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

  return () => unsubs.forEach((u) => u());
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
    createdById: creatorId,
    createdByName: creatorName,
    lastMessageText: params.isGroup ? 'Group created' : 'Chat started',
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

export async function addMemberToChatRoom(room: ChatRoom, newMemberName: string): Promise<ChatRoom> {
  const cleanMember = newMemberName.trim().slice(0, 32);
  if (!cleanMember) return room;
  const nextNames = normalizeMemberNameList([...room.memberNames, cleanMember]);
  const nextUpdated = new Date().toISOString();
  const updated: ChatRoom = {
    ...room,
    isGroup: room.isGroup || nextNames.length > 2,
    memberNames: nextNames,
    updatedAt: nextUpdated,
  };

  const local = readLocalRooms().map((r) => (r.id === room.id ? updated : r));
  writeLocalRooms(local);

  try {
    await updateDoc(doc(db, 'chat_rooms', room.id), {
      isGroup: updated.isGroup,
      memberNames: updated.memberNames,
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
  const notExpired = (list: ChatMessage[]) => list.filter((m) => !isChatTimestampExpired(m.createdAt));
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
        query(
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
  let senderAvatarJson: string | undefined = params.senderAvatarJson
    ? params.senderAvatarJson.slice(0, 1200)
    : undefined;
  if (!senderAvatarJson) {
    try {
      const rawAv = localStorage.getItem('cag_player_avatar');
      if (rawAv) senderAvatarJson = rawAv.slice(0, 1200);
    } catch {}
  }
  const cleanText = censorMapTitleForDisplay(params.text.trim(), '...').slice(0, 500);
  const nowIso = new Date().toISOString();
  const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const msg: ChatMessage = {
    id: msgId,
    roomId,
    senderId,
    senderName,
    ...(senderAvatarJson ? { senderAvatarJson } : {}),
    text: cleanText,
    type:
      params.type === 'party_invite' ? 'party_invite' : params.type === 'map_share' ? 'map_share' : 'text',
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
      {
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
      (m) => (!sinceIso || m.createdAt > sinceIso) && !isFromMe(m) && !isChatTimestampExpired(m.createdAt)
    ).length;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `chat_rooms/${roomId}/messages`);
    const local = readLocalMessages(roomId);
    return local.filter((m) => (!sinceIso || m.createdAt > sinceIso) && !isFromMe(m)).length;
  }
}

export async function deleteChatMessage(roomId: string, messageId: string): Promise<void> {
  const remaining = readLocalMessages(roomId).filter((m) => m.id !== messageId);
  writeLocalMessages(roomId, remaining);

  try {
    await deleteDoc(doc(db, 'chat_rooms', roomId, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `chat_rooms/${roomId}/messages/${messageId}`);
  }
}

/**
 * One-shot read of the rooms I am in plus today's messages in my most recent rooms.
 * Used by the Cubio Bar search (chat resets every night, so "today" is everything there is).
 */
export async function fetchMyChatsForSearch(
  myId: string,
  myName: string
): Promise<{ rooms: ChatRoom[]; messages: ChatMessage[] }> {
  const byId = new Map<string, ChatRoom>();
  for (const r of readLocalRooms()) byId.set(r.id, r);
  const queries: Query[] = [];
  if (myId) queries.push(query(collection(db, 'chat_rooms'), where('memberIds', 'array-contains', myId)));
  if (myName) queries.push(query(collection(db, 'chat_rooms'), where('memberNames', 'array-contains', myName)));
  const snaps = await Promise.all(queries.map((q) => getDocs(q).catch(() => null)));
  for (const snap of snaps) snap?.forEach((d) => byId.set(d.id, hydrateRoom(d.id, d.data())));

  const rooms = Array.from(byId.values())
    .filter((r) => isUserInChatRoom(r, myId, myName))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  const messages: ChatMessage[] = [];
  await Promise.all(
    rooms.slice(0, 8).map(async (room) => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'chat_rooms', room.id, 'messages'),
            where('createdAt', '>=', getChatDayStartIso()),
            orderBy('createdAt', 'desc'),
            limit(60)
          )
        );
        snap.forEach((d) => messages.push(hydrateMessage(d.id, room.id, d.data())));
      } catch {}
    })
  );
  return { rooms, messages };
}
