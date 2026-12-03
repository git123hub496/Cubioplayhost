import { AvatarConfig, GameMap } from '../types';
import { stripLocalSkinFromAvatar } from './avatarStyle';
import {
  generateMapId,
  getCurrentUsername,
  getMyCreatorId,
  isLocalAccountMode,
  saveLocalMap,
} from './mapStorage';

export interface CubioSharePeer {
  peerId: string;
  name: string;
  avatar: AvatarConfig;
  joinedAt: number;
}

export interface CubioShareIncomingDrop {
  transferId: string;
  fromPeerId: string;
  fromName: string;
  fromAvatar: AvatarConfig;
  map: GameMap;
  sentAt: number;
}

export type CubioShareTransferStatus =
  | 'sending'
  | 'ringing'
  | 'accepted'
  | 'declined'
  | 'failed';

export interface CubioShareTransferState {
  transferId: string;
  targetPeerId: string;
  mapTitle: string;
  status: CubioShareTransferStatus;
  error?: string;
  updatedAt: number;
}

export interface CubioShareReceivedEntry {
  transferId: string;
  fromName: string;
  map: GameMap;
  acceptedAt: number;
}

export interface CubioShareSnapshot {
  myPeerId: string;
  connectionState: 'connecting' | 'connected' | 'disconnected';
  receiveEnabled: boolean;
  peers: CubioSharePeer[];
  incomingDrops: CubioShareIncomingDrop[];
  outgoingByPeer: Record<string, CubioShareTransferState>;
  receivedMaps: CubioShareReceivedEntry[];
}

const PEER_ID_KEY = 'cag_cubioshare_peer_id';
const RECEIVE_PREF_KEY = 'cag_cubioshare_receive_enabled';

