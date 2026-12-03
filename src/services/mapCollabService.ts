// Real-time collaborative editor service: Wi-Fi LAN WebSocket + Online WebRTC P2P DataChannels + Cloud sync for shared collab maps
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarConfig,
  CustomTheme,
  DifficultyType,
  GameMap,
  LevelElement,
  MapCollaborator,
  MapGameMode,
  ThemeType,
  ThemeZone,
} from '../types';
import { getCurrentUsername, getMapIdCandidates, getMyCreatorId, isLocalAccountMode } from './mapStorage';
import { censorMapTitleForDisplay } from './profanityFilter';
import { stripLocalSkinFromAvatar } from './avatarStyle';

export type CollabScope = 'wifi' | 'online';
export type CollabTransportMode =
  | 'wifi-ws'
  | 'online-ws'
  | 'webrtc-p2p'
  | 'webrtc-serverless';

export interface CollabTransportStatus {
  mode: CollabTransportMode;
  p2pPeers: number;
  connected: boolean;
}

export interface CollabCursor {
  id: string;
  peerId?: string;
  creatorId?: string;
  name: string;
  avatar: AvatarConfig;
  x: number;
  y: number;
  tool?: string;
  mode?: 'editing' | 'verifying';
  facing?: 'left' | 'right';
  isDead?: boolean;
  updatedAt: number;
}

export type CollabMetaPatch = Partial<
  Pick<
    GameMap,
    | 'title'
    | 'description'
    | 'difficulty'
    | 'theme'
    | 'gameMode'
    | 'timeLimitSec'
    | 'disableBottomDeathLine'
    | 'customTheme'
    | 'themeZones'
    | 'music'
    | 'verified'
    | 'collaborators'
    | 'collaboratorIds'
    | 'isSharedCollab'
  >
>;

export type CollabOp =
  | {
      kind: 'upsert_elements';
      elements: LevelElement[];
      opId: string;
      ts: number;
    }
  | {
      kind: 'delete_elements';
      elementIds: string[];
      opId: string;
      ts: number;
    }
  | {
      kind: 'update_meta';
      patch: CollabMetaPatch;
      opId: string;
      ts: number;
    }
  | {
      kind: 'sync_full';
      map: Partial<GameMap> & { elements: LevelElement[] };
      opId: string;
      ts: number;
    };

export interface MapCollabSession {
  mapId: string;
  scope?: CollabScope;
  ownerId: string;
  ownerName: string;
  isShared: boolean;
  collaborators: MapCollaborator[];
  collaboratorIds: string[];
  title: string;
  description: string;
  difficulty: DifficultyType;
  theme: ThemeType;
  gameMode: MapGameMode;
  timeLimitSec?: number;
  disableBottomDeathLine?: boolean;
  customTheme?: CustomTheme;
  themeZones?: ThemeZone[];
  music?: GameMap['music'];
  verified?: boolean;
  elements: LevelElement[];
  cursors: Record<string, CollabCursor>;
  peerIds?: string[];
  revision: number;
  updatedById: string;
  updatedByName: string;
  updatedAt: string;
}

const SESSION_PEER_ID_KEY = 'cag_collab_session_peer_id';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const PUBLIC_TRACKERS = [
  'wss://tracker.openwebtorrent.com',
  'wss://tracker.webtorrent.dev',
];

