// Party real-time multiplayer service (Rooms Wi-Fi LAN & Online WebRTC P2P + Relay & Static Cloud Fallback)
import { AvatarConfig, GameMap, GameWorld } from '../types';
import { stripLocalSkinFromAvatar } from './avatarStyle';
import { isLocalAccountMode } from './mapStorage';

export const DEFAULT_AVATAR: AvatarConfig = {
  name: 'Player',
  color: '#ffffff',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

export type PartyScope = 'wifi' | 'online';
export type PartyGameMode = 'free' | 'coop' | 'race';
export type PartyStatus = 'waiting' | 'starting' | 'playing' | 'ended' | 'closed';
export type PartyDeviceRole = 'tv_host' | 'phone_controller' | 'laptop_independent';
export type PartyTransportMode = 'websocket' | 'webrtc-p2p' | 'webrtc-serverless' | 'cloud-room';

export interface PartyTransportStatus {
  mode: PartyTransportMode;
  p2pPeers: number;
}

export interface ControllerInputState {
  dx: number;
  dy: number;
  jump: boolean;
  reset: boolean;
  updatedAt: number;
}

export interface RoomVoiceState {
  enabled: boolean;
  muted: boolean;
  error: string | null;
  activePeerIds: string[];
}

export interface PlayerPosition {
  x: number;
  y: number;
  vx: number;
  vy: number;
  faceRight: boolean;
  isDead: boolean;
  isInvisible?: boolean;
  /** body size multiplier (1 = normal, 2 = big, 0.5 = small) */
  scale?: number;
  finished: boolean;
  finishTime?: number;
  updatedAt: number;
}

export interface PartyPlayer {
  id: string;
  name: string;
  avatar: AvatarConfig;
  pos: PlayerPosition | null;
  deviceRole?: PartyDeviceRole;
  voiceEnabled?: boolean;
  joinedAt: number;
  disconnectedAt?: number;
}

export interface PartyPlayerFinish {
  id: string;
  name: string;
  finishTime: number;
  finishedAt: number;
  rank: number;
}

export interface PartyResults {
  winnerId?: string | null;
  winnerName?: string | null;
  hostFinished: boolean;
  guestFinished: boolean;
  hostTime?: number;
  guestTime?: number;
  playerFinishes?: Record<string, PartyPlayerFinish>;
  mode: PartyGameMode;
  endedAt: number;
}

export interface PartyMapSuggestion {
  mapId: string;
  mapTitle: string;
  mapData?: GameMap;
  worldId?: string;
  worldTitle?: string;
  worldData?: GameWorld;
  stageIndex?: number;
  byPlayerId: string;
  byPlayerName: string;
  ts: number;
}

export interface PartyData {
  id: string;
  scope?: PartyScope;
  originalHostId?: string;
  hostId: string;
  hostName: string;
  hostAvatar: AvatarConfig;
  guestId?: string | null;
  guestName?: string | null;
  guestAvatar?: AvatarConfig | null;
  players: Record<string, PartyPlayer>;
  playerCount?: number;
  maxPlayers?: number;
  discoverable?: boolean;
  gameMode: PartyGameMode;
  status: PartyStatus;
  roundId?: number;
  mapId: string;
  mapData: GameMap;
  worldData?: GameWorld | null;
  worldStageIndex?: number;
  peerMaps?: Record<string, { ownerId: string; ownerName: string; maps: GameMap[] }>;
  peerWorlds?: Record<string, { ownerId: string; ownerName: string; worlds: GameWorld[] }>;
  mapSuggestion?: PartyMapSuggestion | null;
  hostPos?: PlayerPosition | null;
  guestPos?: PlayerPosition | null;
  results?: PartyResults | null;
  createdAt: string;
  updatedAt: string;
}

export interface WifiDiscoverRoom {
  id: string;
  scope?: PartyScope;
  hostName: string;
  hostAvatar: AvatarConfig;
  mapTitle: string;
  mapTheme: string;
  worldTitle?: string;
  gameMode: PartyGameMode;
  status: PartyStatus;
  playerCount: number;
  maxPlayers?: number;
  createdAt: string;
}

export function normalizeRoomCode(code: string): string {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function formatRoomCode(code: string): string {
  const clean = normalizeRoomCode(code);
  if (clean.length === 6) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  }
  return clean;
}

function generateSixCharRoomCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  let out = '';
  for (let i = 0; i < 3; i++) {
    out += letters[Math.floor(Math.random() * letters.length)];
  }
  for (let i = 0; i < 3; i++) {
    out += digits[Math.floor(Math.random() * digits.length)];
  }
  return out;
}

const SESSION_PLAYER_ID_KEY = 'cag_wifi_session_player_id';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const PUBLIC_TRACKERS = [
  'wss://tracker.openwebtorrent.com',
  'wss://tracker.webtorrent.dev',
];

