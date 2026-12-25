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

export type CubioServersTransport = 'connecting' | 'websocket' | 'cloud' | 'offline';

export interface CubioServersSnapshot {
  myPeerId: string;
  connected: boolean;
  transport: CubioServersTransport;
  networkLabel: string | null;
  networkDetected: boolean;
  manualGroupCode: string;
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
const WIFI_GROUP_CODE_KEY = 'cag_cubio_wifi_group_code_v1';
const CACHED_IP_KEY = 'cag_cubio_detected_ipv4_v1';
const IP_CACHE_TTL_MS = 10 * 60 * 1000;

const CLOUD_PEER_STALE_MS = 90_000;
const CLOUD_SERVER_STALE_MS = 95_000;
const CLOUD_HEARTBEAT_MS = 25_000;
const CLOUD_MAX_MAPS_BYTES = 220_000;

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

function sanitizeManualGroupCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 20);
}

export function getStoredWifiGroupCode(): string {
  try {
    return sanitizeManualGroupCode(localStorage.getItem(WIFI_GROUP_CODE_KEY) || '');
  } catch {
    return '';
  }
}

function isValidIpv4(ip: string): boolean {
  const m = ip.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  return [m[1], m[2], m[3], m[4]].every((oct) => {
    const n = Number(oct);
    return Number.isInteger(n) && n >= 0 && n <= 255;
  });
}

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  const proto = (window.location.protocol || '').toLowerCase();
  if (proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:') return true;
  if (
    host === 'cubioplay.com' ||
    host === 'www.cubioplay.com' ||
    host.endsWith('.github.io') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.pages.dev')
  ) {
    return true;
  }
  return false;
}

function getServersWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/cubio-servers`;
}

function shortHashHex(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
}

function buildLocalNetworkInfo(ipv4: string | null, groupCode: string): {
  key: string;
  docId: string;
  label: string;
  detected: boolean;
} {
  if (groupCode) {
    return {
      key: `grp:${groupCode}`,
      docId: `grp_${groupCode}`,
      label: `Group ${groupCode}`,
      detected: true,
    };
  }
  if (ipv4 && isValidIpv4(ipv4)) {
    const key = `pub:${ipv4}`;
    return {
      key,
      docId: `pub_${ipv4.replace(/\./g, '_')}`,
      label: `Wi-Fi #${shortHashHex(key)}`,
      detected: true,
    };
  }
  return {
    key: 'local-wifi',
    docId: 'local_wifi',
    label: 'Local Wi-Fi',
    detected: true,
  };
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? window.setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      cache: 'no-store',
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

async function detectPublicIpv4(forceRefresh = false): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  if (!forceRefresh) {
    try {
      const raw = sessionStorage.getItem(CACHED_IP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          typeof parsed?.ip === 'string' &&
          isValidIpv4(parsed.ip) &&
          Date.now() - Number(parsed?.ts || 0) < IP_CACHE_TTL_MS
        ) {
          return parsed.ip;
        }
      }
    } catch {}
  }

  // Try IPv4-only endpoints first so dual-stack phones/laptops on the same Wi-Fi match cleanly
  const endpoints: Array<() => Promise<string | null>> = [
    async () => {
      const resp = await fetchWithTimeout('https://api.ipify.org?format=json', 3500);
      if (!resp.ok) return null;
      const data = await resp.json();
      const ip = typeof data?.ip === 'string' ? data.ip.trim() : '';
      return isValidIpv4(ip) ? ip : null;
    },
    async () => {
      const resp = await fetchWithTimeout('https://ipv4.icanhazip.com', 3500);
      if (!resp.ok) return null;
      const ip = (await resp.text()).trim();
      return isValidIpv4(ip) ? ip : null;
    },
    async () => {
      const resp = await fetchWithTimeout('https://checkip.amazonaws.com', 3500);
      if (!resp.ok) return null;
      const ip = (await resp.text()).trim();
      return isValidIpv4(ip) ? ip : null;
    },
  ];

  for (const run of endpoints) {
    try {
      const ip = await run();
      if (ip) {
        try {
          sessionStorage.setItem(CACHED_IP_KEY, JSON.stringify({ ip, ts: Date.now() }));
        } catch {}
        return ip;
      }
    } catch {}
  }

  return null;
}

let socket: WebSocket | null = null;
let started = false;
let reconnectTimer: number | null = null;
let pingTimer: number | null = null;
let unloadingAttached = false;
let wsFailCount = 0;