export function getCollabPeerId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_PEER_ID_KEY);
    if (!id) {
      id = `cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_PEER_ID_KEY, id);
    }
    return id;
  } catch {
    return `cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

let opSeq = 0;
export function createCollabOpId(): string {
  opSeq += 1;
  return `${getCollabPeerId()}_${Date.now().toString(36)}_${opSeq.toString(36)}`;
}

// Active singleton session state
let ws: WebSocket | null = null;
let connectPromise: Promise<WebSocket> | null = null;
let pingTimer: number | null = null;
let pongWatchTimer: number | null = null;
let lastPongAt = 0;
let reconnectTimer: number | null = null;
let reconnectAttempts = 0;
let intentionalLeave = false;

let activeMapId: string | null = null;
let activeScope: CollabScope = 'wifi';
let activeJoinMeta: {
  mapId: string;
  creatorId: string;
  name: string;
  avatar: AvatarConfig;
  initialMap?: Partial<GameMap>;
} | null = null;
let activeSession: MapCollabSession | null = null;
const liveCursors = new Map<string, CollabCursor>();

// Op deduplication ring set
const seenOpIds = new Set<string>();
const seenOpOrder: string[] = [];
function markOpSeen(opId: string): boolean {
  if (!opId) return true;
  if (seenOpIds.has(opId)) return false;
  seenOpIds.add(opId);
  seenOpOrder.push(opId);
  if (seenOpOrder.length > 600) {
    const oldest = seenOpOrder.shift();
    if (oldest) seenOpIds.delete(oldest);
  }
  return true;
}

// WebRTC Peer-to-Peer mesh state (for 'online' scope)
interface RtcCollabPeer {
  pc: RTCPeerConnection;
  cursorChannel: RTCDataChannel | null;
  opsChannel: RTCDataChannel | null;
  makingOffer: boolean;
}
const rtcPeers = new Map<string, RtcCollabPeer>();
const pendingIce = new Map<string, RTCIceCandidateInit[]>();
const trackerSockets: WebSocket[] = [];
let serverlessMode = false;

// Callback subscriptions
export interface CollabCallbacks {
  onSession?: (session: MapCollabSession) => void;
  onRemoteOp?: (op: CollabOp, fromPeerId: string, revision?: number) => void;
  onCursors?: (cursors: CollabCursor[]) => void;
  onTransport?: (status: CollabTransportStatus) => void;
}

let activeCallbacks: CollabCallbacks = {};
const transportListeners = new Set<(status: CollabTransportStatus) => void>();

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/map-collab`;
}

export function getCollabTransportStatus(): CollabTransportStatus {
  let openP2p = 0;
  for (const entry of rtcPeers.values()) {
    if (
      (entry.opsChannel && entry.opsChannel.readyState === 'open') ||
      (entry.cursorChannel && entry.cursorChannel.readyState === 'open')
    ) {
      openP2p += 1;
    }
  }
  const wsOpen = Boolean(ws && ws.readyState === WebSocket.OPEN);
  if (serverlessMode) {
    return { mode: 'webrtc-serverless', p2pPeers: openP2p, connected: openP2p > 0 || wsOpen };
  }
  if (activeScope === 'online' && openP2p > 0) {
    return { mode: 'webrtc-p2p', p2pPeers: openP2p, connected: true };
  }
  return {
    mode: activeScope === 'online' ? 'online-ws' : 'wifi-ws',
    p2pPeers: openP2p,
    connected: wsOpen,
  };
}

function notifyTransport() {
  const status = getCollabTransportStatus();
  activeCallbacks.onTransport?.(status);
  for (const cb of transportListeners) {
    cb(status);
  }
}

export function subscribeCollabTransport(cb: (status: CollabTransportStatus) => void): () => void {
  transportListeners.add(cb);
  cb(getCollabTransportStatus());
  return () => {
    transportListeners.delete(cb);
  };
}

function emitCursors() {
  const myPeer = getCollabPeerId();
  const now = Date.now();
  const list: CollabCursor[] = [];
  for (const [pid, c] of liveCursors.entries()) {
    if (pid === myPeer) continue;
    if (now - (c.updatedAt || 0) > 35_000) {
      liveCursors.delete(pid);
      continue;
    }
    list.push(c);
  }
  activeCallbacks.onCursors?.(list);
}

function cleanupServerlessTrackers() {
  serverlessMode = false;
  while (trackerSockets.length > 0) {
    const s = trackerSockets.pop();
    try {
      s?.close();
    } catch {}
  }
}

function cleanupAllRtcPeers() {
  for (const entry of rtcPeers.values()) {
    try {
      entry.cursorChannel?.close();
    } catch {}
    try {
      entry.opsChannel?.close();
    } catch {}
    try {
      entry.pc.close();
    } catch {}
  }
  rtcPeers.clear();
  pendingIce.clear();
  cleanupServerlessTrackers();
  notifyTransport();
}

function cleanupRtcPeer(peerId: string) {
  const entry = rtcPeers.get(peerId);
  if (!entry) return;
  try {
    entry.cursorChannel?.close();
  } catch {}
  try {
    entry.opsChannel?.close();
  } catch {}
  try {
    entry.pc.close();
  } catch {}
  rtcPeers.delete(peerId);
  pendingIce.delete(peerId);
  notifyTransport();
}

function sendRtcSignal(targetId: string, signal: any) {
  if (!activeMapId || !ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(
    JSON.stringify({
      type: 'rtc_signal',
      mapId: activeMapId,
      fromId: getCollabPeerId(),
      targetId,
      signal,
    })
  );
}

function handleIncomingRemoteOp(fromPeerId: string, op: CollabOp, revision?: number) {
  if (!op || !op.kind) return;
  if (op.opId && !markOpSeen(op.opId)) return;
  if (fromPeerId === getCollabPeerId()) return;
  activeCallbacks.onRemoteOp?.(op, fromPeerId, revision);
}

function bindCollabDataChannel(peerId: string, entry: RtcCollabPeer, channel: RTCDataChannel) {
  if (channel.label === 'collab_cursor') {
    entry.cursorChannel = channel;
    channel.onopen = () => notifyTransport();
    channel.onclose = () => notifyTransport();
    channel.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || ''));
        if (msg?.type === 'cursor' && msg.cursor) {
          const c = msg.cursor as CollabCursor;
          const key = c.peerId || c.id || peerId;
          if (key === getCollabPeerId()) return;
          liveCursors.set(key, { ...c, updatedAt: Date.now() });
          emitCursors();
        }
      } catch {}
    };
  } else if (channel.label === 'collab_ops') {
    entry.opsChannel = channel;
    channel.onopen = () => notifyTransport();
    channel.onclose = () => notifyTransport();
    channel.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || ''));
        if (msg?.type === 'op' && msg.op) {
          handleIncomingRemoteOp(String(msg.fromPeerId || peerId), msg.op as CollabOp, msg.revision);
        }
      } catch {}
    };
  }
}

function ensureRtcPeer(peerId: string, initiateOffer: boolean): RtcCollabPeer {
  const existing = rtcPeers.get(peerId);
  if (existing) return existing;

  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const entry: RtcCollabPeer = {
    pc,
    cursorChannel: null,
    opsChannel: null,
    makingOffer: false,
  };
  rtcPeers.set(peerId, entry);

  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      sendRtcSignal(peerId, { kind: 'ice', candidate: ev.candidate.toJSON() });
    }
  };

  pc.ondatachannel = (ev) => {
    bindCollabDataChannel(peerId, entry, ev.channel);
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      notifyTransport();
    }
  };

  if (initiateOffer) {
    const cursorCh = pc.createDataChannel('collab_cursor', { ordered: false, maxRetransmits: 0 });
    const opsCh = pc.createDataChannel('collab_ops', { ordered: true });
    bindCollabDataChannel(peerId, entry, cursorCh);
    bindCollabDataChannel(peerId, entry, opsCh);

    entry.makingOffer = true;
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .then(() => {
        if (pc.localDescription) {
          sendRtcSignal(peerId, { kind: 'sdp', description: pc.localDescription });
        }
      })
      .catch(() => {})
      .finally(() => {
        entry.makingOffer = false;
      });
  }

  return entry;
}

async function handleIncomingRtcSignal(fromId: string, signal: any) {
  if (!signal || typeof signal !== 'object') return;
  const myId = getCollabPeerId();
  if (!fromId || fromId === myId) return;

  const entry = ensureRtcPeer(fromId, false);
  const pc = entry.pc;

  try {
    if (signal.kind === 'sdp' && signal.description) {
      const desc = signal.description as RTCSessionDescriptionInit;
      const polite = myId > fromId;
      const offerCollision =
        desc.type === 'offer' && (entry.makingOffer || pc.signalingState !== 'stable');
      if (offerCollision && !polite) {
        return;
      }

      await pc.setRemoteDescription(new RTCSessionDescription(desc));

      const queued = pendingIce.get(fromId);
      if (queued && queued.length > 0) {
        pendingIce.delete(fromId);
        for (const cand of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
      }

      if (desc.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          sendRtcSignal(fromId, { kind: 'sdp', description: pc.localDescription });
        }
      }
    } else if (signal.kind === 'ice' && signal.candidate) {
      if (!pc.remoteDescription) {
        const list = pendingIce.get(fromId) || [];
        list.push(signal.candidate);
        pendingIce.set(fromId, list);
      } else {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
      }
    }
  } catch {
    // WebSocket fallback handles delivery seamlessly if WebRTC fails on restrictive NATs
  }
}

function syncRtcMeshForPeers(peerIds: string[] | undefined, scope: CollabScope) {
  if (scope !== 'online' || typeof RTCPeerConnection === 'undefined') {
    if (rtcPeers.size > 0 && scope !== 'online') {
      cleanupAllRtcPeers();
    }
    return;
  }

  const myId = getCollabPeerId();
  const remoteIds = (peerIds || []).filter((id) => id && id !== myId);
  const remoteSet = new Set(remoteIds);

  for (const existingId of Array.from(rtcPeers.keys())) {
    if (!remoteSet.has(existingId)) {
      cleanupRtcPeer(existingId);
    }
  }

  for (const pid of remoteIds) {
    if (!rtcPeers.has(pid)) {
      ensureRtcPeer(pid, myId < pid);
    }
  }
}

async function computeCollabInfoHash(mapId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`levelcraft-collab-v1:${mapId}`);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  const arr = new Uint8Array(digest);
  let out = '';
  for (let i = 0; i < arr.length; i++) {
    out += String.fromCharCode(arr[i]);
  }
  return out;
}

async function connectServerlessFallback(mapId: string): Promise<void> {
  if (typeof RTCPeerConnection === 'undefined' || !crypto?.subtle) return;
  if (trackerSockets.length > 0) return;
  serverlessMode = true;
  notifyTransport();

  const infoHash = await computeCollabInfoHash(mapId);
  const myPeer = getCollabPeerId();
  const peerIdStr = (`LC${myPeer}00000000000000000000`).slice(0, 20);
  const offeredMap = new Map<string, RtcCollabPeer>();

  for (const url of PUBLIC_TRACKERS) {
    try {
      const tWs = new WebSocket(url);
      trackerSockets.push(tWs);

      tWs.onopen = async () => {
        const offers: Array<{ offer_id: string; offer: { type: string; sdp: string } }> = [];
        const offerId = `off_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        const entry: RtcCollabPeer = { pc, cursorChannel: null, opsChannel: null, makingOffer: false };
        const cursorCh = pc.createDataChannel('collab_cursor', { ordered: false, maxRetransmits: 0 });
        const opsCh = pc.createDataChannel('collab_ops', { ordered: true });
        bindCollabDataChannel(`srv_${offerId}`, entry, cursorCh);
        bindCollabDataChannel(`srv_${offerId}`, entry, opsCh);

        await pc.setLocalDescription(await pc.createOffer());
        await new Promise<void>((res) => {
          if (pc.iceGatheringState === 'complete') return res();
          const t = window.setTimeout(res, 900);
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') {
              window.clearTimeout(t);
              res();
            }
          };
        });
        if (pc.localDescription?.sdp) {
          offeredMap.set(offerId, entry);
          offers.push({
            offer_id: offerId,
            offer: { type: 'offer', sdp: pc.localDescription.sdp },
          });
        }

        if (tWs.readyState === WebSocket.OPEN) {
          tWs.send(
            JSON.stringify({
              action: 'announce',
              info_hash: infoHash,
              peer_id: peerIdStr,
              numwant: 8,
              uploaded: 0,
              downloaded: 0,
              left: 1,
              offers,
            })
          );
        }
      };

      tWs.onmessage = async (ev) => {
        let data: any;
        try {
          data = JSON.parse(String(ev.data || ''));
        } catch {
          return;
        }
        if (data.offer && data.offer_id && data.peer_id && data.peer_id !== peerIdStr) {
          const entry = ensureRtcPeer(String(data.peer_id), false);
          await entry.pc.setRemoteDescription(new RTCSessionDescription(data.offer));
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          await new Promise<void>((res) => {
            if (entry.pc.iceGatheringState === 'complete') return res();
            const t = window.setTimeout(res, 900);
            entry.pc.onicegatheringstatechange = () => {
              if (entry.pc.iceGatheringState === 'complete') {
                window.clearTimeout(t);
                res();
              }
            };
          });
          if (tWs.readyState === WebSocket.OPEN && entry.pc.localDescription) {
            tWs.send(
              JSON.stringify({
                action: 'announce',
                info_hash: infoHash,
                peer_id: peerIdStr,
                to_peer_id: data.peer_id,
                answer: { type: 'answer', sdp: entry.pc.localDescription.sdp },
                offer_id: data.offer_id,
              })
            );
          }
        } else if (data.answer && data.offer_id && data.peer_id && data.peer_id !== peerIdStr) {
          const pending = offeredMap.get(String(data.offer_id));
          if (pending) {
            offeredMap.delete(String(data.offer_id));
            rtcPeers.set(String(data.peer_id), pending);
            await pending.pc.setRemoteDescription(new RTCSessionDescription(data.answer)).catch(() => {});
          }
        }
      };
    } catch {}
  }
}