// Per-tab/device unique session ID so even two tabs on the same device play as distinct peers
export function getPartyPlayerId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_PLAYER_ID_KEY);
    if (!id) {
      id = `ply_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      sessionStorage.setItem(SESSION_PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return `ply_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

let ws: WebSocket | null = null;
let connectPromise: Promise<WebSocket> | null = null;
let pingTimer: number | null = null;
let pongWatchTimer: number | null = null;
let lastPongAt = 0;
let reconnectTimer: number | null = null;
let reconnectAttempts = 0;
let intentionalLeave = false;
let lastAvatarUsed: AvatarConfig = DEFAULT_AVATAR;
let lastRoleUsed: PartyDeviceRole = 'laptop_independent';

let activeParty: PartyData | null = null;
const livePeerPositions: Record<string, PlayerPosition> = {};
const lastLivePosRecvAt: Record<string, number> = {};
const liveControllerInputs = new Map<string, ControllerInputState>();

// WebRTC Peer-to-Peer mesh state (DataChannels for online + Audio voice tracks for both wifi & online)
interface RtcPeerEntry {
  pc: RTCPeerConnection;
  posChannel: RTCDataChannel | null;
  ctrlChannel: RTCDataChannel | null;
  audioEl: HTMLAudioElement | null;
  makingOffer: boolean;
}
const rtcPeers = new Map<string, RtcPeerEntry>();
const pendingIceCandidates = new Map<string, RTCIceCandidateInit[]>();

// Local microphone / room voice state
let localMicStream: MediaStream | null = null;
let roomVoiceEnabled = false;
let roomVoiceMuted = true;
let roomVoiceError: string | null = null;

// Optional serverless WebTorrent-tracker & Firestore Cloud Room fallback when Node WS is unreachable (e.g. cubioplay.com static host)
const trackerSockets: WebSocket[] = [];
let serverlessMode = false;
let cloudRoomMode = false;
let cloudRoomUnsub: (() => void) | null = null;
let cloudSignalUnsub: (() => void) | null = null;
let cloudInputsUnsub: (() => void) | null = null;
let cloudPositionsUnsub: (() => void) | null = null;
let cloudEventsUnsub: (() => void) | null = null;
const processedSignalIds = new Set<string>();
const processedCloudEventIds = new Set<string>();

type PartyListener = (party: PartyData | null) => void;
type PeerPosListener = (playerId: string, pos: PlayerPosition) => void;
type ControllerInputListener = (inputs: Map<string, ControllerInputState>) => void;
type RoomVoiceListener = (state: RoomVoiceState) => void;
type DiscoverListener = (rooms: WifiDiscoverRoom[]) => void;
type TransportListener = (status: PartyTransportStatus) => void;

const partyListeners = new Set<PartyListener>();
const peerPosListeners = new Set<PeerPosListener>();
const controllerInputListeners = new Set<ControllerInputListener>();
const roomVoiceListeners = new Set<RoomVoiceListener>();
const discoverListeners = new Set<DiscoverListener>();
const transportListeners = new Set<TransportListener>();

let pendingAction: {
  resolve: (party: PartyData) => void;
  reject: (err: Error) => void;
  timer: number;
} | null = null;

function clearPendingAction(errMsg?: string) {
  if (!pendingAction) return;
  window.clearTimeout(pendingAction.timer);
  const act = pendingAction;
  pendingAction = null;
  if (errMsg) {
    act.reject(new Error(errMsg));
  }
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/wifi-party`;
}

export function getTransportStatus(): PartyTransportStatus {
  let openP2pCount = 0;
  for (const entry of rtcPeers.values()) {
    if (entry.posChannel && entry.posChannel.readyState === 'open') {
      openP2pCount += 1;
    }
  }
  if (cloudRoomMode) {
    return { mode: openP2pCount > 0 ? 'webrtc-p2p' : 'cloud-room', p2pPeers: openP2pCount };
  }
  if (serverlessMode) {
    return { mode: 'webrtc-serverless', p2pPeers: openP2pCount };
  }
  if (openP2pCount > 0) {
    return { mode: 'webrtc-p2p', p2pPeers: openP2pCount };
  }
  return { mode: 'websocket', p2pPeers: 0 };
}

function notifyTransportListeners() {
  const status = getTransportStatus();
  for (const cb of transportListeners) {
    cb(status);
  }
}

export function getRoomVoiceState(): RoomVoiceState {
  const activePeerIds: string[] = [];
  if (activeParty?.players) {
    for (const p of Object.values(activeParty.players)) {
      if (p.voiceEnabled) activePeerIds.push(p.id);
    }
  }
  return {
    enabled: roomVoiceEnabled,
    muted: roomVoiceMuted,
    error: roomVoiceError,
    activePeerIds,
  };
}

function notifyRoomVoiceListeners() {
  const state = getRoomVoiceState();
  for (const cb of roomVoiceListeners) {
    cb(state);
  }
}

function notifyControllerInputListeners() {
  for (const cb of controllerInputListeners) {
    cb(liveControllerInputs);
  }
}

function stopLocalVoiceInternal() {
  if (localMicStream) {
    for (const track of localMicStream.getTracks()) {
      try {
        track.stop();
      } catch {}
    }
    localMicStream = null;
  }
  roomVoiceEnabled = false;
  roomVoiceMuted = true;
  roomVoiceError = null;
  notifyRoomVoiceListeners();
}

function cleanupServerlessTrackers() {
  serverlessMode = false;
  while (trackerSockets.length > 0) {
    const sock = trackerSockets.pop();
    try {
      sock?.close();
    } catch {}
  }
}

function cleanupCloudRoomSubscriptions() {
  cloudRoomMode = false;
  if (cloudRoomUnsub) {
    try {
      cloudRoomUnsub();
    } catch {}
    cloudRoomUnsub = null;
  }
  if (cloudSignalUnsub) {
    try {
      cloudSignalUnsub();
    } catch {}
    cloudSignalUnsub = null;
  }
  if (cloudInputsUnsub) {
    try {
      cloudInputsUnsub();
    } catch {}
    cloudInputsUnsub = null;
  }
  if (cloudPositionsUnsub) {
    try {
      cloudPositionsUnsub();
    } catch {}
    cloudPositionsUnsub = null;
  }
  if (cloudEventsUnsub) {
    try {
      cloudEventsUnsub();
    } catch {}
    cloudEventsUnsub = null;
  }
  processedSignalIds.clear();
  processedCloudEventIds.clear();
}

function cleanupAllRtcPeers() {
  for (const entry of rtcPeers.values()) {
    try {
      entry.posChannel?.close();
    } catch {}
    try {
      entry.ctrlChannel?.close();
    } catch {}
    if (entry.audioEl) {
      try {
        entry.audioEl.pause();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
      } catch {}
    }
    try {
      entry.pc.close();
    } catch {}
  }
  rtcPeers.clear();
  pendingIceCandidates.clear();
  cleanupServerlessTrackers();
  notifyTransportListeners();
}

function cleanupRtcPeer(peerId: string) {
  const entry = rtcPeers.get(peerId);
  if (!entry) return;
  try {
    entry.posChannel?.close();
  } catch {}
  try {
    entry.ctrlChannel?.close();
  } catch {}
  if (entry.audioEl) {
    try {
      entry.audioEl.pause();
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    } catch {}
  }
  try {
    entry.pc.close();
  } catch {}
  rtcPeers.delete(peerId);
  pendingIceCandidates.delete(peerId);
  notifyTransportListeners();
}

async function sendFirestoreSignal(targetId: string, signal: any) {
  if (!activeParty || !cloudRoomMode) return;
  try {
    const [{ db }, { doc, setDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const myId = getPartyPlayerId();
    const sigId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'wifi_rooms', activeParty.id, 'signals', `${myId}_to_${targetId}_${sigId}`), {
      fromId: myId,
      targetId,
      signalJson: JSON.stringify(signal),
      ts: Date.now(),
    });
  } catch {}
}

function sendRtcSignal(targetId: string, signal: any) {
  if (!activeParty) return;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: 'rtc_signal',
        code: activeParty.id,
        fromId: getPartyPlayerId(),
        targetId,
        signal,
      })
    );
  } else if (cloudRoomMode) {
    void sendFirestoreSignal(targetId, signal);
  }
}

function bindDataChannels(peerId: string, entry: RtcPeerEntry, channel: RTCDataChannel) {
  if (channel.label === 'pos') {
    entry.posChannel = channel;
    channel.onopen = () => {
      notifyTransportListeners();
    };
    channel.onclose = () => {
      notifyTransportListeners();
    };
    channel.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || ''));
        if (msg && msg.type === 'pos' && msg.pos) {
          const targetId = msg.playerId ? String(msg.playerId) : peerId;
          const pos = msg.pos as PlayerPosition;
          livePeerPositions[targetId] = pos;
          lastLivePosRecvAt[targetId] = performance.now();
          for (const cb of peerPosListeners) {
            cb(targetId, pos);
          }
        }
      } catch {}
    };
  } else if (channel.label === 'ctrl') {
    entry.ctrlChannel = channel;
    channel.onopen = () => {
      if (activeParty && activeParty.hostId === getPartyPlayerId() && !cloudRoomMode) {
        try {
          channel.send(JSON.stringify({ type: 'host_party_sync', party: activeParty }));
        } catch {}
      }
      notifyTransportListeners();
    };
    channel.onclose = () => {
      notifyTransportListeners();
    };
    channel.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || ''));
        if (
          msg?.type === 'host_party_sync' &&
          msg.party &&
          (!ws || ws.readyState !== WebSocket.OPEN) &&
          !cloudRoomMode &&
          (!activeParty || (msg.party as PartyData).id === activeParty.id)
        ) {
          notifyPartyListeners(msg.party as PartyData);
        } else if (msg?.type === 'peer_join_serverless' && msg.player && activeParty) {
          const incoming = msg.player as PartyPlayer;
          const nextPlayers = { ...(activeParty.players || {}), [incoming.id]: incoming };
          const updated: PartyData = {
            ...activeParty,
            players: nextPlayers,
            playerCount: Object.keys(nextPlayers).length,
            updatedAt: new Date().toISOString(),
          };
          notifyPartyListeners(updated);
          try {
            channel.send(JSON.stringify({ type: 'host_party_sync', party: updated }));
          } catch {}
        } else if (msg?.type === 'world' && msg.ev) {
          dispatchWorldEvent(String(msg.playerId || peerId), msg.ev as WorldEvent, msg.eventId ? String(msg.eventId) : undefined);
        } else if (msg?.type === 'controller_input' && msg.input) {
          const senderId = String(msg.playerId || peerId);
          liveControllerInputs.set(senderId, msg.input as ControllerInputState);
          notifyControllerInputListeners();
        }
      } catch {}
    };
  }
}

function attachLocalAudioTracksToPeer(pc: RTCPeerConnection) {
  if (!localMicStream) return;
  const existingSenders = pc.getSenders();
  for (const track of localMicStream.getAudioTracks()) {
    const alreadyAdded = existingSenders.some((s) => s.track && s.track.id === track.id);
    if (!alreadyAdded) {
      pc.addTrack(track, localMicStream);
    }
  }
}

function triggerRenegotiation(peerId: string, entry: RtcPeerEntry) {
  if (entry.makingOffer || entry.pc.signalingState !== 'stable') return;
  entry.makingOffer = true;
  entry.pc
    .createOffer()
    .then((offer) => entry.pc.setLocalDescription(offer))
    .then(() => {
      if (entry.pc.localDescription) {
        sendRtcSignal(peerId, { kind: 'sdp', description: entry.pc.localDescription });
      }
    })
    .catch(() => {})
    .finally(() => {
      entry.makingOffer = false;
    });
}

function ensureRtcPeer(peerId: string, initiateOffer: boolean): RtcPeerEntry {
  const existing = rtcPeers.get(peerId);
  if (existing) return existing;

  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const entry: RtcPeerEntry = {
    pc,
    posChannel: null,
    ctrlChannel: null,
    audioEl: null,
    makingOffer: false,
  };
  rtcPeers.set(peerId, entry);

  if (localMicStream && roomVoiceEnabled) {
    attachLocalAudioTracksToPeer(pc);
  }

  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      sendRtcSignal(peerId, { kind: 'ice', candidate: ev.candidate.toJSON() });
    }
  };

  pc.ondatachannel = (ev) => {
    bindDataChannels(peerId, entry, ev.channel);
  };

  pc.ontrack = (ev) => {
    const stream = ev.streams?.[0] || new MediaStream([ev.track]);
    if (!entry.audioEl && typeof document !== 'undefined') {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      audio.style.display = 'none';
      document.body.appendChild(audio);
      entry.audioEl = audio;
    }
    if (entry.audioEl) {
      entry.audioEl.srcObject = stream;
      void entry.audioEl.play().catch(() => {});
    }
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      notifyTransportListeners();
    }
  };

  if (initiateOffer) {
    const posCh = pc.createDataChannel('pos', { ordered: false, maxRetransmits: 0 });
    const ctrlCh = pc.createDataChannel('ctrl', { ordered: true });
    bindDataChannels(peerId, entry, posCh);
    bindDataChannels(peerId, entry, ctrlCh);

    triggerRenegotiation(peerId, entry);
  }

  return entry;
}

async function handleIncomingRtcSignal(fromId: string, signal: any) {
  if (!signal || typeof signal !== 'object') return;
  const myId = getPartyPlayerId();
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

      const queued = pendingIceCandidates.get(fromId);
      if (queued && queued.length > 0) {
        pendingIceCandidates.delete(fromId);
        for (const cand of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
      }

      if (desc.type === 'offer') {
        if (localMicStream && roomVoiceEnabled) {
          attachLocalAudioTracksToPeer(pc);
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          sendRtcSignal(fromId, { kind: 'sdp', description: pc.localDescription });
        }
      }
    } else if (signal.kind === 'ice' && signal.candidate) {
      if (!pc.remoteDescription) {
        const list = pendingIceCandidates.get(fromId) || [];
        list.push(signal.candidate);
        pendingIceCandidates.set(fromId, list);
      } else {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
      }
    }
  } catch {
    // WebSocket / Cloud fallback automatically covers peers unable to negotiate WebRTC
  }
}

function shouldMaintainRtcMesh(party: PartyData | null): boolean {
  if (!party || typeof RTCPeerConnection === 'undefined') return false;
  if (party.scope === 'online' || cloudRoomMode) return true;
  if (roomVoiceEnabled) return true;
  for (const p of Object.values(party.players || {})) {
    if (p.voiceEnabled) return true;
  }
  return false;
}

function syncRtcMeshForParty(party: PartyData | null) {
  if (!shouldMaintainRtcMesh(party)) {
    if (rtcPeers.size > 0 && (!party || (party.scope !== 'online' && !cloudRoomMode && !roomVoiceEnabled))) {
      cleanupAllRtcPeers();
    }
    return;
  }

  const myId = getPartyPlayerId();
  const peerIds = Object.keys(party!.players || {}).filter((id) => id !== myId);
  const peerSet = new Set(peerIds);

  for (const existingId of Array.from(rtcPeers.keys())) {
    if (!peerSet.has(existingId)) {
      cleanupRtcPeer(existingId);
    }
  }

  for (const pid of peerIds) {
    if (!rtcPeers.has(pid)) {
      const shouldInitiate = myId < pid;
      ensureRtcPeer(pid, shouldInitiate);
    }
  }
}

// Compute 20-byte WebTorrent binary info_hash string for serverless tracker signaling
async function computeInfoHashString(roomCode: string): Promise<string> {
  const bytes = new TextEncoder().encode(`CubioWorkshop-online-party-v1:${roomCode.toUpperCase()}`);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  const arr = new Uint8Array(digest);
  let out = '';
  for (let i = 0; i < arr.length; i++) {
    out += String.fromCharCode(arr[i]);
  }
  return out;
}

async function connectServerlessTrackers(
  roomCode: string,
  myPlayer: PartyPlayer,
  _isHostCreator: boolean
): Promise<boolean> {
  if (typeof RTCPeerConnection === 'undefined' || !crypto?.subtle) return false;
  cleanupServerlessTrackers();
  serverlessMode = true;
  notifyTransportListeners();

  const infoHash = await computeInfoHashString(roomCode);
  const peerIdStr = (`LC${myPlayer.id}00000000000000000000`).slice(0, 20);
  const offeredMap = new Map<string, { pc: RTCPeerConnection; entry: RtcPeerEntry }>();

  const buildOfferBatch = async () => {
    const offers: Array<{ offer_id: string; offer: { type: string; sdp: string } }> = [];
    for (let k = 0; k < 2; k++) {
      const offerId = `off_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const entry: RtcPeerEntry = {
        pc,
        posChannel: null,
        ctrlChannel: null,
        audioEl: null,
        makingOffer: false,
      };
      const posCh = pc.createDataChannel('pos', { ordered: false, maxRetransmits: 0 });
      const ctrlCh = pc.createDataChannel('ctrl', { ordered: true });
      bindDataChannels(`srv_${offerId}`, entry, posCh);
      bindDataChannels(`srv_${offerId}`, entry, ctrlCh);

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
        offeredMap.set(offerId, { pc, entry });
        offers.push({
          offer_id: offerId,
          offer: { type: 'offer', sdp: pc.localDescription.sdp },
        });
      }
    }
    return offers;
  };

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    const failTimer = window.setTimeout(
      () => settle(trackerSockets.some((s) => s.readyState === WebSocket.OPEN)),
      3500
    );

    for (const url of PUBLIC_TRACKERS) {
      try {
        const tWs = new WebSocket(url);
        trackerSockets.push(tWs);

        tWs.onopen = async () => {
          window.clearTimeout(failTimer);
          settle(true);
          const offers = await buildOfferBatch();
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
            const remoteKey = String(data.peer_id);
            const entry = ensureRtcPeer(remoteKey, false);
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
              rtcPeers.set(String(data.peer_id), pending.entry);
              await pending.pc.setRemoteDescription(new RTCSessionDescription(data.answer)).catch(() => {});
              if (pending.entry.ctrlChannel?.readyState === 'open') {
                pending.entry.ctrlChannel.send(JSON.stringify({ type: 'peer_join_serverless', player: myPlayer }));
              }
            }
          }
        };
      } catch {}
    }
  });
}

