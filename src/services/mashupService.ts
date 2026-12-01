import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { AvatarConfig, GameMap } from '../types';
import { DEFAULT_MAPS } from './defaultMaps';
import {
  PartyData,
  createWifiParty,
  getPartyPlayerId,
  joinWifiParty,
  leaveParty,
  startPartyGame,
  subscribeActiveParty,
} from './partyService';
import { stripLocalSkinFromAvatar } from './avatarStyle';

/**
 * Cubio Mini Mashups: press one button, get paired with a random player who is also searching,
 * see "Connected", race a short map, then rematch / find someone new / go home.
 *
 * How it works (so it also runs on static hosting with no game server):
 *  - Players wait in the Firestore collection `mashup_queue` (with a heartbeat so ghosts expire).
 *  - Whoever finds a waiting player first claims BOTH queue entries in one transaction, creates a
 *    `mashup_matches/{id}` document (which also picks the map), and becomes the host.
 *  - The host opens an online "race" party; the guest joins it with the code from the match doc.
 *  - The race itself is the regular party race (countdown, live positions, winner, finish times).
 *  - Rematch votes and "I left" flags are stored on the match doc so they work even if the
 *    peer-to-peer channel is flaky.
 *
 * The session lives here, not in a screen, because the app swaps screens when the race starts.
 */

export type MashupPhase = 'idle' | 'searching' | 'connected' | 'launching' | 'playing' | 'error';

export interface MashupOpponent {
  id: string;
  name: string;
  avatar: AvatarConfig | null;
}

export interface MashupState {
  phase: MashupPhase;
  role: 'host' | 'guest' | null;
  opponent: MashupOpponent | null;
  map: GameMap | null;
  matchId: string | null;
  partyCode: string | null;
  searchStartedAt: number | null;
  /** current race round number (1 = first race, increments on each rematch) */
  round: number;
  rematch: { me: boolean; them: boolean };
  opponentLeft: boolean;
  error: string | null;
}

const QUEUE = 'mashup_queue';
const MATCHES = 'mashup_matches';
const HEARTBEAT_MS = 4000;
const STALE_AFTER_MS = 15000;
const MATCH_POLL_MS = 2200;
const CONNECTED_SPLASH_MS = 2200;
const GUEST_JOIN_TIMEOUT_MS = 30000;

/** Short maps only: a Mini Mashup should take well under a minute. Add map ids here to widen the pool. */
export const MASHUP_MAP_IDS = ['CAG-LAVA-LEAP', 'CAG-SPIKE-DODGE', 'CAG-TUTORIAL'];

const IDLE: MashupState = {
  phase: 'idle',
  role: null,
  opponent: null,
  map: null,
  matchId: null,
  partyCode: null,
  searchStartedAt: null,
  round: 0,
  rematch: { me: false, them: false },
  opponentLeft: false,
  error: null,
};

let state: MashupState = { ...IDLE };
const listeners = new Set<(s: MashupState) => void>();

let seq = 0; // bumped on every start/cancel so stale async work can tell it should stop
let myAvatar: AvatarConfig | null = null;
let heartbeatTimer: number | null = null;
let pollTimer: number | null = null;
let connectedAt = 0;
let unsubQueue: (() => void) | null = null;
let unsubMatch: (() => void) | null = null;
let unsubParty: (() => void) | null = null;
let guestJoinStarted = false;
let hostStartedRound = 0;
let bothSeenInParty = false;

function emit() {
  for (const cb of listeners) cb(state);
}

function setState(patch: Partial<MashupState>) {
  state = { ...state, ...patch };
  emit();
}

export function getMashupState(): MashupState {
  return state;
}

export function subscribeMashup(cb: (s: MashupState) => void): () => void {
  listeners.add(cb);
  cb(state);
  return () => {
    listeners.delete(cb);
  };
}

export function isMashupActive(): boolean {
  return state.phase !== 'idle';
}

function parseAvatar(json: unknown, fallbackName: string): AvatarConfig | null {
  try {
    if (typeof json === 'string' && json) {
      return stripLocalSkinFromAvatar(JSON.parse(json) as AvatarConfig);
    }
  } catch {}
  return {
    name: fallbackName,
    color: '#ffffff',
    eyeStyle: 'normal',
    hat: 'none',
    trail: 'none',
  } as AvatarConfig;
}