function stopHeartbeat() {
  if (pingTimer !== null) {
    window.clearInterval(pingTimer);
    pingTimer = null;
  }
  if (pongWatchTimer !== null) {
    window.clearInterval(pongWatchTimer);
    pongWatchTimer = null;
  }
}

function clearReconnectTimer() {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect() {
  if (intentionalLeave || !activeJoinMeta || reconnectTimer !== null) return;
  const delayMs = Math.min(8000, 700 * Math.pow(1.45, Math.min(reconnectAttempts, 6)));
  reconnectAttempts += 1;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (intentionalLeave || !activeJoinMeta) return;
    ensureSocket().catch(() => {
      scheduleReconnect();
    });
  }, delayMs);
}

function startHeartbeat(socket: WebSocket) {
  stopHeartbeat();
  lastPongAt = Date.now();
  pingTimer = window.setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'ping' }));
    }
  }, 10_000);
  pongWatchTimer = window.setInterval(() => {
    if (socket.readyState === WebSocket.OPEN && Date.now() - lastPongAt > 26_000) {
      try {
        socket.close();
      } catch {}
    }
  }, 6_000);
}

function sendJoinPayload(socket: WebSocket) {
  if (socket.readyState !== WebSocket.OPEN || !activeJoinMeta) return;
  socket.send(
    JSON.stringify({
      type: 'join_collab',
      mapId: activeJoinMeta.mapId,
      peerId: getCollabPeerId(),
      creatorId: activeJoinMeta.creatorId,
      name: activeJoinMeta.name,
      avatar: activeJoinMeta.avatar,
      scope: activeScope,
      initialMap: activeJoinMeta.initialMap,
    })
  );
}