function notifyPartyListeners(nextParty: PartyData | null) {
  activeParty = nextParty;
  if (!nextParty) {
    for (const k of Object.keys(livePeerPositions)) {
      delete livePeerPositions[k];
    }
    liveControllerInputs.clear();
    notifyControllerInputListeners();
    stopLocalVoiceInternal();
    cleanupAllRtcPeers();
    cleanupCloudRoomSubscriptions();
  } else {
    const myId = getPartyPlayerId();
    const myEntry = nextParty.players?.[myId];
    if (myEntry?.avatar) {
      lastAvatarUsed = stripLocalSkinFromAvatar(myEntry.avatar);
    }
    if (myEntry?.deviceRole) {
      lastRoleUsed = myEntry.deviceRole;
    }
    if (nextParty.players) {
      const activeIds = new Set(Object.keys(nextParty.players));
      for (const existingId of Object.keys(livePeerPositions)) {
        if (!activeIds.has(existingId)) {
          delete livePeerPositions[existingId];
          delete lastLivePosRecvAt[existingId];
        }
      }
      for (const existingInputId of Array.from(liveControllerInputs.keys())) {
        if (!activeIds.has(existingInputId)) {
          liveControllerInputs.delete(existingInputId);
        }
      }
      for (const p of Object.values(nextParty.players)) {
        if (p.pos) {
          const existing = livePeerPositions[p.id];
          const hasRecentLive =
            Boolean(lastLivePosRecvAt[p.id]) &&
            performance.now() - lastLivePosRecvAt[p.id] < 10_000;
          if (!existing || (!hasRecentLive && (p.pos.updatedAt || 0) >= (existing.updatedAt || 0))) {
            livePeerPositions[p.id] = p.pos;
          }
        }
      }
    }
    syncRtcMeshForParty(nextParty);
    notifyRoomVoiceListeners();
  }

  for (const cb of partyListeners) {
    cb(nextParty);
  }
}

function sendRejoinPayload(socket: WebSocket, partySnapshot: PartyData) {
  if (socket.readyState !== WebSocket.OPEN) return;
  const myId = getPartyPlayerId();
  const selfPlayer = partySnapshot.players?.[myId];
  const avatarToSend = stripLocalSkinFromAvatar(
    lastAvatarUsed.name !== 'Player'
      ? lastAvatarUsed
      : selfPlayer?.avatar || lastAvatarUsed
  );

  socket.send(
    JSON.stringify({
      type: 'rejoin_party',
      code: partySnapshot.id,
      playerId: myId,
      originalHostId: partySnapshot.originalHostId || partySnapshot.hostId,
      scope: partySnapshot.scope || 'wifi',
      status: partySnapshot.status,
      name: avatarToSend.name || selfPlayer?.name || 'Player',
      avatar: avatarToSend,
      deviceRole: selfPlayer?.deviceRole || lastRoleUsed,
      voiceEnabled: roomVoiceEnabled && !roomVoiceMuted,
      mapData: partySnapshot.mapData,
      gameMode: partySnapshot.gameMode,
      discoverable: partySnapshot.discoverable !== false,
      maxPlayers: partySnapshot.maxPlayers || 8,
      results: partySnapshot.results || null,
    })
  );
}

