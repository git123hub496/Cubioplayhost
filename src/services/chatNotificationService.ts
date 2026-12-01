import { ChatRoom } from '../types';
import {
  fetchUnreadCountForRoom,
  getChatRoomStatusForUser,
  subscribeChatRooms,
} from './chatService';
import { sounds } from './sound';

const CHAT_NOTIF_ENABLED_KEY = 'cag_chat_notifications_enabled_v1';
const CHAT_LAST_SEEN_KEY = 'cag_chat_last_seen_v1';

export interface IncomingChatAlert {
  id: string;
  roomId: string;
  roomName: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface ChatUnreadState {
  totalUnread: number;
  byRoom: Record<string, number>;
  rooms: ChatRoom[];
}

type UnreadListener = (state: ChatUnreadState) => void;
type AlertListener = (alert: IncomingChatAlert) => void;
type PrefListener = (enabled: boolean) => void;

let activeOpenRoomId: string | null = null;
let currentState: ChatUnreadState = {
  totalUnread: 0,
  byRoom: {},
  rooms: [],
};

const unreadListeners = new Set<UnreadListener>();
const alertListeners = new Set<AlertListener>();
const prefListeners = new Set<PrefListener>();

function readLastSeenMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CHAT_LAST_SEEN_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLastSeenMap(map: Record<string, string>) {
  try {
    localStorage.setItem(CHAT_LAST_SEEN_KEY, JSON.stringify(map));
  } catch {}
}

function emitState() {
  const snapshot: ChatUnreadState = {
    totalUnread: currentState.totalUnread,
    byRoom: { ...currentState.byRoom },
    rooms: [...currentState.rooms],
  };
  unreadListeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {}
  });
}

function recomputeTotal(byRoom: Record<string, number>): number {
  return Object.values(byRoom).reduce((sum, n) => sum + (n > 0 ? n : 0), 0);
}