function handleServerMessage(msg: any) {
  if (!msg || typeof msg.type !== 'string') return;
  lastPongAt = Date.now();
  if (msg.type === 'pong') return;

  if (msg.type === 'collab_state' && msg.session) {
    const sess = msg.session as MapCollabSession;
    activeSession = sess;
    if (sess.scope === 'wifi' || sess.scope === 'online') {
      activeScope = sess.scope;
    }
    if (sess.cursors) {
      liveCursors.clear();
      const myPeer = getCollabPeerId();
      for (const [pid, c] of Object.entries(sess.cursors)) {
        if (pid !== myPeer && c) {
          liveCursors.set(pid, c);
        }
      }
      emitCursors();
    }
    syncRtcMeshForPeers(sess.peerIds, activeScope);
    activeCallbacks.onSession?.(sess);
    notifyTransport();
    return;
  }

  if (msg.type === 'collab_peers') {
    if (msg.scope === 'wifi' || msg.scope === 'online') {
      activeScope = msg.scope;
    }
    if (msg.cursors) {
      liveCursors.clear();
      const myPeer = getCollabPeerId();
      for (const [pid, c] of Object.entries(msg.cursors as Record<string, CollabCursor>)) {
        if (pid !== myPeer && c) {
          liveCursors.set(pid, c);
        }
      }
      emitCursors();
    }
    syncRtcMeshForPeers(msg.peerIds, activeScope);
    notifyTransport();
    return;
  }

  if (msg.type === 'cursor_update' && msg.cursor) {
    const c = msg.cursor as CollabCursor;
    const key = c.peerId || c.id;
    if (key && key !== getCollabPeerId()) {
      liveCursors.set(key, c);
      emitCursors();
    }
    return;
  }

  if (msg.type === 'cursor_remove' && msg.peerId) {
    liveCursors.delete(String(msg.peerId));
    cleanupRtcPeer(String(msg.peerId));
    syncRtcMeshForPeers(msg.peerIds, activeScope);
    emitCursors();
    return;
  }

  if (msg.type === 'collab_op' && msg.op) {
    handleIncomingRemoteOp(String(msg.fromPeerId || ''), msg.op as CollabOp, msg.revision);
    return;
  }

  if (msg.type === 'rtc_signal') {
    handleIncomingRtcSignal(String(msg.fromId || ''), msg.signal);
  }
}