function pickMap(): GameMap {
  const pool = DEFAULT_MAPS.filter((m) => MASHUP_MAP_IDS.includes(m.id));
  const list = pool.length > 0 ? pool : DEFAULT_MAPS;
  return list[Math.floor(Math.random() * list.length)];
}

function clearTimers() {
  if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
  if (pollTimer !== null) window.clearInterval(pollTimer);
  heartbeatTimer = null;
  pollTimer = null;
}

function clearSubscriptions() {
  unsubQueue?.();
  unsubMatch?.();
  unsubParty?.();
  unsubQueue = null;
  unsubMatch = null;
  unsubParty = null;
}

async function removeMyQueueEntry() {
  try {
    await deleteDoc(doc(db, QUEUE, getPartyPlayerId()));
  } catch {}
}

// ------------------------------------------------------------------ searching

export async function startMashupSearch(avatar: AvatarConfig): Promise<void> {
  await leaveMashup({ silent: true });
  const mySeq = ++seq;
  const cleanAvatar = stripLocalSkinFromAvatar(avatar);
  myAvatar = cleanAvatar;
  guestJoinStarted = false;
  hostStartedRound = 0;
  bothSeenInParty = false;

  const myId = getPartyPlayerId();
  const myName = (cleanAvatar.name || 'Player').trim() || 'Player';
  setState({ ...IDLE, phase: 'searching', searchStartedAt: Date.now() });

  const queueRef = doc(db, QUEUE, myId);
  try {
    await setDoc(queueRef, {
      id: myId,
      name: myName,
      avatarJson: JSON.stringify(cleanAvatar),
      status: 'waiting',
      matchId: null,
      joinedAt: Date.now(),
      heartbeat: Date.now(),
    });
  } catch {
    if (mySeq === seq) {
      setState({ phase: 'error', error: "Couldn't reach the matchmaker. Check your connection and try again." });
    }
    return;
  }
  if (mySeq !== seq) return;

  heartbeatTimer = window.setInterval(() => {
    if (state.phase !== 'searching') return;
    updateDoc(queueRef, { heartbeat: Date.now() }).catch(() => {});
  }, HEARTBEAT_MS);

  // If someone else claims us, our own queue entry flips to "matched".
  unsubQueue = onSnapshot(queueRef, (snap) => {
    const d = snap.data();
    if (d && d.status === 'matched' && d.matchId) void onMatched(String(d.matchId), mySeq);
  });

  const tick = () => void findOpponent(mySeq, myId, myName, cleanAvatar);
  pollTimer = window.setInterval(tick, MATCH_POLL_MS);
  tick();
}

async function findOpponent(mySeq: number, myId: string, myName: string, avatar: AvatarConfig) {
  if (mySeq !== seq || state.phase !== 'searching') return;
  let candidates: Array<{ id: string; joinedAt: number }> = [];
  try {
    const snap = await getDocs(query(collection(db, QUEUE), where('status', '==', 'waiting'), limit(25)));
    const now = Date.now();
    snap.forEach((d) => {
      const data = d.data();
      if (d.id === myId) return;
      if (now - Number(data.heartbeat || 0) > STALE_AFTER_MS) return;
      candidates.push({ id: d.id, joinedAt: Number(data.joinedAt || 0) });
    });
  } catch {
    return;
  }
  candidates = candidates.sort((a, b) => a.joinedAt - b.joinedAt);

  for (const c of candidates) {
    if (mySeq !== seq || state.phase !== 'searching') return;
    const matchId = await tryClaim(myId, myName, avatar, c.id);
    if (matchId) {
      void onMatched(matchId, mySeq);
      return;
    }
  }
}