function scheduleAutoReconnect(immediate = false) {
  if (intentionalLeave || !activeParty || cloudRoomMode) return;
  if (immediate && reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (reconnectTimer !== null) return;

  const delay = immediate ? 120 : Math.min(3500, 600 + reconnectAttempts * 600);
  reconnectAttempts += 1;

  reconnectTimer = window.setTimeout(async () => {
    reconnectTimer = null;
    if (intentionalLeave || !activeParty || cloudRoomMode) return;
    try {
      const wasAlreadyOpen = Boolean(ws && ws.readyState === WebSocket.OPEN);
      const socket = await ensureSocket();
      if (wasAlreadyOpen && activeParty && !intentionalLeave) {
        sendRejoinPayload(socket, activeParty);
      }
    } catch {
      scheduleAutoReconnect();
    }
  }, delay);
}

function handleNetworkOrVisibilityResume() {
  if (intentionalLeave || !activeParty || cloudRoomMode) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    reconnectAttempts = 0;
    scheduleAutoReconnect(true);
    return;
  }
  try {
    const probeSentAt = Date.now();
    ws.send(JSON.stringify({ type: 'ping' }));
    if (pongWatchTimer !== null) {
      window.clearTimeout(pongWatchTimer);
    }
    pongWatchTimer = window.setTimeout(() => {
      pongWatchTimer = null;
      if (ws && ws.readyState === WebSocket.OPEN && lastPongAt < probeSentAt) {
        try {
          ws.close();
        } catch {}
      }
    }, 2500);
  } catch {
    scheduleAutoReconnect(true);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', handleNetworkOrVisibilityResume);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        handleNetworkOrVisibilityResume();
      }
    });
  }
}

let lastWsUnavailableAt = 0;
const WS_UNAVAILABLE_BACKOFF_MS = 12_000;

function ensureSocket(): Promise<WebSocket> {
  if (ws && ws.readyState === WebSocket.OPEN) {
    return Promise.resolve(ws);
  }
  if (lastWsUnavailableAt && Date.now() - lastWsUnavailableAt < WS_UNAVAILABLE_BACKOFF_MS) {
    return Promise.reject(new Error('Room WebSocket unavailable; using Cloud Room.'));
  }
  if (connectPromise) return connectPromise;

  connectPromise = new Promise((resolve, reject) => {
    let settled = false;
    let socket: WebSocket;
    try {
      socket = new WebSocket(getWsUrl());
    } catch {
      lastWsUnavailableAt = Date.now();
      connectPromise = null;
      reject(new Error('Could not open Room WebSocket.'));
      return;
    }
    ws = socket;

    const failConnect = (reason: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      connectPromise = null;
      lastWsUnavailableAt = Date.now();
      if (ws === socket) {
        ws = null;
      }
      try {
        socket.close();
      } catch {}
      reject(new Error(reason));
    };

    const timeout = window.setTimeout(() => {
      failConnect('Could not connect to Room server.');
    }, 2200);

    socket.onopen = () => {
      if (settled) {
        try {
          socket.close();
        } catch {}
        return;
      }
      settled = true;
      window.clearTimeout(timeout);
      connectPromise = null;
      lastWsUnavailableAt = 0;
      serverlessMode = false;
      cloudRoomMode = false;
      lastPongAt = Date.now();
      if (pongWatchTimer !== null) {
        window.clearTimeout(pongWatchTimer);
        pongWatchTimer = null;
      }
      if (pingTimer !== null) window.clearInterval(pingTimer);
      pingTimer = window.setInterval(() => {
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if (Date.now() - lastPongAt > 26000) {
          try {
            ws.close();
          } catch {}
          return;
        }
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {}
      }, 12000);

      if (activeParty && !intentionalLeave && !pendingAction) {
        sendRejoinPayload(socket, activeParty);
      }

      resolve(socket);
    };

    socket.onmessage = (event) => {
      lastPongAt = Date.now();
      if (pongWatchTimer !== null) {
        window.clearTimeout(pongWatchTimer);
        pongWatchTimer = null;
      }
      let msg: any;
      try {
        msg = JSON.parse(String(event.data || ''));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'pong') {
        return;
      }

      if (msg.type === 'party_state' && msg.party) {
        reconnectAttempts = 0;
        const partyData = msg.party as PartyData;
        notifyPartyListeners(partyData);
        if (pendingAction) {
          window.clearTimeout(pendingAction.timer);
          const act = pendingAction;
          pendingAction = null;
          act.resolve(partyData);
        }
        return;
      }

      if (msg.type === 'rtc_signal' && msg.fromId && msg.signal) {
        void handleIncomingRtcSignal(String(msg.fromId), msg.signal);
        return;
      }

      if (msg.type === 'controller_input' && msg.playerId && msg.input) {
        liveControllerInputs.set(String(msg.playerId), msg.input as ControllerInputState);
        notifyControllerInputListeners();
        return;
      }

      if (msg.type === 'peer_world_event' && msg.playerId && msg.ev) {
        dispatchWorldEvent(String(msg.playerId), msg.ev as WorldEvent, msg.eventId ? String(msg.eventId) : undefined);
        return;
      }

      if (msg.type === 'peer_pos' && msg.playerId && msg.pos) {
        const pid = String(msg.playerId);
        const pos = msg.pos as PlayerPosition;
        livePeerPositions[pid] = pos;
        lastLivePosRecvAt[pid] = performance.now();
        for (const cb of peerPosListeners) {
          cb(pid, pos);
        }
        return;
      }

      if (msg.type === 'discover_list' && Array.isArray(msg.rooms)) {
        for (const cb of discoverListeners) {
          cb(msg.rooms as WifiDiscoverRoom[]);
        }
        return;
      }

      if (msg.type === 'party_closed') {
        notifyPartyListeners(null);
        return;
      }

      if (msg.type === 'error') {
        if (pendingAction) {
          clearPendingAction(String(msg.message || 'Room error.'));
        } else if (activeParty && !intentionalLeave) {
          scheduleAutoReconnect();
        }
      }
    };

    socket.onerror = () => {
      clearPendingAction('Connection failed.');
      failConnect('Could not connect to Room server.');
    };

    socket.onclose = () => {
      window.clearTimeout(timeout);
      connectPromise = null;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (pongWatchTimer !== null) {
        window.clearTimeout(pongWatchTimer);
        pongWatchTimer = null;
      }
      if (ws === socket) {
        ws = null;
      }
      clearPendingAction('Connection closed.');
      if (!settled) {
        failConnect('Room connection closed.');
        return;
      }
      scheduleAutoReconnect();
    };
  });

  return connectPromise;
}

async function sendWsPayload(payload: Record<string, any>) {
  const socket = await ensureSocket();
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

// Firestore Cloud Room fallback for static hosting (e.g. cubioplay.com on GitHub Pages)
async function attachCloudRoomListeners(cleanCode: string, ignoreInitialMissing = false) {
  cleanupCloudRoomSubscriptions();
  cloudRoomMode = true;
  notifyTransportListeners();

  const [{ db }, { collection, doc, onSnapshot }] = await Promise.all([
    import('../firebase'),
    import('firebase/firestore'),
  ]);

  const myId = getPartyPlayerId();
  let seenRoomDoc = false;

  cloudRoomUnsub = onSnapshot(doc(db, 'wifi_rooms', cleanCode), (snap) => {
    if (!snap.exists()) {
      if (ignoreInitialMissing && !seenRoomDoc) {
        return;
      }
      notifyPartyListeners(null);
      return;
    }
    seenRoomDoc = true;
    const raw = snap.data();
    const party = raw?.partyJson ? (JSON.parse(String(raw.partyJson)) as PartyData) : null;
    if (!party || party.status === 'closed') {
      notifyPartyListeners(null);
      return;
    }
    notifyPartyListeners(party);
  });

  cloudSignalUnsub = onSnapshot(collection(db, 'wifi_rooms', cleanCode, 'signals'), (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.type !== 'added') continue;
      if (processedSignalIds.has(ch.doc.id)) continue;
      processedSignalIds.add(ch.doc.id);
      const data = ch.doc.data();
      if (data?.targetId === myId && data?.fromId && data?.signalJson) {
        try {
          const parsed = JSON.parse(String(data.signalJson));
          void handleIncomingRtcSignal(String(data.fromId), parsed);
        } catch {}
      }
    }
  });

  cloudInputsUnsub = onSnapshot(collection(db, 'wifi_rooms', cleanCode, 'inputs'), (snap) => {
    let changed = false;
    for (const ch of snap.docChanges()) {
      const pid = ch.doc.id;
      if (ch.type === 'removed') {
        liveControllerInputs.delete(pid);
        changed = true;
      } else {
        const data = ch.doc.data();
        if (data) {
          liveControllerInputs.set(pid, {
            dx: Number(data.dx || 0),
            dy: Number(data.dy || 0),
            jump: Boolean(data.jump),
            reset: Boolean(data.reset),
            updatedAt: Number(data.updatedAt || Date.now()),
          });
          changed = true;
        }
      }
    }
    if (changed) notifyControllerInputListeners();
  });

  cloudPositionsUnsub = onSnapshot(collection(db, 'wifi_rooms', cleanCode, 'positions'), (snap) => {
    for (const ch of snap.docChanges()) {
      const pid = ch.doc.id;
      if (pid === myId) continue;
      if (ch.type === 'removed') {
        delete livePeerPositions[pid];
        delete lastLivePosRecvAt[pid];
        continue;
      }
      const data = ch.doc.data();
      if (!data) continue;
      const pos: PlayerPosition = {
        x: Number(data.x || 0),
        y: Number(data.y || 0),
        vx: Number(data.vx || 0),
        vy: Number(data.vy || 0),
        faceRight: Boolean(data.faceRight),
        isDead: Boolean(data.isDead),
        ...(data.isInvisible ? { isInvisible: true } : {}),
        ...(typeof data.scale === 'number' && Number.isFinite(data.scale) ? { scale: data.scale } : {}),
        finished: Boolean(data.finished),
        ...(typeof data.finishTime === 'number' ? { finishTime: data.finishTime } : {}),
        updatedAt: Number(data.updatedAt || Date.now()),
      };
      livePeerPositions[pid] = pos;
      lastLivePosRecvAt[pid] = performance.now();
      for (const cb of peerPosListeners) {
        cb(pid, pos);
      }
    }
  });

  const cloudEventAttachMs = Date.now() - 500;
  cloudEventsUnsub = onSnapshot(collection(db, 'wifi_rooms', cleanCode, 'events'), (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.type !== 'added') continue;
      if (processedCloudEventIds.has(ch.doc.id)) continue;
      processedCloudEventIds.add(ch.doc.id);
      if (processedCloudEventIds.size > 400) {
        const first = processedCloudEventIds.values().next().value;
        if (first) processedCloudEventIds.delete(first);
      }
      const data = ch.doc.data();
      if (!data || Number(data.createdAtMs || 0) < cloudEventAttachMs) continue;
      const fromId = String(data.playerId || '');
      if (!fromId || fromId === myId || !data.ev) continue;
      dispatchWorldEvent(fromId, data.ev as WorldEvent, String(data.eventId || ch.doc.id));
    }
  });
}