function ensureSocket(): Promise<WebSocket> {
  if (ws && ws.readyState === WebSocket.OPEN) {
    return Promise.resolve(ws);
  }
  if (connectPromise) return connectPromise;

  connectPromise = new Promise<WebSocket>((resolve, reject) => {
    const socket = new WebSocket(getWsUrl());
    let settled = false;

    const failTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        connectPromise = null;
        try {
          socket.close();
        } catch {}
        reject(new Error('Collab connection timed out.'));
      }
    }, 6000);

    socket.onopen = () => {
      window.clearTimeout(failTimer);
      ws = socket;
      connectPromise = null;
      reconnectAttempts = 0;
      clearReconnectTimer();
      cleanupServerlessTrackers();
      startHeartbeat(socket);
      if (activeJoinMeta) {
        sendJoinPayload(socket);
      }
      notifyTransport();
      if (!settled) {
        settled = true;
        resolve(socket);
      }
    };

    socket.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data || ''));
        handleServerMessage(parsed);
      } catch {}
    };

    socket.onerror = () => {
      if (!settled) {
        window.clearTimeout(failTimer);
        settled = true;
        connectPromise = null;
        reject(new Error('Collab WebSocket error.'));
      }
    };

    socket.onclose = () => {
      if (ws === socket) {
        ws = null;
        stopHeartbeat();
        notifyTransport();
      }
      if (!intentionalLeave && activeJoinMeta) {
        scheduleReconnect();
        if (activeScope === 'online') {
          connectServerlessFallback(activeJoinMeta.mapId).catch(() => {});
        }
      }
    };
  });

  return connectPromise;
}

if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !intentionalLeave && activeJoinMeta) {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        ensureSocket().catch(() => {});
      }
    }
  });
  window.addEventListener('online', () => {
    if (!intentionalLeave && activeJoinMeta && (!ws || ws.readyState !== WebSocket.OPEN)) {
      ensureSocket().catch(() => {});
    }
  });
}

// Join real-time collaboration for a map (Wi-Fi WS + Online WebRTC P2P)
export async function joinCollabSession(
  params: {
    mapId: string;
    creatorId: string;
    name: string;
    avatar: AvatarConfig;
    scope?: CollabScope;
    initialMap?: Partial<GameMap>;
  },
  callbacks: CollabCallbacks
): Promise<void> {
  if (!params.mapId) return;
  intentionalLeave = false;
  activeMapId = params.mapId;
  if (params.scope === 'wifi' || params.scope === 'online') {
    activeScope = params.scope;
  }
  activeJoinMeta = {
    mapId: params.mapId,
    creatorId: params.creatorId,
    name: params.name,
    avatar: stripLocalSkinFromAvatar(params.avatar),
    initialMap: params.initialMap,
  };
  activeCallbacks = callbacks;

  try {
    const socket = await ensureSocket();
    sendJoinPayload(socket);
  } catch {
    if (activeScope === 'online') {
      await connectServerlessFallback(params.mapId);
    }
    scheduleReconnect();
  }
}

export function leaveCollabSession(): void {
  intentionalLeave = true;
  clearReconnectTimer();
  if (ws && ws.readyState === WebSocket.OPEN && activeMapId) {
    try {
      ws.send(JSON.stringify({ type: 'leave_collab', mapId: activeMapId, peerId: getCollabPeerId() }));
    } catch {}
  }
  activeMapId = null;
  activeJoinMeta = null;
  activeSession = null;
  activeCallbacks = {};
  liveCursors.clear();
  cleanupAllRtcPeers();
  notifyTransport();
}

export function getCollabScope(): CollabScope {
  return activeScope;
}

export function setCollabScope(mapId: string, scope: CollabScope): void {
  activeScope = scope;
  if (scope === 'wifi') {
    cleanupAllRtcPeers();
  } else if (activeSession?.peerIds) {
    syncRtcMeshForPeers(activeSession.peerIds, 'online');
  }
  if (ws && ws.readyState === WebSocket.OPEN && mapId) {
    ws.send(JSON.stringify({ type: 'set_transport', mapId, scope }));
  }
  notifyTransport();
}

