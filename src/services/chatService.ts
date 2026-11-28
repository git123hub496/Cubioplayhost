import {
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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig, ChatMessage, ChatRoom } from '../types';
import { getMyCreatorId, getCurrentUsername } from './mapStorage';
import { censorMapTitleForDisplay } from './profanityFilter';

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
    type: data.type === 'party_invite' ? 'party_invite' : 'text',
    ...(data.partyCode ? { partyCode: String(data.partyCode) } : {}),
    ...(data.partyScope === 'wifi' || data.partyScope === 'online'
      ? { partyScope: data.partyScope }
      : {}),
    ...(data.partyMapTitle ? { partyMapTitle: String(data.partyMapTitle) } : {}),
    createdAt: String(data.createdAt || new Date().toISOString()),
  };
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

  const q = query(collection(db, 'chat_rooms'), orderBy('updatedAt', 'desc'), limit(80));
  const unsubscribe = onSnapshot(
    q,
    (snap) => {
      const cloudRooms: ChatRoom[] = [];
      snap.forEach((docSnap) => {
        cloudRooms.push(hydrateRoom(docSnap.id, docSnap.data()));
      });
      writeLocalRooms(cloudRooms);
      deliverFiltered(cloudRooms);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'chat_rooms');
      deliverFiltered(readLocalRooms());
    }
  );

  return unsubscribe;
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
  onChange(readLocalMessages(roomId));
  if (!roomId) return () => {};

  const q = query(
    collection(db, 'chat_rooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(150)
  );

  const unsubscribe = onSnapshot(
    q,
    (snap) => {
      const list: ChatMessage[] = [];
      snap.forEach((d) => {
        list.push(hydrateMessage(d.id, roomId, d.data()));
      });
      writeLocalMessages(roomId, list);
      onChange(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `chat_rooms/${roomId}/messages`);
      onChange(readLocalMessages(roomId));
    }
  );

  return unsubscribe;
}

export async function sendChatMessage(
  roomId: string,
  params: {
    senderId?: string;
    senderName?: string;
    senderAvatarJson?: string;
    text: string;
    type?: 'text' | 'party_invite';
    partyCode?: string;
    partyScope?: 'wifi' | 'online';
    partyMapTitle?: string;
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
    type: params.type === 'party_invite' ? 'party_invite' : 'text',
    ...(params.partyCode ? { partyCode: params.partyCode } : {}),
    ...(params.partyScope ? { partyScope: params.partyScope } : {}),
    ...(params.partyMapTitle ? { partyMapTitle: params.partyMapTitle } : {}),
    createdAt: nowIso,
  };

  const prevMsgs = readLocalMessages(roomId);
  writeLocalMessages(roomId, [...prevMsgs, msg]);

  const previewText =
    msg.type === 'party_invite' && msg.partyCode
      ? `Quick Party: ${msg.partyCode}`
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
    await updateDoc(doc(db, 'chat_rooms', roomId), {
      lastMessageText: previewText,
      lastMessageAt: nowIso,
      lastMessageSenderId: senderId,
      lastMessageSenderName: senderName,
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `chat_rooms/${roomId}/messages/${msgId}`);
  }

  return msg;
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
    return msgs.filter((m) => (!sinceIso || m.createdAt > sinceIso) && !isFromMe(m)).length;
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