export function isChatNotificationsEnabled(): boolean {
  try {
    return localStorage.getItem(CHAT_NOTIF_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setChatNotificationsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(CHAT_NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {}
  prefListeners.forEach((fn) => {
    try {
      fn(enabled);
    } catch {}
  });
}

export function subscribeChatNotificationPrefs(listener: PrefListener): () => void {
  prefListeners.add(listener);
  listener(isChatNotificationsEnabled());
  return () => {
    prefListeners.delete(listener);
  };
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestChatNotificationsPermission(): Promise<{
  enabled: boolean;
  browserPermission: NotificationPermission | 'unsupported';
}> {
  let browserPermission = getBrowserNotificationPermission();
  if (browserPermission === 'default') {
    try {
      browserPermission = await Notification.requestPermission();
    } catch {
      browserPermission = getBrowserNotificationPermission();
    }
  }
  setChatNotificationsEnabled(true);
  sounds.playChatPing();
  return {
    enabled: true,
    browserPermission,
  };
}

export function setActiveOpenChatRoomId(roomId: string | null): void {
  activeOpenRoomId = roomId;
  if (roomId) {
    markChatRoomRead(roomId);
  }
}

export function getActiveOpenChatRoomId(): string | null {
  return activeOpenRoomId;
}

export function markChatRoomRead(roomId: string, seenAtIso?: string): void {
  if (!roomId) return;
  const map = readLastSeenMap();
  const nextIso = seenAtIso || new Date().toISOString();
  const prevIso = map[roomId] || '';
  if (!prevIso || nextIso > prevIso) {
    map[roomId] = nextIso;
    writeLastSeenMap(map);
  }
  if ((currentState.byRoom[roomId] || 0) > 0) {
    const nextByRoom = { ...currentState.byRoom, [roomId]: 0 };
    currentState = {
      ...currentState,
      byRoom: nextByRoom,
      totalUnread: recomputeTotal(nextByRoom),
    };
    emitState();
  }
}

export function getChatUnreadSnapshot(): ChatUnreadState {
  return {
    totalUnread: currentState.totalUnread,
    byRoom: { ...currentState.byRoom },
    rooms: [...currentState.rooms],
  };
}

export function subscribeChatUnreadState(listener: UnreadListener): () => void {
  unreadListeners.add(listener);
  listener(getChatUnreadSnapshot());
  return () => {
    unreadListeners.delete(listener);
  };
}

export function subscribeIncomingChatAlerts(listener: AlertListener): () => void {
  alertListeners.add(listener);
  return () => {
    alertListeners.delete(listener);
  };
}

function showNativeBrowserNotification(alert: IncomingChatAlert) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const notif = new Notification(`${alert.senderName} in ${alert.roomName}`, {
      body: alert.text,
      tag: `cag-chat-${alert.roomId}`,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch {}
      window.dispatchEvent(
        new CustomEvent('cag_open_chat_room', {
          detail: { roomId: alert.roomId },
        })
      );
      notif.close();
    };
  } catch {}
}

export function startGlobalChatMonitor(myId: string, myName: string): () => void {
  let stopped = false;
  let callbackIndex = 0;
  let cloudBaselineRecorded = false;
  const knownRoomLastMsgAt = new Map<string, string>();
  const cleanMyName = (myName || '').trim().toLowerCase();

  const baselineTimer = window.setTimeout(() => {
    cloudBaselineRecorded = true;
  }, 2000);

  const isRoomMsgFromMe = (room: ChatRoom) => {
    if (myId && room.lastMessageSenderId && room.lastMessageSenderId === myId) return true;
    if (
      cleanMyName &&
      room.lastMessageSenderName &&
      room.lastMessageSenderName.trim().toLowerCase() === cleanMyName
    ) {
      return true;
    }
    return false;
  };

  const unsubscribeRooms = subscribeChatRooms(myId, myName, (rooms) => {
    if (stopped) return;
    callbackIndex += 1;
    const isInitialLocalOrFirstCloud = !cloudBaselineRecorded;
    if (callbackIndex >= 2) {
      cloudBaselineRecorded = true;
      window.clearTimeout(baselineTimer);
    }

    const lastSeenMap = readLastSeenMap();
    const nextByRoom: Record<string, number> = {};
    const roomsToCount: ChatRoom[] = [];
    const incomingAlerts: IncomingChatAlert[] = [];

    for (const room of rooms) {
      const membershipStatus = getChatRoomStatusForUser(room, myId, myName);
      if (membershipStatus === 'denied' || membershipStatus === 'blocked') {
        nextByRoom[room.id] = 0;
        knownRoomLastMsgAt.set(room.id, room.lastMessageAt || '');
        continue;
      }

      const prevAt = knownRoomLastMsgAt.get(room.id) || '';
      const latestAt = room.lastMessageAt || '';
      const seenAt = lastSeenMap[room.id] || '';
      const fromMe = isRoomMsgFromMe(room);

      if (activeOpenRoomId === room.id && document.visibilityState === 'visible') {
        if (latestAt && (!seenAt || latestAt > seenAt)) {
          lastSeenMap[room.id] = latestAt;
          writeLastSeenMap(lastSeenMap);
        }
        nextByRoom[room.id] = 0;
        knownRoomLastMsgAt.set(room.id, latestAt);
        continue;
      }

      if (latestAt && fromMe && (!seenAt || latestAt > seenAt)) {
        lastSeenMap[room.id] = latestAt;
        writeLastSeenMap(lastSeenMap);
        nextByRoom[room.id] = 0;
        knownRoomLastMsgAt.set(room.id, latestAt);
        continue;
      }

      const isBrandNewSinceBaseline =
        !isInitialLocalOrFirstCloud &&
        Boolean(latestAt) &&
        Boolean(prevAt ? latestAt > prevAt : latestAt > seenAt) &&
        !fromMe;

      if (isBrandNewSinceBaseline) {
        incomingAlerts.push({
          id: `alert_${room.id}_${latestAt}`,
          roomId: room.id,
          roomName: room.name || 'Chat',
          senderName:
            membershipStatus === 'pending'
              ? `${room.createdByName || room.lastMessageSenderName || 'Player'} (Request)`
              : room.lastMessageSenderName || 'New Message',
          text:
            membershipStatus === 'pending'
              ? 'Sent you a chat request'
              : room.lastMessageText || 'Sent a message',
          createdAt: latestAt,
        });
      }

      knownRoomLastMsgAt.set(room.id, latestAt);

      if (!latestAt || (seenAt && latestAt <= seenAt)) {
        nextByRoom[room.id] = 0;
      } else {
        nextByRoom[room.id] = Math.max(currentState.byRoom[room.id] || 0, isBrandNewSinceBaseline ? 1 : 0);
        roomsToCount.push(room);
      }
    }

    currentState = {
      rooms,
      byRoom: nextByRoom,
      totalUnread: recomputeTotal(nextByRoom),
    };
    emitState();

    if (incomingAlerts.length > 0) {
      for (const alert of incomingAlerts) {
        alertListeners.forEach((fn) => {
          try {
            fn(alert);
          } catch {}
        });
        if (isChatNotificationsEnabled()) {
          sounds.playChatPing();
          showNativeBrowserNotification(alert);
        }
      }
    }

    if (roomsToCount.length > 0) {
      Promise.all(
        roomsToCount.map(async (room) => {
          const seenAt = readLastSeenMap()[room.id] || '';
          const count = await fetchUnreadCountForRoom(room.id, seenAt, myId, myName);
          return { roomId: room.id, count };
        })
      )
        .then((results) => {
          if (stopped) return;
          const updatedByRoom = { ...currentState.byRoom };
          for (const res of results) {
            if (activeOpenRoomId === res.roomId && document.visibilityState === 'visible') {
              updatedByRoom[res.roomId] = 0;
            } else {
              updatedByRoom[res.roomId] = res.count;
            }
          }
          currentState = {
            ...currentState,
            byRoom: updatedByRoom,
            totalUnread: recomputeTotal(updatedByRoom),
          };
          emitState();
        })
        .catch(() => {});
    }
  });

  return () => {
    stopped = true;
    window.clearTimeout(baselineTimer);
    unsubscribeRooms();
  };
}