export function sendCollabOp(
  mapId: string,
  creatorId: string,
  creatorName: string,
  op: CollabOp
): void {
  if (!mapId) return;
  if (op.opId) markOpSeen(op.opId);
  const myPeer = getCollabPeerId();

  // 1. Instant WebRTC P2P DataChannel broadcast in Online mode
  if (activeScope === 'online') {
    const p2pRaw = JSON.stringify({
      type: 'op',
      mapId,
      fromPeerId: myPeer,
      fromCreatorId: creatorId,
      fromName: creatorName,
      op,
    });
    for (const entry of rtcPeers.values()) {
      if (entry.opsChannel && entry.opsChannel.readyState === 'open') {
        try {
          entry.opsChannel.send(p2pRaw);
        } catch {}
      }
    }
  }

  // 2. Instant WebSocket broadcast + authoritative room state update
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(
        JSON.stringify({
          type: 'collab_op',
          mapId,
          peerId: myPeer,
          creatorId,
          creatorName,
          op,
        })
      );
    } catch {}
  }
}

export function sendCollabCursor(
  mapId: string,
  myAvatar: AvatarConfig,
  x: number,
  y: number,
  tool?: string,
  opts?: {
    creatorId?: string;
    mode?: 'editing' | 'verifying';
    facing?: 'left' | 'right';
    isDead?: boolean;
  }
): void {
  if (!mapId) return;
  const myPeer = getCollabPeerId();
  const creatorId = (opts?.creatorId || getMyCreatorId() || '').trim() || undefined;
  const cleanAvatar = stripLocalSkinFromAvatar(myAvatar);
  const cursor: CollabCursor = {
    id: myPeer,
    peerId: myPeer,
    ...(creatorId ? { creatorId } : {}),
    name: cleanAvatar.name || 'Creator',
    avatar: cleanAvatar,
    x: Math.round(x),
    y: Math.round(y),
    ...(tool ? { tool } : {}),
    ...(opts?.mode ? { mode: opts.mode } : {}),
    ...(opts?.facing ? { facing: opts.facing } : {}),
    ...(typeof opts?.isDead === 'boolean' ? { isDead: opts.isDead } : {}),
    updatedAt: Date.now(),
  };

  if (activeScope === 'online') {
    const p2pRaw = JSON.stringify({ type: 'cursor', cursor });
    for (const entry of rtcPeers.values()) {
      if (entry.cursorChannel && entry.cursorChannel.readyState === 'open') {
        try {
          entry.cursorChannel.send(p2pRaw);
        } catch {}
      }
    }
  }

  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(
        JSON.stringify({
          type: 'cursor_move',
          mapId,
          peerId: myPeer,
          ...(creatorId ? { creatorId } : {}),
          name: cleanAvatar.name || 'Creator',
          avatar: cleanAvatar,
          x: cursor.x,
          y: cursor.y,
          ...(tool ? { tool } : {}),
          ...(opts?.mode ? { mode: opts.mode } : {}),
          ...(opts?.facing ? { facing: opts.facing } : {}),
          ...(typeof opts?.isDead === 'boolean' ? { isDead: opts.isDead } : {}),
        })
      );
    } catch {}
  }
}