let activeTransport: CubioServersTransport = 'connecting';
let detectedIpv4: string | null = null;
let ipLookupInFlight: Promise<string | null> | null = null;
let manualGroupCode: string = getStoredWifiGroupCode();
let serverReportedNetworkLabel: string | null = null;
let serverReportedNetworkDetected = false;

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
let viewMountedCount = 0;
let servers: CubioServerSummary[] = [];
let wifiPeers: CubioServerPeer[] = [];
let joinedServer: CubioServerState | null = null;
let noticeMsg: string | null = null;
let errorMsg: string | null = null;

// Cloud (Firestore) relay state when WS server is unavailable (e.g. cubioplay.com / Android APK)
let cloudActive = false;
let cloudDocId: string | null = null;
let cloudUnsubServer: (() => void) | null = null;
let cloudUnsubPeers: (() => void) | null = null;
let cloudUnsubMessages: (() => void) | null = null;
let cloudHeartbeatTimer: number | null = null;
let cloudServerRecord: (CubioServerSummary & { updatedAtMs: number; memberPeerIds: string[] }) | null = null;
let cloudPeersMap = new Map<string, CubioServerPeer & { maps: GameMap[]; updatedAtMs: number }>();
let cloudMessagesList: CubioServerChatMessage[] = [];
let cloudJoinedFlag = false;
let cloudStartedAtMs = Date.now();

type ServersListener = (snapshot: CubioServersSnapshot) => void;
const listeners = new Set<ServersListener>();

function getEffectiveNetworkLabel(): string | null {
  if (activeTransport === 'websocket' && serverReportedNetworkLabel) {
    return serverReportedNetworkLabel;
  }
  if (manualGroupCode) {
    return `Group ${manualGroupCode}`;
  }
  if (detectedIpv4) {
    return buildLocalNetworkInfo(detectedIpv4, '').label;
  }
  if (activeTransport === 'cloud') {
    return 'Local Wi-Fi';
  }
  return serverReportedNetworkLabel;
}