/** Atomically pair me with `otherId`. Returns the match id, or null if someone beat us to it. */
async function tryClaim(
  myId: string,
  myName: string,
  avatar: AvatarConfig,
  otherId: string
): Promise<string | null> {
  const meRef = doc(db, QUEUE, myId);
  const otherRef = doc(db, QUEUE, otherId);
  const matchRef = doc(collection(db, MATCHES));
  const map = pickMap();
  try {
    return await runTransaction(db, async (tx) => {
      const [meSnap, otherSnap] = await Promise.all([tx.get(meRef), tx.get(otherRef)]);
      if (!meSnap.exists() || meSnap.data().status !== 'waiting') return null;
      if (!otherSnap.exists() || otherSnap.data().status !== 'waiting') return null;
      if (Date.now() - Number(otherSnap.data().heartbeat || 0) > STALE_AFTER_MS) return null;
      const o = otherSnap.data();
      tx.set(matchRef, {
        hostId: myId,
        hostName: myName,
        hostAvatarJson: JSON.stringify(avatar),
        guestId: otherId,
        guestName: String(o.name || 'Player'),
        guestAvatarJson: String(o.avatarJson || ''),
        mapId: map.id,
        partyCode: null,
        hostRematch: 0,
        guestRematch: 0,
        hostLeft: false,
        guestLeft: false,
        createdAt: Date.now(),
      });
      tx.update(meRef, { status: 'matched', matchId: matchRef.id });
      tx.update(otherRef, { status: 'matched', matchId: matchRef.id });
      return matchRef.id;
    });
  } catch {
    return null; // contention or network blip: just try the next candidate / next poll
  }
}

// ------------------------------------------------------------------ connected

async function onMatched(matchId: string, mySeq: number) {
  if (mySeq !== seq || state.phase !== 'searching') return;
  // Flip immediately so a second trigger (snapshot + claim result) cannot run this twice.
  setState({ phase: 'connected', matchId });
  clearTimers();
  unsubQueue?.();
  unsubQueue = null;

  const myId = getPartyPlayerId();
  let match: Record<string, any> | null = null;
  for (let i = 0; i < 5 && !match; i++) {
    try {
      const snap = await getDoc(doc(db, MATCHES, matchId));
      if (snap.exists()) match = snap.data();
    } catch {}
    if (!match) await new Promise((r) => setTimeout(r, 400));
  }
  if (mySeq !== seq) return;
  if (!match) {
    setState({ phase: 'error', error: 'The match fell through. Try again.' });
    return;
  }

  const role: 'host' | 'guest' = match.hostId === myId ? 'host' : 'guest';
  const opponent: MashupOpponent =
    role === 'host'
      ? { id: match.guestId, name: match.guestName, avatar: parseAvatar(match.guestAvatarJson, match.guestName) }
      : { id: match.hostId, name: match.hostName, avatar: parseAvatar(match.hostAvatarJson, match.hostName) };
  const map = DEFAULT_MAPS.find((m) => m.id === match!.mapId) || pickMap();
  connectedAt = Date.now();
  setState({ phase: 'connected', role, opponent, map, matchId });
  void removeMyQueueEntry();

  watchMatch(matchId, role, mySeq);
  watchParty(mySeq);

  if (role === 'host') {
    try {
      const party = await createWifiParty(myAvatar as AvatarConfig, map, 'race', false, 'online', 4);
      if (mySeq !== seq) return;
      setState({ partyCode: party.id });
      await updateDoc(doc(db, MATCHES, matchId), { partyCode: party.id });
    } catch {
      if (mySeq === seq) setState({ phase: 'error', error: "Couldn't open the race room. Try again." });
      return;
    }
    // If the guest never shows up, don't hang forever.
    window.setTimeout(() => {
      if (mySeq === seq && state.phase === 'connected') {
        setState({ phase: 'error', error: `${opponent.name} didn't connect in time. Try again.` });
      }
    }, GUEST_JOIN_TIMEOUT_MS);
  }
}