function serializeCloudPartyJson(party: PartyData): string {
  const raw = JSON.stringify(party);
  if (raw.length <= 820_000) return raw;
  const slimMap = party.mapData?.music?.uploadedAudioDataUrl
    ? { ...party.mapData, music: { ...party.mapData.music, uploadedAudioDataUrl: undefined } }
    : party.mapData;
  const slimWorld = party.worldData
    ? {
        ...party.worldData,
        levels: party.worldData.levels.map((lvl) =>
          lvl.mapSnapshot?.music?.uploadedAudioDataUrl
            ? {
                ...lvl,
                mapSnapshot: {
                  ...lvl.mapSnapshot,
                  music: { ...lvl.mapSnapshot.music, uploadedAudioDataUrl: undefined },
                },
              }
            : lvl
        ),
      }
    : party.worldData;
  return JSON.stringify({
    ...party,
    mapData: slimMap,
    worldData: slimWorld,
    peerMaps: undefined,
    peerWorlds: undefined,
  });
}

async function persistCloudRoomState(party: PartyData) {
  if (!cloudRoomMode) return;
  try {
    const [{ db }, { doc, setDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    await setDoc(
      doc(db, 'wifi_rooms', party.id),
      {
        id: party.id,
        scope: party.scope || 'wifi',
        discoverable: party.discoverable !== false,
        status: party.status,
        hostName: party.hostName,
        mapTitle: party.mapData?.title || 'Untitled Map',
        worldTitle: party.worldData?.title || '',
        gameMode: party.gameMode,
        playerCount: Object.keys(party.players || {}).length,
        maxPlayers: party.maxPlayers || 8,
        partyJson: serializeCloudPartyJson(party),
        updatedAtMs: Date.now(),
      },
      { merge: true }
    );
  } catch {}
}

export function getActiveParty(): PartyData | null {
  return activeParty;
}

// ---------------------------------------------------------------------------
// Shared-world events (Room local multiplayer): keys, doors, switches, enemies, size blocks, crushes.
// Sent on the reliable/ordered channels (WebRTC "ctrl" channel and the room WebSocket relay),
// never on the lossy position channel, because losing one would desync the world.
// ---------------------------------------------------------------------------
export interface WorldEvent {
  k: string;
  [key: string]: unknown;
}
type WorldEventListener = (fromPlayerId: string, ev: WorldEvent) => void;
const worldEventListeners = new Set<WorldEventListener>();
const seenWorldEventIds = new Set<string>();

export function subscribeWorldEvents(callback: WorldEventListener): () => void {
  worldEventListeners.add(callback);
  return () => {
    worldEventListeners.delete(callback);
  };
}

function dispatchWorldEvent(fromId: string, ev: WorldEvent, eventId?: string) {
  if (!ev || typeof ev.k !== 'string') return;
  if (eventId) {
    if (seenWorldEventIds.has(eventId)) return; // same event arrived on both RTC and WS
    seenWorldEventIds.add(eventId);
    if (seenWorldEventIds.size > 400) {
      const first = seenWorldEventIds.values().next().value;
      if (first) seenWorldEventIds.delete(first);
    }
  }
  for (const cb of worldEventListeners) cb(fromId, ev);
}

let worldEventSeq = 0;

export function sendWorldEvent(partyCode: string, ev: WorldEvent): void {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  const me = getPartyPlayerId();
  const eventId = `${me}_${Date.now().toString(36)}_${worldEventSeq++}`;
  const raw = JSON.stringify({ type: 'world', playerId: me, eventId, ev });

  const peerIds = Object.keys(activeParty?.players || {}).filter((id) => id !== me);
  let reached = 0;
  for (const pid of peerIds) {
    const ch = rtcPeers.get(pid)?.ctrlChannel;
    if (ch && ch.readyState === 'open') {
      try {
        ch.send(raw);
        reached += 1;
      } catch {}
    }
  }
  // Anyone we could not reach directly gets it through the room server or cloud room events.
  if (peerIds.length === 0 || reached < peerIds.length) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'world_event', code: cleanCode, playerId: me, eventId, ev }));
    } else if (cloudRoomMode && CLOUD_DISCRETE_EVENTS.has(ev.k)) {
      void (async () => {
        try {
          const [{ db }, { doc, setDoc }] = await Promise.all([
            import('../firebase'),
            import('firebase/firestore'),
          ]);
          await setDoc(doc(db, 'wifi_rooms', cleanCode, 'events', eventId), {
            playerId: me,
            eventId,
            ev,
            createdAtMs: Date.now(),
          });
        } catch {}
      })();
    }
  }
}

const CLOUD_DISCRETE_EVENTS = new Set([
  'coin',
  'starcoin',
  'key',
  'door',
  'chest',
  'switch',
  'cp',
  'pickup',
  'plat',
  'dragon_hatch',
  'spawn_enemy',
  'slime',
  'scale',
  'crush',
  'proj',
  'enemy',
  'enemy_hit',
  'crate_break',
]);

export function getLivePeerPositions(): Record<string, PlayerPosition> {
  return livePeerPositions;
}

export function getLiveControllerInputs(): Map<string, ControllerInputState> {
  return liveControllerInputs;
}

export function subscribeActiveParty(callback: PartyListener): () => void {
  partyListeners.add(callback);
  callback(activeParty);
  return () => {
    partyListeners.delete(callback);
  };
}

export function subscribeTransportStatus(callback: TransportListener): () => void {
  transportListeners.add(callback);
  callback(getTransportStatus());
  return () => {
    transportListeners.delete(callback);
  };
}

export function subscribeToParty(_code: string, callback: PartyListener): () => void {
  return subscribeActiveParty(callback);
}

export function subscribePeerPositions(
  _code: string,
  callback: PeerPosListener
): () => void {
  peerPosListeners.add(callback);
  return () => {
    peerPosListeners.delete(callback);
  };
}

export function subscribeControllerInputs(callback: ControllerInputListener): () => void {
  controllerInputListeners.add(callback);
  callback(liveControllerInputs);
  return () => {
    controllerInputListeners.delete(callback);
  };
}

export function subscribeRoomVoice(callback: RoomVoiceListener): () => void {
  roomVoiceListeners.add(callback);
  callback(getRoomVoiceState());
  return () => {
    roomVoiceListeners.delete(callback);
  };
}

export function subscribeDiscoverRooms(callback: DiscoverListener): () => void {
  discoverListeners.add(callback);
  return () => {
    discoverListeners.delete(callback);
  };
}

