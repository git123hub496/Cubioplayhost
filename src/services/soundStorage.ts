import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SoundEditorTrack } from '../types';
import { getCurrentUsername, getMyCreatorId } from './mapStorage';

const LOCAL_TRACKS_KEY = 'cag_sound_editor_tracks';

export function generateSoundTrackId(): string {
  return `snd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankSoundTrack(
  title = 'Untitled Beat',
  stepsCount: 16 | 32 = 16
): SoundEditorTrack {
  const now = new Date().toISOString();
  const emptySteps = () => Array.from({ length: stepsCount }, () => null);
  const emptyDrums = () => Array.from({ length: stepsCount }, () => false);
  return {
    id: generateSoundTrackId(),
    title,
    authorName: getCurrentUsername() || 'Creator',
    authorId: getMyCreatorId(),
    bpm: 120,
    stepsCount,
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadNotes: emptySteps(),
    bassNotes: emptySteps(),
    drums: {
      kick: emptyDrums(),
      snare: emptyDrums(),
      hihat: emptyDrums(),
      clap: emptyDrums(),
    },
    volume: 0.72,
    createdAt: now,
    updatedAt: now,
  };
}

export interface SoundEditorTemplate {
  id: string;
  label: string;
  build: () => SoundEditorTrack;
}

const hits = (steps: number, indices: number[]) => {
  const arr = Array.from({ length: steps }, () => false);
  indices.forEach((i) => {
    if (i >= 0 && i < steps) arr[i] = true;
  });
  return arr;
};

export const SOUND_EDITOR_TEMPLATES: SoundEditorTemplate[] = [
  {
    id: 'blank_16',
    label: 'Blank 16-Step',
    build: () => createBlankSoundTrack('New Track', 16),
  },
  {
    id: 'sunny_hop',
    label: 'Sunny Hop',
    build: () => {
      const base = createBlankSoundTrack('Sunny Hop', 16);
      return {
        ...base,
        bpm: 126,
        leadWave: 'triangle',
        bassWave: 'triangle',
        leadNotes: ['E5', null, 'G5', null, 'A5', null, 'C6', null, 'G5', null, 'E5', null, 'D5', 'E5', 'C5', null],
        bassNotes: ['C3', null, null, null, 'G3', null, null, null, 'A3', null, null, null, 'G3', null, 'C3', null],
        drums: {
          kick: hits(16, [0, 4, 8, 12]),
          snare: hits(16, [4, 12]),
          hihat: hits(16, [2, 6, 10, 14]),
          clap: hits(16, [12]),
        },
      };
    },
  },
  {
    id: 'cyber_arp',
    label: 'Cyber Pulse',
    build: () => {
      const base = createBlankSoundTrack('Cyber Pulse', 16);
      return {
        ...base,
        bpm: 136,
        leadWave: 'square',
        bassWave: 'sawtooth',
        leadNotes: ['A5', null, 'C6', null, 'E6', null, 'C6', null, 'G5', null, 'B5', null, 'D6', null, 'B5', null],
        bassNotes: ['A3', 'A3', null, 'A3', 'A3', null, 'A3', null, 'G3', 'G3', null, 'G3', 'G3', null, 'G3', null],
        drums: {
          kick: hits(16, [0, 4, 8, 12]),
          snare: hits(16, [4, 12]),
          hihat: hits(16, [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]),
          clap: hits(16, [4, 12]),
        },
      };
    },
  },
  {
    id: 'boss_groove',
    label: 'Boss Groove',
    build: () => {
      const base = createBlankSoundTrack('Boss Groove', 16);
      return {
        ...base,
        bpm: 150,
        leadWave: 'sawtooth',
        bassWave: 'square',
        leadNotes: ['E5', 'G5', 'A5', null, 'B5', null, 'A5', 'G5', 'E5', null, 'D5', 'E5', 'G5', null, 'B5', null],
        bassNotes: ['E3', 'E3', null, 'E3', 'G3', null, 'A3', null, 'E3', 'E3', null, 'E3', 'D3', null, 'B3', null],
        drums: {
          kick: hits(16, [0, 2, 8, 10, 14]),
          snare: hits(16, [4, 12]),
          hihat: hits(16, [2, 6, 10, 14]),
          clap: hits(16, [4, 12, 15]),
        },
      };
    },
  },
];

export function normalizeSoundTrack(raw: Partial<SoundEditorTrack>): SoundEditorTrack {
  const stepsCount: 16 | 32 = raw.stepsCount === 32 ? 32 : 16;
  const padNotes = (arr?: (string | null)[]) =>
    Array.from({ length: stepsCount }, (_, i) => (arr && arr[i] ? String(arr[i]) : null));
  const padDrums = (arr?: boolean[]) =>
    Array.from({ length: stepsCount }, (_, i) => Boolean(arr && arr[i]));

  return {
    id: raw.id || generateSoundTrackId(),
    title: (raw.title || 'Untitled Beat').slice(0, 60),
    authorName: (raw.authorName || getCurrentUsername() || 'Creator').slice(0, 32),
    authorId: raw.authorId || getMyCreatorId(),
    bpm: Math.max(60, Math.min(200, Number(raw.bpm) || 120)),
    stepsCount,
    leadWave: raw.leadWave || 'triangle',
    bassWave: raw.bassWave || 'triangle',
    leadTone: raw.leadTone || 'synth',
    bassTone: raw.bassTone || 'synth',
    leadNotes: padNotes(raw.leadNotes),
    bassNotes: padNotes(raw.bassNotes),
    ...(raw.arpNotes ? { arpNotes: padNotes(raw.arpNotes) } : {}),
    drums: {
      kick: padDrums(raw.drums?.kick),
      snare: padDrums(raw.drums?.snare),
      hihat: padDrums(raw.drums?.hihat),
      clap: padDrums(raw.drums?.clap),
    },
    ...(raw.voiceClipDataUrl
      ? {
          voiceClipDataUrl: String(raw.voiceClipDataUrl),
          voiceClipName: (raw.voiceClipName || 'Voice Clip').slice(0, 48),
          voiceVolume:
            typeof raw.voiceVolume === 'number'
              ? Math.max(0.1, Math.min(1.5, raw.voiceVolume))
              : 0.9,
          voiceSteps: padDrums(raw.voiceSteps),
        }
      : {}),
    volume: typeof raw.volume === 'number' ? Math.max(0.1, Math.min(1, raw.volume)) : 0.72,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function getLocalSoundTracks(): SoundEditorTrack[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((t) => normalizeSoundTrack(t));
  } catch {
    return [];
  }
}

export function saveLocalSoundTrack(track: SoundEditorTrack): SoundEditorTrack[] {
  const normalized = normalizeSoundTrack({
    ...track,
    updatedAt: new Date().toISOString(),
  });
  const list = getLocalSoundTracks();
  const idx = list.findIndex((t) => t.id === normalized.id);
  if (idx >= 0) {
    list[idx] = normalized;
  } else {
    list.unshift(normalized);
  }
  try {
    localStorage.setItem(LOCAL_TRACKS_KEY, JSON.stringify(list.slice(0, 80)));
  } catch {}
  return list;
}

export function deleteLocalSoundTrack(trackId: string): SoundEditorTrack[] {
  const next = getLocalSoundTracks().filter((t) => t.id !== trackId);
  try {
    localStorage.setItem(LOCAL_TRACKS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export async function saveSoundTrack(track: SoundEditorTrack): Promise<SoundEditorTrack> {
  const normalized = normalizeSoundTrack({
    ...track,
    authorId: track.authorId || getMyCreatorId(),
    authorName: track.authorName || getCurrentUsername() || 'Creator',
    updatedAt: new Date().toISOString(),
  });

  saveLocalSoundTrack(normalized);

  try {
    const trackJson = JSON.stringify(normalized);
    if (trackJson.length <= 440000) {
      await setDoc(
        doc(db, 'sound_tracks', normalized.id),
        {
          id: normalized.id,
          title: normalized.title,
          authorName: normalized.authorName,
          authorId: normalized.authorId,
          trackJson,
          createdAt: normalized.createdAt,
          updatedAt: normalized.updatedAt,
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `sound_tracks/${normalized.id}`);
  }

  return normalized;
}

export async function deleteSoundTrack(trackId: string): Promise<void> {
  deleteLocalSoundTrack(trackId);
  try {
    await deleteDoc(doc(db, 'sound_tracks', trackId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sound_tracks/${trackId}`);
  }
}