function watchMatch(matchId: string, role: 'host' | 'guest', mySeq: number) {
  unsubMatch?.();
  unsubMatch = onSnapshot(doc(db, MATCHES, matchId), (snap) => {
    if (mySeq !== seq || !snap.exists()) return;
    const m = snap.data();
    const theirLeft = role === 'host' ? Boolean(m.guestLeft) : Boolean(m.hostLeft);
    const round = state.round;
    const myVote = Number(role === 'host' ? m.hostRematch : m.guestRematch) || 0;
    const theirVote = Number(role === 'host' ? m.guestRematch : m.hostRematch) || 0;
    const rematch = { me: round > 0 && myVote === round, them: round > 0 && theirVote === round };
    if (
      theirLeft !== state.opponentLeft ||
      rematch.me !== state.rematch.me ||
      rematch.them !== state.rematch.them
    ) {
      setState({ opponentLeft: theirLeft, rematch });
    }

    // Guest: the host published the room code -> join it.
    if (role === 'guest' && m.partyCode && !guestJoinStarted && myAvatar) {
      guestJoinStarted = true;
      void joinHostRoom(String(m.partyCode), mySeq);
    }

    // Host: both players asked for a rematch -> start the next round.
    if (role === 'host' && state.partyCode && state.map && round > 0 && rematch.me && rematch.them) {
      if (hostStartedRound !== round) {
        hostStartedRound = round;
        void startPartyGame(state.partyCode, state.map);
      }
    }
  });
}

async function joinHostRoom(code: string, mySeq: number) {
  setState({ partyCode: code });
  for (let attempt = 0; attempt < 8; attempt++) {
    if (mySeq !== seq) return;
    try {
      await joinWifiParty(code, myAvatar as AvatarConfig, 'online');
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  if (mySeq === seq) setState({ phase: 'error', error: "Couldn't join the race room. Try again." });
}

function watchParty(mySeq: number) {
  unsubParty?.();
  unsubParty = subscribeActiveParty((party: PartyData | null) => {
    if (mySeq !== seq || !party) return;
    const count = Object.keys(party.players || {}).length;
    if (count >= 2) bothSeenInParty = true;
    if (bothSeenInParty && count < 2 && !state.opponentLeft) setState({ opponentLeft: true });

    if (party.status === 'playing') {
      const round = typeof party.roundId === 'number' && party.roundId > 0 ? party.roundId : 1;
      if (state.phase !== 'playing' || state.round !== round) {
        setState({ phase: 'playing', round, rematch: { me: false, them: false } });
      }
      return;
    }

    // Host starts the race once both players are in the room (after the "Connected!" splash).
    if (
      state.role === 'host' &&
      count >= 2 &&
      state.phase === 'connected' &&
      party.status === 'waiting' &&
      state.map
    ) {
      const wait = Math.max(0, CONNECTED_SPLASH_MS - (Date.now() - connectedAt));
      setState({ phase: 'launching' });
      window.setTimeout(() => {
        if (mySeq === seq) void startPartyGame(party.id, state.map as GameMap);
      }, wait);
    }
  });
}

// ------------------------------------------------------------------ after the race

export function requestRematch(): void {
  if (!state.matchId || !state.role || state.opponentLeft) return;
  const field = state.role === 'host' ? 'hostRematch' : 'guestRematch';
  setState({ rematch: { ...state.rematch, me: true } });
  updateDoc(doc(db, MATCHES, state.matchId), { [field]: state.round }).catch(() => {
    setState({ rematch: { ...state.rematch, me: false } });
  });
}

/** Leave the current session (and the race room). Safe to call any time. */
export async function leaveMashup(opts: { silent?: boolean } = {}): Promise<void> {
  const wasActive = state.phase !== 'idle';
  const matchId = state.matchId;
  const role = state.role;
  const code = state.partyCode;
  seq += 1;
  clearTimers();
  clearSubscriptions();
  if (matchId && role) {
    updateDoc(doc(db, MATCHES, matchId), { [role === 'host' ? 'hostLeft' : 'guestLeft']: true }).catch(() => {});
  }
  if (code) leaveParty(code);
  await removeMyQueueEntry();
  state = { ...IDLE };
  if (wasActive || !opts.silent) emit();
}

/** "Play someone new": leave this match and go straight back into the queue. */
export async function findNewOpponent(avatar: AvatarConfig): Promise<void> {
  await startMashupSearch(avatar);
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (state.phase === 'searching') void removeMyQueueEntry();
  });
}

/**
 * Called when the Mashups screen is closed or the Cancel button is pressed.
 * Only cancels while still searching; once matched the session continues into the race.
 * (`force` = the person pressed Cancel.)
 */
export function cancelOnLeaveIfSearching(force = false): void {
  if (state.phase === 'searching' || (force && state.phase !== 'idle' && state.phase !== 'playing')) {
    void leaveMashup();
  }
}