export async function discoverWifiParties(scope: PartyScope = 'wifi'): Promise<WifiDiscoverRoom[]> {
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? window.setTimeout(() => ctrl.abort(), 1600) : null;
    try {
      const resp = await fetch(`/api/wifi-party/discover?scope=${encodeURIComponent(scope)}`, {
        cache: 'no-store',
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      if (resp.ok) {
        const data = await resp.json();
        const rooms = Array.isArray(data?.rooms) ? (data.rooms as WifiDiscoverRoom[]) : [];
        for (const cb of discoverListeners) {
          cb(rooms);
        }
        return rooms;
      }
    } finally {
      if (t !== null) window.clearTimeout(t);
    }
  } catch {}

  // Static host fallback discovery via Firestore wifi_rooms (recent active rooms)
  try {
    const [{ db }, { collection, getDocs, query, where }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const q = query(
      collection(db, 'wifi_rooms'),
      where('scope', '==', scope),
      where('discoverable', '==', true)
    );
    const snap = await getDocs(q);
    const now = Date.now();
    const rooms: WifiDiscoverRoom[] = [];
    for (const d of snap.docs) {
      const raw = d.data();
      if (raw?.status === 'closed') continue;
      const updatedMs = Number(raw?.updatedAtMs || 0);
      if (now - updatedMs > 45 * 60 * 1000) continue;
      let party: PartyData | null = null;
      try {
        party = raw.partyJson ? (JSON.parse(String(raw.partyJson)) as PartyData) : null;
      } catch {}
      if (!party) continue;
      rooms.push({
        id: party.id,
        scope: party.scope,
        hostName: party.hostName,
        hostAvatar: party.hostAvatar,
        mapTitle: party.mapData?.title || 'Untitled Map',
        mapTheme: party.mapData?.theme || 'classic',
        worldTitle: party.worldData?.title,
        gameMode: party.gameMode,
        status: party.status,
        playerCount: Object.keys(party.players || {}).length,
        maxPlayers: party.maxPlayers || 8,
        createdAt: party.createdAt,
      });
    }
    for (const cb of discoverListeners) {
      cb(rooms);
    }
    return rooms;
  } catch {}

  return [];
}

export async function createWifiParty(
  avatar: AvatarConfig,
  mapData: GameMap,
  gameMode: PartyGameMode = 'free',
  discoverable = true,
  scope: PartyScope = 'wifi',
  maxPlayers = 8,
  worldData?: GameWorld | null,
  worldStageIndex = 0,
  deviceRole: PartyDeviceRole = 'laptop_independent'
): Promise<PartyData> {
  const clampedMaxPlayers = Math.max(4, Math.min(8, Math.round(maxPlayers || 8)));
  intentionalLeave = false;
  reconnectAttempts = 0;
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const cleanAvatar = stripLocalSkinFromAvatar(avatar);
  lastAvatarUsed = cleanAvatar;
  lastRoleUsed = deviceRole;
  const playerId = getPartyPlayerId();

  try {
    const socket = await ensureSocket();
    clearPendingAction();

    return await new Promise<PartyData>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        if (pendingAction) {
          pendingAction = null;
          reject(new Error(`Timed out creating ${scope === 'online' ? 'Online' : 'Wi-Fi'} Room.`));
        }
      }, 3500);
      pendingAction = { resolve, reject, timer };
      socket.send(
        JSON.stringify({
          type: 'create_party',
          scope,
          playerId,
          name: cleanAvatar.name || 'Player',
          avatar: cleanAvatar,
          deviceRole,
          mapData,
          ...(worldData ? { worldData, worldStageIndex } : {}),
          gameMode,
          discoverable,
          maxPlayers: clampedMaxPlayers,
        })
      );
    });
  } catch {
    // Cloud Room Firestore + WebRTC fallback (supports cubioplay.com static hosting!)
    const code = generateSixCharRoomCode();
    const nowIso = new Date().toISOString();
    const hostPlayer: PartyPlayer = {
      id: playerId,
      name: cleanAvatar.name || 'Host',
      avatar: cleanAvatar,
      pos: null,
      deviceRole,
      voiceEnabled: false,
      joinedAt: Date.now(),
    };
    const localParty: PartyData = {
      id: code,
      scope,
      originalHostId: playerId,
      hostId: playerId,
      hostName: hostPlayer.name,
      hostAvatar: cleanAvatar,
      players: { [playerId]: hostPlayer },
      playerCount: 1,
      maxPlayers: clampedMaxPlayers,
      discoverable,
      gameMode,
      status: 'waiting',
      roundId: 0,
      mapId: mapData.id,
      mapData,
      ...(worldData ? { worldData, worldStageIndex } : {}),
      results: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    cloudRoomMode = true;
    notifyPartyListeners(localParty);
    void (async () => {
      await attachCloudRoomListeners(code, true);
      await persistCloudRoomState(localParty);
    })();
    if (scope === 'online') {
      void connectServerlessTrackers(code, hostPlayer, true).catch(() => false);
    }
    return localParty;
  }
}

export async function joinWifiParty(
  code: string,
  avatar: AvatarConfig,
  scopeHint: PartyScope = 'wifi',
  deviceRole: PartyDeviceRole = 'laptop_independent'
): Promise<PartyData> {
  const cleanCode = normalizeRoomCode(code);
  if (!cleanCode) {
    throw new Error('Enter a Room code.');
  }
  intentionalLeave = false;
  reconnectAttempts = 0;
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const cleanAvatar = stripLocalSkinFromAvatar(avatar);
  lastAvatarUsed = cleanAvatar;
  lastRoleUsed = deviceRole;
  const playerId = getPartyPlayerId();

  try {
    const socket = await ensureSocket();
    clearPendingAction();

    return await new Promise<PartyData>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        if (pendingAction) {
          pendingAction = null;
          reject(new Error('Timed out joining Room.'));
        }
      }, 3500);
      pendingAction = { resolve, reject, timer };
      socket.send(
        JSON.stringify({
          type: 'join_party',
          code: cleanCode,
          playerId,
          name: cleanAvatar.name || 'Player',
          avatar: cleanAvatar,
          deviceRole,
        })
      );
    });
  } catch (wsErr) {
    // Cloud Room Firestore fallback for static hosting (cubioplay.com)
    let cloudLookupDone = false;
    try {
      const [{ db }, { doc, getDoc }] = await Promise.all([
        import('../firebase'),
        import('firebase/firestore'),
      ]);
      const snap = await getDoc(doc(db, 'wifi_rooms', cleanCode));
      cloudLookupDone = true;
      if (snap.exists()) {
        const raw = snap.data();
        const existingParty = raw?.partyJson ? (JSON.parse(String(raw.partyJson)) as PartyData) : null;
        if (existingParty && existingParty.status !== 'closed') {
          const maxP = existingParty.maxPlayers || 8;
          const existingCount = Object.keys(existingParty.players || {}).length;
          if (!existingParty.players?.[playerId] && existingCount >= maxP) {
            throw new Error(`Room is full (${existingCount}/${maxP} players).`);
          }
          const myPlayer: PartyPlayer = {
            id: playerId,
            name: cleanAvatar.name || 'Player',
            avatar: cleanAvatar,
            pos: null,
            deviceRole,
            voiceEnabled: false,
            joinedAt: Date.now(),
          };
          const nextPlayers = { ...(existingParty.players || {}), [playerId]: myPlayer };
          const updated: PartyData = {
            ...existingParty,
            players: nextPlayers,
            playerCount: Object.keys(nextPlayers).length,
            updatedAt: new Date().toISOString(),
          };
          cloudRoomMode = true;
          notifyPartyListeners(updated);
          void (async () => {
            await attachCloudRoomListeners(cleanCode, true);
            await persistCloudRoomState(updated);
          })();
          return updated;
        }
      }
    } catch (cloudErr) {
      if (cloudErr instanceof Error && cloudErr.message.includes('Room is full')) {
        throw cloudErr;
      }
    }

    if (scopeHint === 'online') {
      const myPlayer: PartyPlayer = {
        id: playerId,
        name: cleanAvatar.name || 'Player',
        avatar: cleanAvatar,
        pos: null,
        deviceRole,
        joinedAt: Date.now(),
      };
      const trackerOk = await connectServerlessTrackers(cleanCode, myPlayer, false);
      if (trackerOk) {
        return await new Promise<PartyData>((resolve, reject) => {
          const t = window.setTimeout(() => reject(new Error('Could not find Online Room.')), 6000);
          const unsub = subscribeActiveParty((p) => {
            if (p && normalizeRoomCode(p.id) === cleanCode) {
              window.clearTimeout(t);
              unsub();
              resolve(p);
            }
          });
        });
      }
    }

    if (!cloudLookupDone && wsErr instanceof Error && wsErr.message) {
      throw wsErr;
    }
    throw new Error('Could not find that Room code.');
  }
}

export async function setPartyDeviceRole(partyCode: string, deviceRole: PartyDeviceRole) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  lastRoleUsed = deviceRole;
  const myId = getPartyPlayerId();

  if (ws && ws.readyState === WebSocket.OPEN) {
    await sendWsPayload({
      type: 'set_device_role',
      code: cleanCode,
      playerId: myId,
      deviceRole,
    });
  } else if (activeParty) {
    const curPlayer = activeParty.players?.[myId];
    if (curPlayer) {
      const updated: PartyData = {
        ...activeParty,
        players: {
          ...activeParty.players,
          [myId]: { ...curPlayer, deviceRole },
        },
        updatedAt: new Date().toISOString(),
      };
      notifyPartyListeners(updated);
      await persistCloudRoomState(updated);
    }
  }
}

let lastCloudInputAt = 0;