export async function saveCollabDraftToCloud(
  map: GameMap,
  opts?: { revision?: number; updatedById?: string; updatedByName?: string }
): Promise<boolean> {
  if (!map || !map.id) return false;
  if (isLocalAccountMode() || map.localOnly) return false;
  const isShared = Boolean(
    map.isSharedCollab ||
      (map.collaborators && map.collaborators.length > 1) ||
      (map.collaboratorIds && map.collaboratorIds.length > 1)
  );
  if (!isShared) return false;

  const myCreatorId = getMyCreatorId();
  const myName = getCurrentUsername().trim() || 'Creator';
  const ownerId =
    map.authorId && map.authorId !== 'unknown' && map.authorId !== 'imported'
      ? map.authorId
      : myCreatorId;
  const ownerName = (map.authorName || myName).trim().slice(0, 32) || 'Creator';

  const collabList: MapCollaborator[] =
    Array.isArray(map.collaborators) && map.collaborators.length > 0
      ? map.collaborators
      : [{ id: ownerId, name: ownerName }];

  const collabIds = Array.from(
    new Set(
      [
        ...(Array.isArray(map.collaboratorIds) ? map.collaboratorIds : []),
        ...collabList.map((c) => c.id),
        ownerId,
      ].filter(Boolean)
    )
  );

  const elementsJson = JSON.stringify(Array.isArray(map.elements) ? map.elements : []);
  if (elementsJson.length > 200000) {
    console.warn('Collaborative draft elementsJson exceeds blueprint 200KB limit; skipping cloud draft write.');
    return false;
  }

  const nowIso = new Date().toISOString();
  const payload: Record<string, any> = {
    mapId: String(map.id).slice(0, 64),
    ownerId: String(ownerId).slice(0, 128),
    ownerName,
    isShared: true,
    collaboratorsJson: JSON.stringify(collabList).slice(0, 16000),
    collaboratorIds: collabIds,
    title:
      censorMapTitleForDisplay((map.title || 'Untitled Map').trim().slice(0, 60), 'Untitled Map') ||
      'Untitled Map',
    description: (map.description || '').slice(0, 240),
    difficulty: map.difficulty || 'Normal',
    theme: map.theme || 'Grassland',
    gameMode: map.gameMode || 'classic',
    ...(map.timeLimitSec ? { timeLimitSec: Number(map.timeLimitSec) } : {}),
    disableBottomDeathLine: Boolean(map.disableBottomDeathLine),
    customThemeJson: map.customTheme ? JSON.stringify(map.customTheme).slice(0, 4000) : '',
    themeZonesJson:
      map.themeZones && map.themeZones.length > 0
        ? JSON.stringify(map.themeZones).slice(0, 12000)
        : '',
    musicJson:
      map.music && map.music.source !== 'none'
        ? JSON.stringify(map.music).slice(0, 650000)
        : '',
    elementsJson,
    verified: Boolean(map.verified),
    ...(typeof map.verifiedTimeMs === 'number' ? { verifiedTimeMs: map.verifiedTimeMs } : {}),
    revision: typeof opts?.revision === 'number' ? opts.revision : Date.now(),
    updatedById: (opts?.updatedById || myCreatorId).slice(0, 128),
    updatedByName: (opts?.updatedByName || myName).slice(0, 32),
    createdAt: map.createdAt || nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'map_collab', map.id), payload, { merge: true });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `map_collab/${map.id}`);
    return false;
  }
}

function hydrateCloudCollabDoc(docId: string, data: Record<string, any>): GameMap {
  let elements: LevelElement[] = [];
  if (typeof data.elementsJson === 'string' && data.elementsJson) {
    try {
      const parsed = JSON.parse(data.elementsJson);
      if (Array.isArray(parsed)) elements = parsed;
    } catch {}
  } else if (Array.isArray(data.elements)) {
    elements = data.elements;
  }

  let collaborators: MapCollaborator[] = [];
  if (typeof data.collaboratorsJson === 'string' && data.collaboratorsJson) {
    try {
      const parsed = JSON.parse(data.collaboratorsJson);
      if (Array.isArray(parsed)) collaborators = parsed;
    } catch {}
  } else if (Array.isArray(data.collaborators)) {
    collaborators = data.collaborators;
  }

  let customTheme: CustomTheme | undefined;
  if (typeof data.customThemeJson === 'string' && data.customThemeJson) {
    try {
      customTheme = JSON.parse(data.customThemeJson);
    } catch {}
  }

  let themeZones: ThemeZone[] | undefined;
  if (typeof data.themeZonesJson === 'string' && data.themeZonesJson) {
    try {
      const parsed = JSON.parse(data.themeZonesJson);
      if (Array.isArray(parsed) && parsed.length > 0) themeZones = parsed;
    } catch {}
  }

  let music: GameMap['music'] | undefined;
  if (typeof data.musicJson === 'string' && data.musicJson) {
    try {
      const parsed = JSON.parse(data.musicJson);
      if (parsed && typeof parsed === 'object' && typeof parsed.source === 'string') {
        music = parsed;
      }
    } catch {}
  }

  const ownerId = String(data.ownerId || 'creator');
  const ownerName = String(data.ownerName || 'Creator');
  const collabIds = Array.isArray(data.collaboratorIds)
    ? data.collaboratorIds.map(String)
    : Array.from(new Set([ownerId, ...collaborators.map((c) => c.id)].filter(Boolean)));

  return {
    id: String(data.mapId || docId),
    title: String(data.title || 'Shared Map'),
    description: String(data.description || ''),
    authorName: ownerName,
    authorId: ownerId,
    collaborators: collaborators.length > 0 ? collaborators : [{ id: ownerId, name: ownerName }],
    collaboratorIds: collabIds,
    isSharedCollab: Boolean(data.isShared ?? true),
    disableBottomDeathLine: Boolean(data.disableBottomDeathLine),
    elements,
    ...(music ? { music } : {}),
    verified: Boolean(data.verified),
    ...(typeof data.verifiedTimeMs === 'number' ? { verifiedTimeMs: data.verifiedTimeMs } : {}),
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    difficulty: (data.difficulty || 'Normal') as DifficultyType,
    theme: (data.theme || 'Grassland') as ThemeType,
    gameMode: (data.gameMode || 'classic') as MapGameMode,
    ...(data.timeLimitSec ? { timeLimitSec: Number(data.timeLimitSec) } : {}),
    ...(customTheme ? { customTheme } : {}),
    ...(themeZones ? { themeZones } : {}),
    createdAt: String(data.updatedAt || data.createdAt || new Date().toISOString()),
  };
}

