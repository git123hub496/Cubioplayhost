import { AvatarConfig, GameMap } from '../types';
import { getLocalMaps } from './mapStorage';

export interface CubioServerPeer {
  peerId: string;
  name: string;
  avatar: AvatarConfig;
  activityLabel: string;
  activeMapId: string | null;
  activeMapTitle: string | null;
  joinedServerId: string | null;
  mapsCount: number;
  joinedAt: number;
  updatedAt: number;
}

export interface CubioServerSummary {
  serverId: string;
  hostPeerId: string;
  hostName: string;
  hostAvatar: AvatarConfig;
  serverName: string;
  motd: string;
  startedAt: number;
  memberCount: number;
}

export interface CubioServerSharedMap {
  ownerPeerId: string;
  ownerName: string;
  ownerAvatar: AvatarConfig;
  map: GameMap;
}

export interface CubioServerChatMessage {
  id: string;
  senderPeerId: string;
  senderName: string;
  senderAvatar: AvatarConfig;
  text: string;
  createdAt: number;
}

export interface CubioServerState extends CubioServerSummary {
  members: CubioServerPeer[];
  wifiMaps: CubioServerSharedMap[];
  chatMessages: CubioServerChatMessage[];
}

export interface CubioServerHostConfig {
  autoStart: boolean;
  serverName: string;
  motd: string;
}

export interface CubioServersSnapshot {
  myPeerId: string;
  connected: boolean;
  hostConfig: CubioServerHostConfig;
  isHosting: boolean;
  hostedServerId: string | null;
  servers: CubioServerSummary[];
  wifiPeers: CubioServerPeer[];
  joinedServer: CubioServerState | null;
  notice: string | null;
  error: string | null;
}

const PEER_ID_KEY = 'cag_cubio_servers_tab_peer_id_v1';
const HOST_CONFIG_KEY = 'cag_cubio_server_host_config_v1';

export function getCubioServerTabPeerId(): string {
  try {
    let existing = sessionStorage.getItem(PEER_ID_KEY);
    if (!existing) {
      existing = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(PEER_ID_KEY, existing);
    }
    return existing;
  } catch {
    return `tab_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getServerHostConfig(fallbackName = 'Player'): CubioServerHostConfig {
  const defaultName = `${fallbackName}'s Cubio Server`;
  try {
    const raw = localStorage.getItem(HOST_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        autoStart: Boolean(parsed?.autoStart),
        serverName:
          typeof parsed?.serverName === 'string' && parsed.serverName.trim()
            ? parsed.serverName.trim().slice(0, 48)
            : defaultName,
        motd:
          typeof parsed?.motd === 'string' && parsed.motd.trim()
            ? parsed.motd.trim().slice(0, 100)
            : 'Wi-Fi maps, active players & live server chat',
      };
    }
  } catch {}
  return {
    autoStart: false,
    serverName: defaultName,
    motd: 'Wi-Fi maps, active players & live server chat',
  };
}