function buildSnapshot(): CubioServersSnapshot {
  const myPeerId = getCubioServerTabPeerId();
  const hosted = servers.find((s) => s.hostPeerId === myPeerId) || null;
  const effectiveLabel = getEffectiveNetworkLabel();
  return {
    myPeerId,
    connected,
    transport: activeTransport,
    networkLabel: effectiveLabel,
    networkDetected:
      (activeTransport === 'websocket' && serverReportedNetworkDetected) ||
      (activeTransport === 'cloud' && connected) ||
      Boolean(detectedIpv4) ||
      Boolean(manualGroupCode),
    manualGroupCode,
    hostConfig,
    isHosting: Boolean(hosted),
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

function collectCompactMapsJson(): { json: string; count: number } {
  const all = collectMyWifiMaps();
  const accepted: GameMap[] = [];
  let size = 2;
  for (const m of all) {
    try {
      const compact: GameMap = {
        ...m,
        elements: Array.isArray(m.elements) ? m.elements.slice(0, 2000) : [],
      };
      const piece = JSON.stringify(compact);
      if (size + piece.length + 1 > CLOUD_MAX_MAPS_BYTES) {
        if (accepted.length === 0 && piece.length < 350_000) {
          accepted.push(compact);
        }
        break;
      }
      accepted.push(compact);
      size += piece.length + 1;
      if (accepted.length >= 16) break;
    } catch {}
  }
  try {
    return { json: JSON.stringify(accepted), count: accepted.length };
  } catch {
    return { json: '[]', count: 0 };
  }
}

function refreshDetectedIp(force = false): Promise<string | null> {
  if (ipLookupInFlight && !force) return ipLookupInFlight;
  const p = detectPublicIpv4(force)
    .then((ip) => {
      if (ip && ip !== detectedIpv4) {
        detectedIpv4 = ip;
        if (activeTransport === 'websocket' && socket?.readyState === WebSocket.OPEN) {
          sendJson({
            type: 'update_network',
            reportedIpv4: detectedIpv4,
            manualGroupCode,
          });
        } else if (cloudActive) {
          const desiredDoc = buildLocalNetworkInfo(detectedIpv4, manualGroupCode).docId;
          if (desiredDoc !== cloudDocId) {
            void switchCloudNetwork(desiredDoc);
          }
        }
        notify();
      } else if (!ip && activeTransport === 'cloud') {
        notify();
      }
      return detectedIpv4;
    })
    .finally(() => {
      if (ipLookupInFlight === p) ipLookupInFlight = null;
    });
  ipLookupInFlight = p;
  return p;
}

function sendRegistration() {
  // Send lightweight peer registration first so huge map payloads never stall discovery
  sendJson({
    type: 'register_peer',
    peerId: getCubioServerTabPeerId(),
    name: latestAvatar.name || 'Player',
    avatar: latestAvatar,
    activityLabel: currentActivityLabel,
    activeMapId: currentActiveMapId,
    activeMapTitle: currentActiveMapTitle,
    reportedIpv4: detectedIpv4 || undefined,
    manualGroupCode: manualGroupCode || undefined,
  });
  sendJson({
    type: 'update_maps',
    maps: collectMyWifiMaps(),
  });
}

function stopCloudListeners() {
  if (cloudUnsubServer) {
    try {
      cloudUnsubServer();
    } catch {}
    cloudUnsubServer = null;
  }
  if (cloudUnsubPeers) {
    try {
      cloudUnsubPeers();
    } catch {}
    cloudUnsubPeers = null;
  }
  if (cloudUnsubMessages) {
    try {
      cloudUnsubMessages();
    } catch {}
    cloudUnsubMessages = null;
  }
  if (cloudHeartbeatTimer !== null) {
    window.clearInterval(cloudHeartbeatTimer);
    cloudHeartbeatTimer = null;
  }
}

function rebuildCloudState() {
  const now = Date.now();
  const myPeerId = getCubioServerTabPeerId();

  // Filter fresh peers
  const activePeers: Array<CubioServerPeer & { maps: GameMap[]; updatedAtMs: number }> = [];
  for (const p of cloudPeersMap.values()) {
    if (now - p.updatedAtMs <= CLOUD_PEER_STALE_MS || p.peerId === myPeerId) {
      activePeers.push(p);
    }
  }
  activePeers.sort((a, b) => a.name.localeCompare(b.name));
  wifiPeers = activePeers.map(({ maps: _m, updatedAtMs: _u, ...pub }) => pub);

  // Check if single Wi-Fi server is alive
  const liveSrv =
    cloudServerRecord && now - cloudServerRecord.updatedAtMs <= CLOUD_SERVER_STALE_MS
      ? cloudServerRecord
      : null;

  if (!liveSrv) {
    if (cloudJoinedFlag && joinedServer) {
      noticeMsg = `${joinedServer.serverName}: Host tab closed or went offline.`;
      joinedServer = null;
      cloudJoinedFlag = false;
    }
    if (hostActiveInTab && cloudServerRecord && cloudServerRecord.hostPeerId === myPeerId) {
      // We were hosting but our doc expired — keep UI honest
      hostActiveInTab = false;
    }
    servers = [];
    notify();
    return;
  }

  const activePeerIds = new Set(activePeers.map((p) => p.peerId));
  const memberIds = new Set<string>([
    liveSrv.hostPeerId,
    ...liveSrv.memberPeerIds.filter((id) => activePeerIds.has(id)),
    ...activePeers.filter((p) => p.joinedServerId === liveSrv.serverId).map((p) => p.peerId),
  ]);

  const summary: CubioServerSummary = {
    serverId: liveSrv.serverId,
    hostPeerId: liveSrv.hostPeerId,
    hostName: liveSrv.hostName,
    hostAvatar: liveSrv.hostAvatar,
    serverName: liveSrv.serverName,
    motd: liveSrv.motd,
    startedAt: liveSrv.startedAt,
    memberCount: Math.max(1, memberIds.size),
  };
  servers = [summary];

  if (cloudJoinedFlag || liveSrv.hostPeerId === myPeerId) {
    cloudJoinedFlag = true;
    if (liveSrv.hostPeerId === myPeerId) {
      hostActiveInTab = true;
    } else if (hostActiveInTab) {
      // Another peer owns the Wi-Fi server — only one can exist!
      hostActiveInTab = false;
    }

    const members: CubioServerPeer[] = activePeers
      .filter((p) => memberIds.has(p.peerId))
      .map(({ maps: _m, updatedAtMs: _u, ...pub }) => pub)
      .sort((a, b) =>
        a.peerId === liveSrv.hostPeerId ? -1 : b.peerId === liveSrv.hostPeerId ? 1 : a.name.localeCompare(b.name)
      );

    const wifiMaps: CubioServerSharedMap[] = [];
    const seenMapIds = new Set<string>();
    for (const p of activePeers) {
      for (const m of p.maps) {
        const mid = String(m?.id || '').trim();
        if (!mid || seenMapIds.has(mid)) continue;
        seenMapIds.add(mid);
        wifiMaps.push({
          ownerPeerId: p.peerId,
          ownerName: p.name,
          ownerAvatar: p.avatar,
          map: m,
        });
      }
    }

    joinedServer = {
      ...summary,
      members,
      wifiMaps,
      chatMessages: cloudMessagesList.slice(-80),
    };
  } else {
    joinedServer = null;
  }

  notify();
}

async function writeCloudPeerDoc(docId: string, includeMaps = false) {
  try {
    const [{ db }, { doc, setDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const myPeerId = getCubioServerTabPeerId();
    const myJoinedId =
      cloudJoinedFlag && cloudServerRecord ? cloudServerRecord.serverId : null;
    const payload: Record<string, any> = {
      peerId: myPeerId,
      name: (latestAvatar.name || 'Player').slice(0, 32),
      avatarJson: JSON.stringify(latestAvatar),
      activityLabel: (currentActivityLabel || 'On Cubio').slice(0, 72),
      activeMapId: currentActiveMapId || null,
      activeMapTitle: currentActiveMapTitle || null,
      joinedServerId: myJoinedId,
      joinedAt: cloudStartedAtMs,
      updatedAtMs: Date.now(),
    };
    if (includeMaps) {
      const compact = collectCompactMapsJson();
      payload.mapsJson = compact.json;
      payload.mapsCount = compact.count;
    }
    await setDoc(doc(db, 'cubio_wifi_servers', docId, 'peers', myPeerId), payload, {
      merge: true,
    });
  } catch (err) {
    console.warn('[cubio-servers] cloud peer write failed:', err);
  }
}

async function deleteCloudPeerDoc(docId: string) {
  try {
    const [{ db }, { doc, deleteDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    await deleteDoc(doc(db, 'cubio_wifi_servers', docId, 'peers', getCubioServerTabPeerId()));
  } catch {}
}

async function cloudHeartbeatTick() {
  if (!cloudActive || !cloudDocId) return;
  const docId = cloudDocId;
  await writeCloudPeerDoc(docId, false);
  const myPeerId = getCubioServerTabPeerId();
  if (hostActiveInTab && cloudServerRecord && cloudServerRecord.hostPeerId === myPeerId) {
    try {
      const [{ db }, { doc, updateDoc }] = await Promise.all([
        import('../firebase'),
        import('firebase/firestore'),
      ]);
      await updateDoc(doc(db, 'cubio_wifi_servers', docId), {
        hostName: (latestAvatar.name || 'Player').slice(0, 32),
        hostAvatarJson: JSON.stringify(latestAvatar),
        updatedAtMs: Date.now(),
      });
    } catch {}
  }
}

async function cloudStartHosting(serverName?: string, motd?: string) {
  if (!cloudDocId) {
    await startCloudRelay();
  }
  const docId = cloudDocId;
  if (!docId) return;

  const myPeerId = getCubioServerTabPeerId();
  const cleanName = (serverName || hostConfig.serverName || `${latestAvatar.name || 'Player'}'s Cubio Server`).trim().slice(0, 48);
  const cleanMotd = (motd || hostConfig.motd || 'Wi-Fi maps, active players & live server chat').trim().slice(0, 100);

  try {
    const [{ db }, { doc, runTransaction, setDoc, collection }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const srvRef = doc(db, 'cubio_wifi_servers', docId);
    const now = Date.now();
    let result: { mode: 'hosted' | 'joined_existing'; serverName: string; serverId: string } = {
      mode: 'hosted',
      serverName: cleanName,
      serverId: `srv_${docId}`,
    };

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(srvRef);
      if (snap.exists()) {
        const data = snap.data() as Record<string, any>;
        const updatedMs = Number(data?.updatedAtMs || 0);
        const existingHostId = String(data?.hostPeerId || '');
        const existingName = String(data?.serverName || 'Cubio Server');
        const existingServerId = String(data?.serverId || `srv_${docId}`);
        const isAlive = now - updatedMs <= CLOUD_SERVER_STALE_MS;

        // STRICT SINGLE-SERVER RULE: If another active server exists on this Wi-Fi, join it instead!
        if (isAlive && existingHostId && existingHostId !== myPeerId) {
          result = {
            mode: 'joined_existing',
            serverName: existingName,
            serverId: existingServerId,
          };
          return;
        }
      }

      const newServerId =
        snap.exists() && snap.data()?.hostPeerId === myPeerId && snap.data()?.serverId
          ? String(snap.data()?.serverId)
          : `srv_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      result = {
        mode: 'hosted',
        serverName: cleanName,
        serverId: newServerId,
      };
      tx.set(srvRef, {
        serverId: newServerId,
        hostPeerId: myPeerId,
        hostName: (latestAvatar.name || 'Player').slice(0, 32),
        hostAvatarJson: JSON.stringify(latestAvatar),
        serverName: cleanName,
        motd: cleanMotd,
        startedAt:
          snap.exists() && snap.data()?.hostPeerId === myPeerId
            ? Number(snap.data()?.startedAt || now)
            : now,
        updatedAtMs: now,
        networkLabel: getEffectiveNetworkLabel() || 'Local Wi-Fi',
      });
    });

    if (result.mode === 'joined_existing') {
      hostActiveInTab = false;
      cloudJoinedFlag = true;
      noticeMsg = `Only one Cubio Server can exist on this Wi-Fi. Joined "${result.serverName}" instead.`;
      errorMsg = null;
      await writeCloudPeerDoc(docId, true);
    } else {
      hostActiveInTab = true;
      cloudJoinedFlag = true;
      noticeMsg = null;
      errorMsg = null;
      await writeCloudPeerDoc(docId, true);
      const sysRef = doc(collection(db, 'cubio_wifi_servers', docId, 'messages'));
      await setDoc(sysRef, {
        id: sysRef.id,
        senderPeerId: 'system',
        senderName: 'Server',
        senderAvatarJson: JSON.stringify(latestAvatar),
        text: `${cleanName} is now online from ${latestAvatar.name || 'Player'}'s tab.`,
        createdAt: Date.now(),
      }).catch(() => {});
    }
    rebuildCloudState();
  } catch (err) {
    errorMsg = 'Could not reach the Wi-Fi server relay. Check your internet connection and try again.';
    console.warn('[cubio-servers] cloud host failed:', err);
    notify();
  }
}

async function cloudStopHosting() {
  hostActiveInTab = false;
  cloudJoinedFlag = false;
  joinedServer = null;
  const docId = cloudDocId;
  if (!docId) {
    notify();
    return;
  }
  const myPeerId = getCubioServerTabPeerId();
  try {
    const [{ db }, { doc, runTransaction }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const srvRef = doc(db, 'cubio_wifi_servers', docId);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(srvRef);
      if (snap.exists() && snap.data()?.hostPeerId === myPeerId) {
        tx.delete(srvRef);
      }
    });
    await writeCloudPeerDoc(docId, false);
  } catch {}
  rebuildCloudState();
}

async function cloudUpdateHostSettings(serverName: string, motd: string) {
  if (!cloudDocId || !hostActiveInTab) return;
  const myPeerId = getCubioServerTabPeerId();
  if (!cloudServerRecord || cloudServerRecord.hostPeerId !== myPeerId) return;
  try {
    const [{ db }, { doc, updateDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    await updateDoc(doc(db, 'cubio_wifi_servers', cloudDocId), {
      serverName: serverName.slice(0, 48),
      motd: motd.slice(0, 100),
      updatedAtMs: Date.now(),
    });
  } catch {}
}

async function cloudJoinServer(serverId: string) {
  if (!cloudDocId) return;
  const liveSrv =
    cloudServerRecord && Date.now() - cloudServerRecord.updatedAtMs <= CLOUD_SERVER_STALE_MS
      ? cloudServerRecord
      : null;
  if (!liveSrv || (serverId && liveSrv.serverId !== serverId)) {
    errorMsg = 'That Cubio Server is offline.';
    notify();
    return;
  }
  cloudJoinedFlag = true;
  errorMsg = null;
  noticeMsg = null;
  await writeCloudPeerDoc(cloudDocId, true);
  rebuildCloudState();
}

async function cloudLeaveServer() {
  cloudJoinedFlag = false;
  joinedServer = null;
  if (cloudDocId) {
    await writeCloudPeerDoc(cloudDocId, false);
  }
  rebuildCloudState();
}

async function cloudSendChat(text: string): Promise<boolean> {
  if (!cloudDocId || !cloudJoinedFlag) return false;
  try {
    const [{ db }, { doc, setDoc, collection }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const msgRef = doc(collection(db, 'cubio_wifi_servers', cloudDocId, 'messages'));
    await setDoc(msgRef, {
      id: msgRef.id,
      senderPeerId: getCubioServerTabPeerId(),
      senderName: (latestAvatar.name || 'Player').slice(0, 32),
      senderAvatarJson: JSON.stringify(latestAvatar),
      text: text.slice(0, 280),
      createdAt: Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

async function switchCloudNetwork(targetDocId: string) {
  const prevDocId = cloudDocId;
  const wasHosting = hostActiveInTab;
  if (prevDocId && prevDocId !== targetDocId) {
    if (wasHosting) {
      await cloudStopHosting();
    }
    await deleteCloudPeerDoc(prevDocId);
  }
  cloudJoinedFlag = false;
  joinedServer = null;
  cloudServerRecord = null;
  cloudPeersMap.clear();
  cloudMessagesList = [];
  stopCloudListeners();
  cloudDocId = null;
  cloudActive = false;
  await startCloudRelay(targetDocId, wasHosting);
}

async function startCloudRelay(forcedDocId?: string, tryAutoHost = false) {
  if (typeof window === 'undefined') return;
  activeTransport = 'cloud';
  cloudActive = true;
  connected = false;
  notify();

  if (!detectedIpv4 && !manualGroupCode) {
    detectedIpv4 = await detectPublicIpv4(false);
  }
  const info = buildLocalNetworkInfo(detectedIpv4, manualGroupCode);
  const docId = forcedDocId || info.docId;

  if (cloudDocId === docId && cloudUnsubServer) {
    connected = true;
    notify();
    return;
  }

  stopCloudListeners();
  cloudDocId = docId;

  try {
    const [{ db }, { doc, collection, onSnapshot, query, orderBy, limit }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);

    const srvRef = doc(db, 'cubio_wifi_servers', docId);
    cloudUnsubServer = onSnapshot(
      srvRef,
      (snap) => {
        if (!snap.exists()) {
          cloudServerRecord = null;
        } else {
          const d = snap.data() as Record<string, any>;
          let hostAvatar: AvatarConfig = latestAvatar;
          try {
            if (d.hostAvatarJson) hostAvatar = JSON.parse(String(d.hostAvatarJson));
          } catch {}
          cloudServerRecord = {
            serverId: String(d.serverId || `srv_${docId}`),
            hostPeerId: String(d.hostPeerId || ''),
            hostName: String(d.hostName || 'Host'),
            hostAvatar,
            serverName: String(d.serverName || 'Cubio Server'),
            motd: String(d.motd || ''),
            startedAt: Number(d.startedAt || Date.now()),
            memberCount: 1,
            updatedAtMs: Number(d.updatedAtMs || 0),
            memberPeerIds: [],
          };
        }
        connected = true;
        errorMsg = null;
        rebuildCloudState();
      },
      (err) => {
        console.warn('[cubio-servers] cloud server listener error:', err);
        activeTransport = 'offline';
        connected = false;
        errorMsg = 'Could not connect to Wi-Fi servers right now.';
        notify();
      }
    );

    const peersQ = query(collection(db, 'cubio_wifi_servers', docId, 'peers'), limit(40));
    cloudUnsubPeers = onSnapshot(
      peersQ,
      (snap) => {
        const nextMap = new Map<string, CubioServerPeer & { maps: GameMap[]; updatedAtMs: number }>();
        snap.forEach((pDoc) => {
          const d = pDoc.data() as Record<string, any>;
          let av: AvatarConfig = {
            name: String(d.name || 'Player'),
            color: '#ff9429',
            eyeStyle: 'normal',
            hat: 'none',
            trail: 'none',
          };
          try {
            if (d.avatarJson) av = JSON.parse(String(d.avatarJson));
          } catch {}
          let parsedMaps: GameMap[] = [];
          try {
            if (d.mapsJson) {
              const raw = JSON.parse(String(d.mapsJson));
              if (Array.isArray(raw)) parsedMaps = raw;
            }
          } catch {}
          const peerRecord: CubioServerPeer & { maps: GameMap[]; updatedAtMs: number } = {
            peerId: String(d.peerId || pDoc.id),
            name: String(d.name || 'Player'),
            avatar: av,
            activityLabel: String(d.activityLabel || 'On Cubio'),
            activeMapId: d.activeMapId ? String(d.activeMapId) : null,
            activeMapTitle: d.activeMapTitle ? String(d.activeMapTitle) : null,
            joinedServerId: d.joinedServerId ? String(d.joinedServerId) : null,
            mapsCount: Number(d.mapsCount ?? parsedMaps.length),
            joinedAt: Number(d.joinedAt || Date.now()),
            updatedAt: Number(d.updatedAtMs || 0),
            updatedAtMs: Number(d.updatedAtMs || 0),
            maps: parsedMaps,
          };
          nextMap.set(peerRecord.peerId, peerRecord);
        });
        cloudPeersMap = nextMap;
        connected = true;
        rebuildCloudState();
      },
      () => {}
    );

    const msgsQ = query(
      collection(db, 'cubio_wifi_servers', docId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    cloudUnsubMessages = onSnapshot(
      msgsQ,
      (snap) => {
        const list: CubioServerChatMessage[] = [];
        snap.forEach((mDoc) => {
          const d = mDoc.data() as Record<string, any>;
          let av: AvatarConfig = latestAvatar;
          try {
            if (d.senderAvatarJson) av = JSON.parse(String(d.senderAvatarJson));
          } catch {}
          list.push({
            id: String(d.id || mDoc.id),
            senderPeerId: String(d.senderPeerId || 'player'),
            senderName: String(d.senderName || 'Player'),
            senderAvatar: av,
            text: String(d.text || ''),
            createdAt: Number(d.createdAt || Date.now()),
          });
        });
        list.sort((a, b) => a.createdAt - b.createdAt);
        cloudMessagesList = list;
        rebuildCloudState();
      },
      () => {}
    );

    await writeCloudPeerDoc(docId, true);
    connected = true;
    errorMsg = null;

    if (tryAutoHost || hostActiveInTab || hostConfig.autoStart) {
      await cloudStartHosting(hostConfig.serverName, hostConfig.motd);
    }

    cloudHeartbeatTimer = window.setInterval(() => {
      void cloudHeartbeatTick();
    }, CLOUD_HEARTBEAT_MS);

    notify();
  } catch (err) {
    console.warn('[cubio-servers] cloud relay init error:', err);
    activeTransport = 'offline';
    connected = false;
    errorMsg = 'Could not detect Wi-Fi servers right now. Click Refresh to retry.';
    notify();
  }
}

function scheduleReconnect() {
  if (reconnectTimer !== null || !started) return;
  if (cloudActive) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (started && !cloudActive) connectSocket();
  }, 2500);
}

function connectSocket() {
  if (typeof window === 'undefined') return;
  if (isKnownStaticHost()) {
    void startCloudRelay();
    return;
  }
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  activeTransport = 'connecting';
  notify();

  let openedOnce = false;
  const fallbackTimer = window.setTimeout(() => {
    if (!openedOnce && !cloudActive && socket && socket.readyState !== WebSocket.OPEN) {
      try {
        socket.close();
      } catch {}
      void startCloudRelay();
    }
  }, 3000);

  try {
    const ws = new WebSocket(getServersWsUrl());
    socket = ws;

    ws.onopen = () => {
      window.clearTimeout(fallbackTimer);
      openedOnce = true;
      wsFailCount = 0;
      if (cloudActive) {
        stopCloudListeners();
        cloudActive = false;
        cloudDocId = null;
      }
      activeTransport = 'websocket';
      connected = true;
      errorMsg = null;
      sendRegistration();
      void refreshDetectedIp(false);

      hostConfig = getServerHostConfig(latestAvatar.name || 'Player');
      if (hostActiveInTab || hostConfig.autoStart) {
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
        if (typeof msg.networkLabel === 'string' && msg.networkLabel.trim()) {
          serverReportedNetworkLabel = msg.networkLabel.trim();
          serverReportedNetworkDetected = Boolean(msg.networkDetected !== false);
        }
        const myPeerId = getCubioServerTabPeerId();
        const myHosted = servers.find((s) => s.hostPeerId === myPeerId);
        if (myHosted) {
          hostActiveInTab = true;
        }
        notify();
      } else if (msg.type === 'server_state' && msg.server) {
        joinedServer = msg.server as CubioServerState;
        errorMsg = null;
        notify();
      } else if (msg.type === 'server_exists_redirect') {
        hostActiveInTab = false;
        errorMsg = null;
        noticeMsg =
          typeof msg.message === 'string'
            ? msg.message
            : `Only one Cubio Server can exist on this Wi-Fi. Joined "${msg.serverName || 'the active server'}" instead.`;
        notify();
      } else if (msg.type === 'server_closed') {
        const myPeerId = getCubioServerTabPeerId();
        if (joinedServer && joinedServer.serverId === msg.serverId) {
          if (joinedServer.hostPeerId === myPeerId) {
            hostActiveInTab = false;
          }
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
      window.clearTimeout(fallbackTimer);
      connected = false;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (socket === ws) {
        socket = null;
      }
      if (!openedOnce) {
        wsFailCount += 1;
        if (wsFailCount >= 1) {
          void startCloudRelay();
          return;
        }
      }
      notify();
      scheduleReconnect();
    };

    ws.onerror = () => {
      // Handled via onclose / fallbackTimer
    };
  } catch {
    window.clearTimeout(fallbackTimer);
    connected = false;
    void startCloudRelay();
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
      if (activeTransport === 'websocket') {
        if (hostActiveInTab) {
          sendJson({ type: 'host_stop' });
        }
      } else if (cloudActive && cloudDocId) {
        if (hostActiveInTab) {
          void cloudStopHosting();
        }
        void deleteCloudPeerDoc(cloudDocId);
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
    void refreshDetectedIp(false);
    connectSocket();
  } else if (activeTransport === 'websocket') {
    sendRegistration();
  } else if (cloudActive && cloudDocId) {
    void writeCloudPeerDoc(cloudDocId, false);
  }

  return () => {
    // Kept running across screen changes so hosting persists until tab closes
  };
}

export function enterCubioServersView() {
  viewMountedCount += 1;
  if (cloudActive && cloudDocId) {
    void writeCloudPeerDoc(cloudDocId, true);
  }
  return () => {
    viewMountedCount = Math.max(0, viewMountedCount - 1);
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

  if (!started) return;
  if (activeTransport === 'websocket') {
    sendJson({
      type: 'update_presence',
      name: avatar.name || 'Player',
      avatar,
      activityLabel: currentActivityLabel,
      activeMapId: currentActiveMapId,
      activeMapTitle: currentActiveMapTitle,
    });
  } else if (cloudActive && cloudDocId && (viewMountedCount > 0 || hostActiveInTab || cloudJoinedFlag)) {
    void writeCloudPeerDoc(cloudDocId, false);
  }
}

export function refreshCubioServerLocalMaps() {
  if (!started) return;
  if (activeTransport === 'websocket') {
    sendJson({
      type: 'update_maps',
      maps: collectMyWifiMaps(),
    });
  } else if (cloudActive && cloudDocId) {
    void writeCloudPeerDoc(cloudDocId, true);
  }
}

export function rescanCubioWifi() {
  noticeMsg = null;
  errorMsg = null;
  notify();
  void refreshDetectedIp(true).then(() => {
    if (activeTransport === 'websocket' && socket?.readyState === WebSocket.OPEN) {
      sendJson({
        type: 'update_network',
        reportedIpv4: detectedIpv4 || undefined,
        manualGroupCode: manualGroupCode || undefined,
      });
      sendJson({
        type: 'update_maps',
        maps: collectMyWifiMaps(),
      });
    } else if (cloudActive) {
      const targetDoc = buildLocalNetworkInfo(detectedIpv4, manualGroupCode).docId;
      void switchCloudNetwork(targetDoc);
    } else {
      wsFailCount = 0;
      connectSocket();
    }
  });
}

export function setCubioWifiGroupCode(rawCode: string) {
  const clean = sanitizeManualGroupCode(rawCode);
  manualGroupCode = clean;
  try {
    if (clean) {
      localStorage.setItem(WIFI_GROUP_CODE_KEY, clean);
    } else {
      localStorage.removeItem(WIFI_GROUP_CODE_KEY);
    }
  } catch {}
  noticeMsg = clean
    ? `Switched to manual Wi-Fi group ${clean}.`
    : 'Switched back to automatic Wi-Fi detection.';
  errorMsg = null;
  serverReportedNetworkLabel = null;

  if (activeTransport === 'websocket' && socket?.readyState === WebSocket.OPEN) {
    sendJson({
      type: 'update_network',
      reportedIpv4: detectedIpv4 || undefined,
      manualGroupCode: clean || undefined,
    });
  } else if (cloudActive) {
    const targetDoc = buildLocalNetworkInfo(detectedIpv4, clean).docId;
    void switchCloudNetwork(targetDoc);
  }
  notify();
}

export function startHostingCubioServer(serverName?: string, motd?: string): void {
  const myPeerId = getCubioServerTabPeerId();
  const otherServer = servers.find((s) => s.hostPeerId !== myPeerId);

  // Client-side guard matching server rule: only one server can exist per Wi-Fi
  if (otherServer) {
    hostActiveInTab = false;
    errorMsg = null;
    noticeMsg = `Only one Cubio Server can exist on this Wi-Fi. Joined "${otherServer.serverName}" instead.`;
    joinCubioServer(otherServer.serverId);
    return;
  }

  hostConfig = saveServerHostConfig(
    {
      ...(typeof serverName === 'string' && serverName.trim() ? { serverName } : {}),
      ...(typeof motd === 'string' && motd.trim() ? { motd } : {}),
    },
    latestAvatar.name || 'Player'
  );
  noticeMsg = null;
  errorMsg = null;

  if (cloudActive) {
    void cloudStartHosting(hostConfig.serverName, hostConfig.motd);
    return;
  }

  hostActiveInTab = true;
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
  if (cloudActive) {
    void cloudStopHosting();
    return;
  }
  sendJson({ type: 'host_stop' });
  notify();
}

export function updateCubioServerHostSettings(patch: Partial<CubioServerHostConfig>): void {
  hostConfig = saveServerHostConfig(patch, latestAvatar.name || 'Player');
  if (cloudActive && hostActiveInTab) {
    void cloudUpdateHostSettings(hostConfig.serverName, hostConfig.motd);
  } else if (hostActiveInTab && connected && activeTransport === 'websocket') {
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
  if (cloudActive) {
    void cloudJoinServer(serverId);
    return;
  }
  sendJson({ type: 'join_server', serverId });
  notify();
}

export function leaveCubioServer(): void {
  joinedServer = null;
  if (cloudActive) {
    void cloudLeaveServer();
    return;
  }
  sendJson({ type: 'leave_server' });
  notify();
}

export function sendCubioServerChat(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  if (cloudActive) {
    void cloudSendChat(clean);
    return true;
  }
  return sendJson({ type: 'chat_send', text: clean });
}

export function subscribeCubioServers(listener: ServersListener): () => void {
  listeners.add(listener);
  listener(buildSnapshot());
  return () => {
    listeners.delete(listener);
  };
}
