import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig } from '../types';
import { getMyProfile } from './profileService';

const COLLECTION_NAME = 'minigame_soccer_scores';
const DEVICE_PLAYER_ID_KEY = 'cubio_minigame_player_id_v1';

const FALLBACK_AVATAR: AvatarConfig = {
  name: 'Player',
  color: '#fb923c',
  eyeStyle: 'happy',
  hat: 'none',
  trail: 'none',
};

export interface SoccerLeaderboardEntry {
  playerId: string;
  playerName: string;
  avatar: AvatarConfig;
  bestScore: number;
  bestSaves: number;
  bestStreak: number;
  gamesPlayed: number;
  updatedAt: string;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : 'player_anon';
}

export function getSoccerPlayerIdentity(fallbackAvatar: AvatarConfig): {
  playerId: string;
  playerName: string;
} {
  try {
    const profile = getMyProfile();
    const rawName = (profile?.name || fallbackAvatar?.name || 'Player').trim();
    const playerName = rawName.slice(0, 32) || 'Player';
    if (profile?.id && profile.id.trim().length > 0) {
      return {
        playerId: sanitizeId(profile.id.trim()),
        playerName,
      };
    }
  } catch {}

  let deviceId = '';
  try {
    deviceId = localStorage.getItem(DEVICE_PLAYER_ID_KEY) || '';
    if (!deviceId) {
      deviceId = `mg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem(DEVICE_PLAYER_ID_KEY, deviceId);
    }
  } catch {
    deviceId = `mg_${Date.now().toString(36)}`;
  }

  return {
    playerId: sanitizeId(deviceId),
    playerName: (fallbackAvatar?.name || 'Player').trim().slice(0, 32) || 'Player',
  };
}

function serializeAvatarCompact(avatar: AvatarConfig, playerName: string): string {
  const compact: AvatarConfig = {
    name: playerName,
    color: avatar.color || '#fb923c',
    eyeStyle: avatar.eyeStyle || 'happy',
    hat: avatar.hat || 'none',
    trail: 'none',
    ...(avatar.customSkinImg ? { customSkinImg: avatar.customSkinImg } : {}),
  };
  let json = JSON.stringify(compact);
  if (json.length > 28000) {
    // Drop large custom skin image if needed to respect Firestore size guard
    const stripped: AvatarConfig = {
      name: playerName,
      color: avatar.color || '#fb923c',
      eyeStyle: avatar.eyeStyle || 'happy',
      hat: avatar.hat || 'none',
      trail: 'none',
    };
    json = JSON.stringify(stripped);
  }
  return json;
}

function parseAvatar(raw: unknown, fallbackName: string): AvatarConfig {
  if (typeof raw === 'string' && raw.length > 0) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...FALLBACK_AVATAR,
          ...parsed,
          name: String(parsed.name || fallbackName || 'Player').slice(0, 32),
        };
      }
    } catch {}
  }
  return {
    ...FALLBACK_AVATAR,
    name: fallbackName || 'Player',
  };
}

export async function fetchSoccerGlobalLeaderboard(
  maxEntries = 25
): Promise<SoccerLeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('bestScore', 'desc'),
      limit(Math.max(1, Math.min(50, maxEntries)))
    );
    const snap = await getDocs(q);
    const entries: SoccerLeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const playerName = String(data.playerName || 'Player').slice(0, 32);
      entries.push({
        playerId: String(data.playerId || docSnap.id),
        playerName,
        avatar: parseAvatar(data.avatarJson, playerName),
        bestScore: Math.max(0, Math.round(Number(data.bestScore) || 0)),
        bestSaves: Math.max(0, Math.round(Number(data.bestSaves) || 0)),
        bestStreak: Math.max(0, Math.round(Number(data.bestStreak) || 0)),
        gamesPlayed: Math.max(0, Math.round(Number(data.gamesPlayed) || 0)),
        updatedAt: String(data.updatedAt || ''),
      });
    });
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    return [];
  }
}

export async function submitSoccerScoreToLeaderboard(params: {
  score: number;
  saves: number;
  bestStreak: number;
  gamesPlayed: number;
  avatar: AvatarConfig;
}): Promise<{ saved: boolean; newCloudBest: boolean }> {
  const safeScore = Math.max(0, Math.min(1_000_000, Math.round(params.score)));
  const safeSaves = Math.max(0, Math.min(10_000, Math.round(params.saves)));
  const safeStreak = Math.max(0, Math.min(10_000, Math.round(params.bestStreak)));
  const safeGamesPlayed = Math.max(1, Math.min(1_000_000, Math.round(params.gamesPlayed)));

  if (safeScore <= 0 && safeSaves <= 0) {
    return { saved: false, newCloudBest: false };
  }

  const { playerId, playerName } = getSoccerPlayerIdentity(params.avatar);
  const docPath = `${COLLECTION_NAME}/${playerId}`;

  try {
    const docRef = doc(db, COLLECTION_NAME, playerId);
    let existingBestScore = -1;
    let existingBestSaves = 0;
    let existingBestStreak = 0;
    let existingGames = 0;

    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const prev = existingSnap.data();
        existingBestScore = Number(prev.bestScore) || 0;
        existingBestSaves = Number(prev.bestSaves) || 0;
        existingBestStreak = Number(prev.bestStreak) || 0;
        existingGames = Number(prev.gamesPlayed) || 0;
      }
    } catch (readErr) {
      handleFirestoreError(readErr, OperationType.GET, docPath);
    }

    const nextBestScore = Math.max(existingBestScore, safeScore);
    const nextBestSaves = Math.max(existingBestSaves, safeSaves);
    const nextBestStreak = Math.max(existingBestStreak, safeStreak);
    const nextGamesPlayed = Math.max(existingGames + 1, safeGamesPlayed);
    const isNewCloudBest = safeScore > existingBestScore;

    // Only write when player improves score/saves/streak or posts their first entry
    if (
      existingBestScore >= 0 &&
      nextBestScore === existingBestScore &&
      nextBestSaves === existingBestSaves &&
      nextBestStreak === existingBestStreak
    ) {
      return { saved: false, newCloudBest: false };
    }

    await setDoc(docRef, {
      playerId,
      playerName,
      avatarJson: serializeAvatarCompact(params.avatar, playerName),
      bestScore: nextBestScore,
      bestSaves: nextBestSaves,
      bestStreak: nextBestStreak,
      gamesPlayed: nextGamesPlayed,
      updatedAt: new Date().toISOString(),
    });

    return { saved: true, newCloudBest: isNewCloudBest };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
    return { saved: false, newCloudBest: false };
  }
}