export function sendControllerInput(partyCode: string, input: ControllerInputState) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  const myId = getPartyPlayerId();

  // Fast local update if needed & P2P / WS dispatch
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: 'controller_input',
        code: cleanCode,
        playerId: myId,
        dx: input.dx,
        dy: input.dy,
        jump: input.jump,
        reset: input.reset,
        updatedAt: input.updatedAt,
      })
    );
    return;
  }

  // Send over WebRTC ctrl DataChannel to host directly if available
  let sentDirect = false;
  if (activeParty?.hostId) {
    const ch = rtcPeers.get(activeParty.hostId)?.ctrlChannel;
    if (ch && ch.readyState === 'open') {
      try {
        ch.send(JSON.stringify({ type: 'controller_input', playerId: myId, input }));
        sentDirect = true;
      } catch {}
    }
  }

  // Cloud fallback throttled write (~75ms) when running without WS and WebRTC DataChannel
  const now = performance.now();
  if (!sentDirect && cloudRoomMode && now - lastCloudInputAt > 75) {
    lastCloudInputAt = now;
    void (async () => {
      try {
        const [{ db }, { doc, setDoc }] = await Promise.all([
          import('../firebase'),
          import('firebase/firestore'),
        ]);
        await setDoc(doc(db, 'wifi_rooms', cleanCode, 'inputs', myId), input);
      } catch {}
    })();
  }
}

async function syncVoiceStateFlag(partyCode: string, voiceActive: boolean) {
  const cleanCode = normalizeRoomCode(partyCode);
  const myId = getPartyPlayerId();
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(
        JSON.stringify({
          type: 'voice_state',
          code: cleanCode,
          playerId: myId,
          voiceEnabled: voiceActive,
        })
      );
    } catch {}
  } else if (activeParty) {
    const cur = activeParty.players?.[myId];
    if (cur) {
      const updated: PartyData = {
        ...activeParty,
        players: {
          ...activeParty.players,
          [myId]: { ...cur, voiceEnabled: voiceActive },
        },
        updatedAt: new Date().toISOString(),
      };
      notifyPartyListeners(updated);
      await persistCloudRoomState(updated);
    }
  }
}

export async function toggleRoomVoice(partyCode?: string): Promise<RoomVoiceState> {
  const code = normalizeRoomCode(partyCode || activeParty?.id || '');
  roomVoiceError = null;

  if (!roomVoiceEnabled) {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      roomVoiceError = 'Microphone is not supported in this browser.';
      notifyRoomVoiceListeners();
      return getRoomVoiceState();
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localMicStream = stream;
      roomVoiceEnabled = true;
      roomVoiceMuted = false;

      for (const track of stream.getAudioTracks()) {
        track.enabled = true;
      }

      // Ensure peer connections exist and attach audio tracks + renegotiate
      if (activeParty) {
        syncRtcMeshForParty(activeParty);
        for (const [peerId, entry] of rtcPeers.entries()) {
          attachLocalAudioTracksToPeer(entry.pc);
          triggerRenegotiation(peerId, entry);
        }
      }

      if (code) {
        await syncVoiceStateFlag(code, true);
      }
      notifyRoomVoiceListeners();
      return getRoomVoiceState();
    } catch {
      roomVoiceError = 'Microphone permission denied or unavailable.';
      roomVoiceEnabled = false;
      roomVoiceMuted = true;
      notifyRoomVoiceListeners();
      return getRoomVoiceState();
    }
  } else {
    roomVoiceMuted = !roomVoiceMuted;
    if (localMicStream) {
      for (const track of localMicStream.getAudioTracks()) {
        track.enabled = !roomVoiceMuted;
      }
    }
    if (code) {
      await syncVoiceStateFlag(code, !roomVoiceMuted);
    }
    notifyRoomVoiceListeners();
    return getRoomVoiceState();
  }
}

export async function setRoomVoiceMuted(partyCode: string, muted: boolean): Promise<RoomVoiceState> {
  if (!roomVoiceEnabled && !muted) {
    return toggleRoomVoice(partyCode);
  }
  roomVoiceMuted = muted;
  if (localMicStream) {
    for (const track of localMicStream.getAudioTracks()) {
      track.enabled = !muted;
    }
  }
  if (partyCode) {
    await syncVoiceStateFlag(partyCode, !muted);
  }
  notifyRoomVoiceListeners();
  return getRoomVoiceState();
}

let lastWsFallbackPosAt = 0;
let lastCloudPosWriteAt = 0;

export function updatePlayerPosition(
  partyCode: string,
  _isHost: boolean,
  pos: PlayerPosition,
  targetPlayerId?: string
) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  const party = activeParty;
  const subjectId = targetPlayerId || getPartyPlayerId();
  if (targetPlayerId) {
    livePeerPositions[targetPlayerId] = pos;
    lastLivePosRecvAt[targetPlayerId] = performance.now();
  }

  let allPeersReachedDirect = false;

  if ((party?.scope === 'online' || cloudRoomMode) && rtcPeers.size > 0) {
    const peerIds = Object.keys(party?.players || {}).filter((id) => id !== getPartyPlayerId());
    let sentCount = 0;
    const raw = JSON.stringify({ type: 'pos', playerId: subjectId, pos });
    for (const pid of peerIds) {
      const ch = rtcPeers.get(pid)?.posChannel;
      if (ch && ch.readyState === 'open') {
        try {
          ch.send(raw);
          sentCount += 1;
        } catch {}
      }
    }
    allPeersReachedDirect = peerIds.length > 0 && sentCount >= peerIds.length;
  }

  const now = performance.now();
  if (ws && ws.readyState === WebSocket.OPEN) {
    if (!allPeersReachedDirect || now - lastWsFallbackPosAt > 120) {
      lastWsFallbackPosAt = now;
      ws.send(
        JSON.stringify({
          type: 'update_pos',
          code: cleanCode,
          playerId: getPartyPlayerId(),
          ...(targetPlayerId ? { targetPlayerId } : {}),
          pos,
        })
      );
    }
  } else if (cloudRoomMode && !allPeersReachedDirect && now - lastCloudPosWriteAt > 95) {
    lastCloudPosWriteAt = now;
    void (async () => {
      try {
        const [{ db }, { doc, setDoc }] = await Promise.all([
          import('../firebase'),
          import('firebase/firestore'),
        ]);
        await setDoc(doc(db, 'wifi_rooms', cleanCode, 'positions', subjectId), {
          x: pos.x,
          y: pos.y,
          vx: pos.vx,
          vy: pos.vy,
          faceRight: pos.faceRight,
          isDead: pos.isDead,
          ...(pos.isInvisible ? { isInvisible: true } : {}),
          ...(typeof pos.scale === 'number' ? { scale: pos.scale } : {}),
          finished: pos.finished,
          ...(typeof pos.finishTime === 'number' ? { finishTime: pos.finishTime } : {}),
          updatedAt: pos.updatedAt || Date.now(),
        });
      } catch {}
    })();
  }
}

export async function reportPartyPlayerFinish(
  partyCode: string,
  _isHost: boolean,
  clearTimeMs: number,
  playerName: string,
  targetPlayerId?: string
) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  const subjectId = targetPlayerId || getPartyPlayerId();

  if (ws && ws.readyState === WebSocket.OPEN) {
    await sendWsPayload({
      type: 'player_finish',
      code: cleanCode,
      playerId: subjectId,
      clearTimeMs,
      playerName,
    });
  } else if (activeParty) {
    const curParty = activeParty;
    const nowTs = Date.now();
    const curFinishes = { ...(curParty.results?.playerFinishes || {}) };
    if (!curFinishes[subjectId]) {
      curFinishes[subjectId] = {
        id: subjectId,
        name: playerName,
        finishTime: clearTimeMs,
        finishedAt: nowTs,
        rank: Object.keys(curFinishes).length + 1,
      };
    }
    const sorted = Object.values(curFinishes).sort((a, b) =>
      a.finishTime !== b.finishTime ? a.finishTime - b.finishTime : a.finishedAt - b.finishedAt
    );
    sorted.forEach((entry, idx) => {
      curFinishes[entry.id] = { ...entry, rank: idx + 1 };
    });
    const winner = sorted[0];
    const updated: PartyData = {
      ...curParty,
      results: {
        winnerId: curParty.gameMode === 'race' ? winner?.id || subjectId : curParty.results?.winnerId ?? null,
        winnerName: curParty.gameMode === 'race' ? winner?.name || playerName : curParty.results?.winnerName ?? null,
        hostFinished: Boolean(curFinishes[curParty.hostId]),
        guestFinished: Object.keys(curFinishes).some((id) => id !== curParty.hostId),
        playerFinishes: curFinishes,
        mode: curParty.gameMode,
        endedAt: nowTs,
      },
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
  }
}

export async function shareCatalogToParty(
  partyCode: string,
  maps: GameMap[],
  worlds: GameWorld[]
) {
  if (!partyCode) return;
  if (isLocalAccountMode()) return;
  const shareableMaps = maps.filter((m) => !m.localOnly);
  const shareableWorlds = worlds.filter((w) => !w.localOnly);
  if (shareableMaps.length === 0 && shareableWorlds.length === 0) return;
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      await sendWsPayload({
        type: 'share_catalog',
        code: cleanCode,
        playerId: getPartyPlayerId(),
        maps: shareableMaps.slice(0, 30),
        worlds: shareableWorlds.slice(0, 15),
      });
    } catch {}
  } else if (activeParty && cloudRoomMode) {
    const myId = getPartyPlayerId();
    const myName = activeParty.players?.[myId]?.name || 'Player';
    const updated: PartyData = {
      ...activeParty,
      peerMaps: {
        ...(activeParty.peerMaps || {}),
        [myId]: { ownerId: myId, ownerName: myName, maps: shareableMaps.slice(0, 18) },
      },
      peerWorlds: {
        ...(activeParty.peerWorlds || {}),
        [myId]: { ownerId: myId, ownerName: myName, worlds: shareableWorlds.slice(0, 10) },
      },
      updatedAt: new Date().toISOString(),
    };
    await persistCloudRoomState(updated);
  }
}