export function saveServerHostConfig(
  patch: Partial<CubioServerHostConfig>,
  fallbackName = 'Player'
): CubioServerHostConfig {
  const current = getServerHostConfig(fallbackName);
  const next: CubioServerHostConfig = {
    autoStart: typeof patch.autoStart === 'boolean' ? patch.autoStart : current.autoStart,
    serverName:
      typeof patch.serverName === 'string'
        ? patch.serverName.trim().slice(0, 48) || current.serverName
        : current.serverName,
    motd:
      typeof patch.motd === 'string'
        ? patch.motd.trim().slice(0, 100) || current.motd
        : current.motd,
  };
  try {
    localStorage.setItem(HOST_CONFIG_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

function getServersWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/cubio-servers`;
}

let socket: WebSocket | null = null;
let started = false;
let reconnectTimer: number | null = null;
let pingTimer: number | null = null;
let unloadingAttached = false;

let latestAvatar: AvatarConfig = {
  name: 'Player',
  color: '#ff9429',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};
let currentActivityLabel = 'On Home Screen';
let currentActiveMapId: string | null = null;
let currentActiveMapTitle: string | null = null;

let connected = false;
let hostConfig: CubioServerHostConfig = getServerHostConfig('Player');
let hostActiveInTab = false;
let servers: CubioServerSummary[] = [];
let wifiPeers: CubioServerPeer[] = [];
let joinedServer: CubioServerState | null = null;
let noticeMsg: string | null = null;
let errorMsg: string | null = null;

type ServersListener = (snapshot: CubioServersSnapshot) => void;
const listeners = new Set<ServersListener>();

function buildSnapshot(): CubioServersSnapshot {
  const myPeerId = getCubioServerTabPeerId();
  const hosted = servers.find((s) => s.hostPeerId === myPeerId) || null;
  return {
    myPeerId,
    connected,
    hostConfig,
    isHosting: Boolean(hosted) || (hostActiveInTab && connected),
    hostedServerId: hosted?.serverId || null,
    servers,
    wifiPeers,
    joinedServer,
    notice: noticeMsg,
    error: errorMsg,
  };
}

function notify() {
  const snap = buildSnapshot();
  listeners.forEach((fn) => {
    try {
      fn(snap);
    } catch {}
  });
}

function sendJson(payload: Record<string, any>): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false;
  try {
    socket.send(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function collectMyWifiMaps(): GameMap[] {
  try {
    return getLocalMaps().slice(0, 40);
  } catch {
    return [];
  }
}

function sendRegistration() {
  sendJson({
    type: 'register_peer',
    peerId: getCubioServerTabPeerId(),
    name: latestAvatar.name || 'Player',
    avatar: latestAvatar,
    activityLabel: currentActivityLabel,
    activeMapId: currentActiveMapId,
    activeMapTitle: currentActiveMapTitle,
    maps: collectMyWifiMaps(),
  });
}

function scheduleReconnect() {
  if (reconnectTimer !== null || !started) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (started) connectSocket();
  }, 2500);
}

function connectSocket() {
  if (typeof window === 'undefined') return;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  try {
    const ws = new WebSocket(getServersWsUrl());
    socket = ws;

    ws.onopen = () => {
      connected = true;
      errorMsg = null;
      sendRegistration();

      hostConfig = getServerHostConfig(latestAvatar.name || 'Player');
      if (hostActiveInTab || hostConfig.autoStart) {
        hostActiveInTab = true;
        sendJson({
          type: 'host_start',
          serverName: hostConfig.serverName,
          motd: hostConfig.motd,
        });
      }

      if (pingTimer !== null) window.clearInterval(pingTimer);
      pingTimer = window.setInterval(() => {
        sendJson({ type: 'ping' });
      }, 15_000);
      notify();
    };

    ws.onmessage = (event) => {
      let msg: any;
      try {
        msg = JSON.parse(String(event.data || '{}'));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'directory_update') {
        servers = Array.isArray(msg.servers) ? msg.servers : [];
        wifiPeers = Array.isArray(msg.wifiPeers) ? msg.wifiPeers : [];
        const myPeerId = getCubioServerTabPeerId();
        const myHosted = servers.find((s) => s.hostPeerId === myPeerId);
        if (!myHosted && hostActiveInTab && connected && joinedServer?.hostPeerId === myPeerId) {
          hostActiveInTab = false;
        }
        notify();
      } else if (msg.type === 'server_state' && msg.server) {
        joinedServer = msg.server as CubioServerState;
        errorMsg = null;
        notify();
      } else if (msg.type === 'server_closed') {
        if (joinedServer && joinedServer.serverId === msg.serverId) {
          joinedServer = null;
        }
        if (msg.serverName) {
          noticeMsg = `${msg.serverName}: ${msg.reason || 'Server went offline.'}`;
        }
        notify();
      } else if (msg.type === 'server_error') {
        errorMsg = typeof msg.message === 'string' ? msg.message : 'Server action failed.';
        notify();
      }
    };

    ws.onclose = () => {
      connected = false;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (socket === ws) {
        socket = null;
      }
      notify();
      scheduleReconnect();
    };

    ws.onerror = () => {
      // Handled via onclose reconnect loop
    };
  } catch {
    connected = false;
    scheduleReconnect();
  }
}

export function startCubioServersClient(avatar: AvatarConfig): () => void {
  latestAvatar = avatar;
  hostConfig = getServerHostConfig(avatar.name || 'Player');
  if (hostConfig.autoStart) {
    hostActiveInTab = true;
  }

  if (!unloadingAttached && typeof window !== 'undefined') {
    unloadingAttached = true;
    const stopHostOnExit = () => {
      if (hostActiveInTab) {
        sendJson({ type: 'host_stop' });
      }
    };
    const syncLocalMaps = () => {
      refreshCubioServerLocalMaps();
    };
    window.addEventListener('beforeunload', stopHostOnExit);
    window.addEventListener('pagehide', stopHostOnExit);
    window.addEventListener('cag_maps_updated', syncLocalMaps);
    window.addEventListener('storage', syncLocalMaps);
  }

  if (!started) {
    started = true;
    connectSocket();
  } else {
    sendRegistration();
  }

  return () => {
    // Kept running across screen changes so hosting persists until tab closes
  };
}

export function updateCubioServerPresence(
  avatar: AvatarConfig,
  activityLabel: string,
  activeMap?: { id?: string | null; title?: string | null } | null
) {
  latestAvatar = avatar;
  currentActivityLabel = activityLabel || 'On Cubio';
  currentActiveMapId = activeMap?.id || null;
  currentActiveMapTitle = activeMap?.title || null;
  hostConfig = getServerHostConfig(avatar.name || 'Player');

  if (started) {
    sendJson({
      type: 'update_presence',
      name: avatar.name || 'Player',
      avatar,
      activityLabel: currentActivityLabel,
      activeMapId: currentActiveMapId,
      activeMapTitle: currentActiveMapTitle,
    });
  }
}

export function refreshCubioServerLocalMaps() {
  if (!started) return;
  sendJson({
    type: 'update_maps',
    maps: collectMyWifiMaps(),
  });
}

export function startHostingCubioServer(serverName?: string, motd?: string): void {
  hostConfig = saveServerHostConfig(
    {
      ...(typeof serverName === 'string' && serverName.trim() ? { serverName } : {}),
      ...(typeof motd === 'string' && motd.trim() ? { motd } : {}),
    },
    latestAvatar.name || 'Player'
  );
  hostActiveInTab = true;
  noticeMsg = null;
  errorMsg = null;
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    connectSocket();
  } else {
    sendJson({
      type: 'host_start',
      serverName: hostConfig.serverName,
      motd: hostConfig.motd,
    });
  }
  notify();
}

export function stopHostingCubioServer(): void {
  hostActiveInTab = false;
  noticeMsg = null;
  sendJson({ type: 'host_stop' });
  notify();
}

export function updateCubioServerHostSettings(patch: Partial<CubioServerHostConfig>): void {
  hostConfig = saveServerHostConfig(patch, latestAvatar.name || 'Player');
  if (hostActiveInTab && connected) {
    sendJson({
      type: 'host_update',
      serverName: hostConfig.serverName,
      motd: hostConfig.motd,
    });
  }
  notify();
}

export function joinCubioServer(serverId: string): void {
  errorMsg = null;
  noticeMsg = null;
  sendJson({ type: 'join_server', serverId });
  notify();
}

export function leaveCubioServer(): void {
  joinedServer = null;
  sendJson({ type: 'leave_server' });
  notify();
}

export function sendCubioServerChat(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  return sendJson({ type: 'chat_send', text: clean });
}

export function subscribeCubioServers(listener: ServersListener): () => void {
  listeners.add(listener);
  listener(buildSnapshot());
  return () => {
    listeners.delete(listener);
  };
}