export async function fetchCollabDraftFromCloud(mapId: string): Promise<GameMap | null> {
  const candidates = getMapIdCandidates(mapId);
  if (candidates.length === 0) return null;
  try {
    for (const candidateId of candidates) {
      const snap = await getDoc(doc(db, 'map_collab', candidateId));
      if (snap.exists()) {
        return hydrateCloudCollabDoc(snap.id, snap.data());
      }
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `map_collab/${candidates[0]}`);
    return null;
  }
}

export async function fetchMyCollabDraftsFromCloud(
  username: string,
  userId?: string
): Promise<GameMap[]> {
  const effectiveId = (userId || getMyCreatorId() || '').trim();
  const normalizedUser = (username || getCurrentUsername() || '').trim().toLowerCase();
  const byId = new Map<string, GameMap>();

  try {
    const queries = [];
    if (effectiveId) {
      queries.push(getDocs(query(collection(db, 'map_collab'), where('collaboratorIds', 'array-contains', effectiveId))));
      queries.push(getDocs(query(collection(db, 'map_collab'), where('ownerId', '==', effectiveId))));
    }
    if (normalizedUser && normalizedUser !== 'white square' && normalizedUser !== 'creator' && normalizedUser !== 'player') {
      const normalizedId = normalizedUser.replace(/[^a-z0-9_-]/g, '_');
      if (normalizedId && normalizedId !== effectiveId) {
        queries.push(getDocs(query(collection(db, 'map_collab'), where('collaboratorIds', 'array-contains', normalizedId))));
      }
    }

    const snaps = await Promise.all(queries);
    snaps.forEach((snap) => {
      snap.forEach((d) => {
        const hydrated = hydrateCloudCollabDoc(d.id, d.data());
        byId.set(hydrated.id, hydrated);
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'map_collab');
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function shareMapWithUser(
  map: GameMap,
  ownerAvatar: AvatarConfig,
  targetUser: { id: string; name: string; avatar: AvatarConfig },
  scope: CollabScope = activeScope
): Promise<{ collaborators: MapCollaborator[]; collaboratorIds: string[]; session?: MapCollabSession }> {
  if (isLocalAccountMode() || map.localOnly) {
    throw new Error(
      'Local accounts cannot share maps with other players. Make your account public in Settings first.'
    );
  }
  const cleanOwnerAvatar = stripLocalSkinFromAvatar(ownerAvatar);
  const cleanTargetUser = {
    ...targetUser,
    avatar: stripLocalSkinFromAvatar(targetUser.avatar),
  };
  const res = await fetch('/api/map-collab/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ map, ownerAvatar: cleanOwnerAvatar, targetUser: cleanTargetUser, scope }),
  });

  if (res.ok) {
    const data = await res.json();
    const collaborators = Array.isArray(data.collaborators) ? data.collaborators : [];
    const collaboratorIds = Array.isArray(data.collaboratorIds) ? data.collaboratorIds : [];
    const session = data.session as MapCollabSession | undefined;
    await saveCollabDraftToCloud(
      {
        ...map,
        collaborators,
        collaboratorIds,
        isSharedCollab: true,
      },
      { revision: session?.revision || 1 }
    );
    return {
      collaborators,
      collaboratorIds,
      session,
    };
  }

  // Fallback local collaborator merge if server is temporarily offline
  const myId = getMyCreatorId();
  const ownerId =
    map.authorId && map.authorId !== 'unknown' && map.authorId !== 'imported'
      ? map.authorId
      : myId;
  const ownerName = (map.authorName || cleanOwnerAvatar.name || 'Creator').trim();
  const list: MapCollaborator[] = map.collaborators?.length
    ? [...map.collaborators]
    : [{ id: ownerId, name: ownerName, avatar: cleanOwnerAvatar }];

  if (!list.some((c) => c.id === cleanTargetUser.id || c.name.trim().toLowerCase() === cleanTargetUser.name.trim().toLowerCase())) {
    list.push({ id: cleanTargetUser.id, name: cleanTargetUser.name, avatar: cleanTargetUser.avatar });
  }
  const collaboratorIds = Array.from(new Set(list.map((c) => c.id).filter(Boolean)));
  await saveCollabDraftToCloud({
    ...map,
    collaborators: list,
    collaboratorIds,
    isSharedCollab: true,
  });
  return {
    collaborators: list,
    collaboratorIds,
  };
}

export async function fetchSharedCollabMaps(username: string, userId?: string): Promise<GameMap[]> {
  try {
    const params = new URLSearchParams();
    if (username.trim()) params.set('username', username.trim());
    if (userId) params.set('userId', userId);
    const res = await fetch(`/api/map-collab/shared?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.maps) ? (data.maps as GameMap[]) : [];
  } catch {
    return [];
  }
}

export async function fetchCollabRoomSnapshot(mapId: string): Promise<GameMap | null> {
  if (!mapId) return null;
  try {
    const res = await fetch(`/api/map-collab/room/${encodeURIComponent(mapId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.map ? (data.map as GameMap) : null;
  } catch {
    return null;
  }
}

export async function deleteCollabRoomSnapshot(mapId: string): Promise<void> {
  if (!mapId) return;
  try {
    await fetch(`/api/map-collab/room/${encodeURIComponent(mapId)}`, { method: 'DELETE' });
  } catch {}
}