export async function fetchMySoundTracks(): Promise<SoundEditorTrack[]> {
  const local = getLocalSoundTracks();
  const byId = new Map<string, SoundEditorTrack>(local.map((t) => [t.id, t]));
  const myId = getMyCreatorId();
  const myName = (getCurrentUsername() || '').trim();

  try {
    const queries = [getDocs(query(collection(db, 'sound_tracks'), where('authorId', '==', myId)))];
    if (myName && myName.toLowerCase() !== 'player' && myName.toLowerCase() !== 'white square') {
      queries.push(getDocs(query(collection(db, 'sound_tracks'), where('authorName', '==', myName))));
    }
    const snaps = await Promise.all(queries);
    for (const snap of snaps) {
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.trackJson === 'string') {
          try {
            const parsed = normalizeSoundTrack(JSON.parse(data.trackJson));
            const prev = byId.get(parsed.id);
            if (!prev || parsed.updatedAt > prev.updatedAt) {
              byId.set(parsed.id, parsed);
            }
          } catch {}
        }
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'sound_tracks');
  }

  return Array.from(byId.values()).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
}

export async function fetchSoundTrackById(trackId: string): Promise<SoundEditorTrack | null> {
  const local = getLocalSoundTracks().find((t) => t.id === trackId);
  if (local) return local;
  try {
    const snap = await getDoc(doc(db, 'sound_tracks', trackId));
    if (snap.exists()) {
      const data = snap.data();
      if (typeof data.trackJson === 'string') {
        return normalizeSoundTrack(JSON.parse(data.trackJson));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `sound_tracks/${trackId}`);
  }
  return null;
}