export async function suggestPartyMap(
  partyCode: string,
  mapData?: GameMap | null,
  worldData?: GameWorld | null,
  stageIndex?: number
) {
  if (!partyCode || (!mapData && !worldData)) return;
  if (mapData?.localOnly || worldData?.localOnly) return;
  if (isLocalAccountMode() && (mapData?.authorId === getPartyPlayerId() || worldData?.authorId === getPartyPlayerId())) {
    return;
  }
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      await sendWsPayload({
        type: 'suggest_map',
        code: cleanCode,
        playerId: getPartyPlayerId(),
        ...(mapData ? { mapData } : {}),
        ...(worldData ? { worldData } : {}),
        ...(typeof stageIndex === 'number' ? { stageIndex } : {}),
      });
    } catch {}
  } else if (activeParty) {
    const myId = getPartyPlayerId();
    const myName = activeParty.players?.[myId]?.name || 'Player';
    const idx = Math.max(0, Number(stageIndex || 0));
    const resolvedMap = mapData || worldData?.levels?.[idx]?.mapSnapshot;
    if (!resolvedMap) return;
    const suggestion: PartyMapSuggestion = {
      mapId: resolvedMap.id,
      mapTitle: resolvedMap.title,
      mapData: resolvedMap,
      ...(worldData
        ? {
            worldId: worldData.id,
            worldTitle: worldData.title,
            worldData,
            stageIndex: idx,
          }
        : {}),
      byPlayerId: myId,
      byPlayerName: myName,
      ts: Date.now(),
    };
    const updated: PartyData = {
      ...activeParty,
      mapSuggestion: suggestion,
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
  }
}

export async function dismissPartySuggestion(partyCode: string) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      await sendWsPayload({
        type: 'dismiss_suggestion',
        code: cleanCode,
        playerId: getPartyPlayerId(),
      });
    } catch {}
  } else if (activeParty) {
    const updated: PartyData = {
      ...activeParty,
      mapSuggestion: null,
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
  }
}

export async function updatePartySettings(
  partyCode: string,
  updates: {
    gameMode?: PartyGameMode;
    mapData?: GameMap;
    worldData?: GameWorld | null;
    worldStageIndex?: number;
    discoverable?: boolean;
    maxPlayers?: number;
  }
) {
  if (!partyCode) return;
  if (updates.mapData?.localOnly || updates.worldData?.localOnly) return;
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    await sendWsPayload({
      type: 'update_settings',
      code: cleanCode,
      playerId: getPartyPlayerId(),
      ...updates,
    });
  } else if (activeParty && activeParty.hostId === getPartyPlayerId()) {
    const updated: PartyData = {
      ...activeParty,
      ...updates,
      mapId: updates.mapData ? updates.mapData.id : activeParty.mapId,
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
    for (const entry of rtcPeers.values()) {
      if (entry.ctrlChannel?.readyState === 'open') {
        try {
          entry.ctrlChannel.send(JSON.stringify({ type: 'host_party_sync', party: updated }));
        } catch {}
      }
    }
  }
}

export async function selectPartyWorldStage(
  partyCode: string,
  stageIndex: number,
  mapData?: GameMap | null,
  autoStart = false
) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    await sendWsPayload({
      type: 'select_world_stage',
      code: cleanCode,
      playerId: getPartyPlayerId(),
      stageIndex,
      ...(mapData ? { mapData } : {}),
      autoStart,
    });
  } else if (activeParty && activeParty.hostId === getPartyPlayerId() && activeParty.worldData) {
    const maxIdx = Math.max(0, activeParty.worldData.levels.length - 1);
    const nextIdx = Math.max(0, Math.min(maxIdx, Math.round(stageIndex)));
    const nextMap = mapData || activeParty.worldData.levels[nextIdx]?.mapSnapshot || activeParty.mapData;
    const updated: PartyData = {
      ...activeParty,
      worldStageIndex: nextIdx,
      mapData: nextMap,
      mapId: nextMap.id,
      status: autoStart || activeParty.status === 'playing' ? 'playing' : 'waiting',
      roundId:
        autoStart || activeParty.status === 'playing'
          ? (activeParty.roundId || 0) + 1
          : activeParty.roundId || 0,
      results: null,
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
    for (const entry of rtcPeers.values()) {
      if (entry.ctrlChannel?.readyState === 'open') {
        try {
          entry.ctrlChannel.send(JSON.stringify({ type: 'host_party_sync', party: updated }));
        } catch {}
      }
    }
  }
}

export async function startPartyGame(
  partyCode: string,
  mapData?: GameMap,
  worldData?: GameWorld | null,
  worldStageIndex?: number
) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    await sendWsPayload({
      type: 'start_game',
      code: cleanCode,
      playerId: getPartyPlayerId(),
      ...(mapData ? { mapData } : {}),
      ...(worldData !== undefined ? { worldData } : {}),
      ...(typeof worldStageIndex === 'number' ? { worldStageIndex } : {}),
    });
  } else if (activeParty && activeParty.hostId === getPartyPlayerId()) {
    const updated: PartyData = {
      ...activeParty,
      ...(mapData ? { mapData, mapId: mapData.id } : {}),
      ...(worldData !== undefined ? { worldData } : {}),
      ...(typeof worldStageIndex === 'number' ? { worldStageIndex } : {}),
      status: 'playing',
      roundId: (activeParty.roundId || 0) + 1,
      results: null,
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
    for (const entry of rtcPeers.values()) {
      if (entry.ctrlChannel?.readyState === 'open') {
        try {
          entry.ctrlChannel.send(JSON.stringify({ type: 'host_party_sync', party: updated }));
        } catch {}
      }
    }
  }
}

export async function returnPartyToLobby(partyCode: string) {
  if (!partyCode) return;
  const cleanCode = normalizeRoomCode(partyCode);
  if (ws && ws.readyState === WebSocket.OPEN) {
    await sendWsPayload({
      type: 'return_lobby',
      code: cleanCode,
      playerId: getPartyPlayerId(),
    });
  } else if (activeParty && activeParty.hostId === getPartyPlayerId()) {
    const updated: PartyData = {
      ...activeParty,
      status: 'waiting',
      results: null,
      updatedAt: new Date().toISOString(),
    };
    notifyPartyListeners(updated);
    await persistCloudRoomState(updated);
    for (const entry of rtcPeers.values()) {
      if (entry.ctrlChannel?.readyState === 'open') {
        try {
          entry.ctrlChannel.send(JSON.stringify({ type: 'host_party_sync', party: updated }));
        } catch {}
      }
    }
  }
}

export function leaveParty(partyCode?: string) {
  intentionalLeave = true;
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const code = normalizeRoomCode(partyCode || activeParty?.id || '');
  const myId = getPartyPlayerId();

  if (ws && ws.readyState === WebSocket.OPEN && code) {
    ws.send(
      JSON.stringify({
        type: 'leave_party',
        code,
        playerId: myId,
      })
    );
  } else if (cloudRoomMode && activeParty && code) {
    const snap = activeParty;
    void (async () => {
      try {
        const [{ db }, { doc, setDoc }] = await Promise.all([
          import('../firebase'),
          import('firebase/firestore'),
        ]);
        const nextPlayers = { ...(snap.players || {}) };
        delete nextPlayers[myId];
        const remainingIds = Object.keys(nextPlayers);
        if (remainingIds.length === 0) {
          await setDoc(
            doc(db, 'wifi_rooms', code),
            {
              status: 'closed',
              partyJson: JSON.stringify({ ...snap, status: 'closed', players: {} }),
              updatedAtMs: Date.now(),
            },
            { merge: true }
          );
        } else {
          const nextHostId = snap.hostId === myId ? remainingIds[0] : snap.hostId;
          const nextHost = nextPlayers[nextHostId];
          const updated: PartyData = {
            ...snap,
            hostId: nextHostId,
            hostName: nextHost?.name || snap.hostName,
            hostAvatar: nextHost?.avatar || snap.hostAvatar,
            players: nextPlayers,
            playerCount: remainingIds.length,
            updatedAt: new Date().toISOString(),
          };
          await setDoc(
            doc(db, 'wifi_rooms', code),
            {
              playerCount: remainingIds.length,
              partyJson: JSON.stringify(updated),
              updatedAtMs: Date.now(),
            },
            { merge: true }
          );
        }
      } catch {}
    })();
  }

  notifyPartyListeners(null);
}