const DEFAULT_SHARE_AVATAR: AvatarConfig = {
  name: 'Player',
  color: '#ffffff',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

export function getCubioSharePeerId(): string {
  try {
    let id = sessionStorage.getItem(PEER_ID_KEY);
    if (!id) {
      id = `share_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      sessionStorage.setItem(PEER_ID_KEY, id);
    }
    return id;
  } catch {
    return `share_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

function loadReceiveEnabledPref(): boolean {
  try {
    const raw = localStorage.getItem(RECEIVE_PREF_KEY);
    if (raw === 'false') return false;
  } catch {}
  return true;
}

function getShareWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/cubioshare`;
}

let ws: WebSocket | null = null;
let pingTimer: number | null = null;
let reconnectTimer: number | null = null;
let reconnectAttempts = 0;
let started = false;
let currentAvatar: AvatarConfig = DEFAULT_SHARE_AVATAR;

let connectionState: 'connecting' | 'connected' | 'disconnected' = 'disconnected';
let receiveEnabled = loadReceiveEnabledPref();
let peers: CubioSharePeer[] = [];
let incomingDrops: CubioShareIncomingDrop[] = [];
const outgoingByPeer: Record<string, CubioShareTransferState> = {};
const transferIdToPeerId = new Map<string, string>();
let receivedMaps: CubioShareReceivedEntry[] = [];

type ShareListener = (snapshot: CubioShareSnapshot) => void;
const listeners = new Set<ShareListener>();

function buildSnapshot(): CubioShareSnapshot {
  return {
    myPeerId: getCubioSharePeerId(),
    connectionState,
    receiveEnabled,
    peers: [...peers],
    incomingDrops: [...incomingDrops],
    outgoingByPeer: { ...outgoingByPeer },
    receivedMaps: [...receivedMaps],
  };
}

function notify() {
  const snap = buildSnapshot();
  for (const cb of listeners) {
    cb(snap);
  }
}

function sendRegister() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const cleanAvatar = stripLocalSkinFromAvatar(currentAvatar);
  const name = (cleanAvatar.name || getCurrentUsername() || 'Player').trim().slice(0, 32) || 'Player';
  ws.send(
    JSON.stringify({
      type: 'register',
      peerId: getCubioSharePeerId(),
      name,
      avatar: { ...cleanAvatar, name },
      receiveEnabled,
    })
  );
}

function clearTimers() {
  if (pingTimer !== null) {
    window.clearInterval(pingTimer);
    pingTimer = null;
  }
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect() {
  if (!started) return;
  if (reconnectTimer !== null) return;
  const delay = Math.min(10_000, 1000 * Math.pow(1.6, Math.min(reconnectAttempts, 5)));
  reconnectAttempts += 1;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    connectSocket();
  }, delay);
}

function connectSocket() {
  if (!started || typeof window === 'undefined') return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  connectionState = 'connecting';
  notify();

  let socket: WebSocket;
  try {
    socket = new WebSocket(getShareWsUrl());
  } catch {
    connectionState = 'disconnected';
    notify();
    scheduleReconnect();
    return;
  }

  ws = socket;

  socket.onopen = () => {
    if (ws !== socket) return;
    reconnectAttempts = 0;
    connectionState = 'connected';
    sendRegister();
    if (pingTimer !== null) window.clearInterval(pingTimer);
    pingTimer = window.setInterval(() => {
      if (ws === socket && socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(JSON.stringify({ type: 'ping' }));
        } catch {}
      }
    }, 20_000);
    notify();
  };

  socket.onmessage = (event) => {
    if (ws !== socket) return;
    let msg: any;
    try {
      msg = JSON.parse(String(event.data || ''));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'peers_update' && Array.isArray(msg.peers)) {
      peers = msg.peers
        .filter((p: any) => p && typeof p.peerId === 'string' && p.peerId !== getCubioSharePeerId())
        .map((p: any) => ({
          peerId: String(p.peerId),
          name: String(p.name || 'Player'),
          avatar:
            p.avatar && typeof p.avatar === 'object'
              ? (p.avatar as AvatarConfig)
              : { ...DEFAULT_SHARE_AVATAR, name: String(p.name || 'Player') },
          joinedAt: Number(p.joinedAt || Date.now()),
        }));
      notify();
      return;
    }

    if (msg.type === 'incoming_map' && msg.transferId && msg.map && typeof msg.map === 'object') {
      if (!receiveEnabled) {
        try {
          socket.send(
            JSON.stringify({
              type: 'respond_transfer',
              transferId: String(msg.transferId),
              accepted: false,
            })
          );
        } catch {}
        return;
      }
      const tid = String(msg.transferId);
      if (incomingDrops.some((d) => d.transferId === tid)) {
        return;
      }
      const fromName = String(msg.fromName || 'Player').slice(0, 32) || 'Player';
      const fromAvatar: AvatarConfig =
        msg.fromAvatar && typeof msg.fromAvatar === 'object'
          ? (msg.fromAvatar as AvatarConfig)
          : { ...DEFAULT_SHARE_AVATAR, name: fromName };

      incomingDrops = [
        ...incomingDrops,
        {
          transferId: tid,
          fromPeerId: String(msg.fromPeerId || ''),
          fromName,
          fromAvatar,
          map: msg.map as GameMap,
          sentAt: Number(msg.sentAt || Date.now()),
        },
      ];
      notify();
      return;
    }

    if (msg.type === 'transfer_status' && msg.transferId) {
      const tid = String(msg.transferId);
      const targetPeerId = transferIdToPeerId.get(tid);
      if (!targetPeerId) return;
      const prev = outgoingByPeer[targetPeerId];
      if (!prev || prev.transferId !== tid) return;
      const nextStatus = msg.status as CubioShareTransferStatus;
      outgoingByPeer[targetPeerId] = {
        ...prev,
        status: nextStatus,
        error: typeof msg.error === 'string' ? msg.error : undefined,
        updatedAt: Date.now(),
      };
      notify();
    }
  };

  socket.onerror = () => {
    // Handled cleanly by onclose
  };

  socket.onclose = () => {
    if (ws !== socket) return;
    clearTimers();
    ws = null;
    connectionState = 'disconnected';
    peers = [];
    notify();
    scheduleReconnect();
  };
}

export function startCubioShareClient(avatar: AvatarConfig): () => void {
  currentAvatar = avatar || DEFAULT_SHARE_AVATAR;
  if (!started) {
    started = true;
    connectSocket();
  } else if (ws && ws.readyState === WebSocket.OPEN) {
    sendRegister();
  } else {
    connectSocket();
  }
  return () => {
    // Kept connected across view switches so incoming Wi-Fi drops arrive anywhere in Cubio
  };
}

export function updateCubioShareAvatar(avatar: AvatarConfig) {
  currentAvatar = avatar || DEFAULT_SHARE_AVATAR;
  if (ws && ws.readyState === WebSocket.OPEN) {
    sendRegister();
  }
}

export function subscribeCubioShare(listener: ShareListener): () => void {
  listeners.add(listener);
  listener(buildSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

export function setCubioShareReceiveEnabled(enabled: boolean) {
  receiveEnabled = Boolean(enabled);
  try {
    localStorage.setItem(RECEIVE_PREF_KEY, receiveEnabled ? 'true' : 'false');
  } catch {}
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'set_receive', receiveEnabled }));
  }
  notify();
}

export function sendMapViaCubioShare(targetPeerId: string, map: GameMap): boolean {
  if (isLocalAccountMode() || map.localOnly) {
    outgoingByPeer[targetPeerId] = {
      transferId: `err_${Date.now()}`,
      targetPeerId,
      mapTitle: map.title || 'Untitled Map',
      status: 'failed',
      error: 'Local accounts cannot share maps. Make your account public in Settings first.',
      updatedAt: Date.now(),
    };
    notify();
    return false;
  }
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    outgoingByPeer[targetPeerId] = {
      transferId: `err_${Date.now()}`,
      targetPeerId,
      mapTitle: map.title || 'Untitled Map',
      status: 'failed',
      error: 'Not connected to Wi-Fi relay.',
      updatedAt: Date.now(),
    };
    notify();
    return false;
  }

  const transferId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  transferIdToPeerId.set(transferId, targetPeerId);
  outgoingByPeer[targetPeerId] = {
    transferId,
    targetPeerId,
    mapTitle: map.title || 'Untitled Map',
    status: 'sending',
    updatedAt: Date.now(),
  };
  notify();

  try {
    const cleanMap: GameMap = JSON.parse(JSON.stringify(map));
    ws.send(
      JSON.stringify({
        type: 'send_map',
        transferId,
        targetPeerId,
        map: cleanMap,
      })
    );
    return true;
  } catch {
    outgoingByPeer[targetPeerId] = {
      transferId,
      targetPeerId,
      mapTitle: map.title || 'Untitled Map',
      status: 'failed',
      error: 'Could not prepare map for transfer.',
      updatedAt: Date.now(),
    };
    notify();
    return false;
  }
}

export function acceptCubioShareDrop(transferId: string): GameMap | null {
  const drop = incomingDrops.find((d) => d.transferId === transferId);
  if (!drop) return null;

  incomingDrops = incomingDrops.filter((d) => d.transferId !== transferId);

  const cloned: GameMap = JSON.parse(JSON.stringify(drop.map));
  const savedMap: GameMap = {
    ...cloned,
    id: generateMapId(),
    authorId: getMyCreatorId(),
    authorName: getCurrentUsername(),
    collaborators: undefined,
    collaboratorIds: undefined,
    isSharedCollab: false,
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    worldRecordTimeMs: undefined,
    worldRecordHolderId: undefined,
    worldRecordHolderName: undefined,
    worldRecordSetAt: undefined,
    petWorldRecordTimeMs: undefined,
    petWorldRecordHolderId: undefined,
    petWorldRecordHolderName: undefined,
    petWorldRecordPetsLabel: undefined,
    petWorldRecordSetAt: undefined,
    remixedFrom: {
      id: drop.map.id || 'cubioshare',
      title: drop.map.title || 'Shared Map',
      authorName: drop.fromName || drop.map.authorName || 'Player',
    },
    createdAt: new Date().toISOString(),
  };

  // Pure local save — zero Firestore quota used
  saveLocalMap(savedMap);

  receivedMaps = [
    {
      transferId,
      fromName: drop.fromName,
      map: savedMap,
      acceptedAt: Date.now(),
    },
    ...receivedMaps,
  ].slice(0, 20);

  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(
        JSON.stringify({
          type: 'respond_transfer',
          transferId,
          accepted: true,
        })
      );
    } catch {}
  }

  notify();
  return savedMap;
}

export function declineCubioShareDrop(transferId: string) {
  const exists = incomingDrops.some((d) => d.transferId === transferId);
  if (!exists) return;
  incomingDrops = incomingDrops.filter((d) => d.transferId !== transferId);

  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(
        JSON.stringify({
          type: 'respond_transfer',
          transferId,
          accepted: false,
        })
      );
    } catch {}
  }

  notify();
}
