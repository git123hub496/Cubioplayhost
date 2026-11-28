import {
  DrumInstrument,
  MapMusicConfig,
  SoundEditorTrack,
  SynthTonePreset,
  SynthWaveType,
} from '../types';
import { sounds } from './sound';

export const SYNTH_TONE_OPTIONS: { id: SynthTonePreset; label: string; desc: string }[] = [
  { id: 'synth', label: 'Synth', desc: 'Classic wave oscillator' },
  { id: 'natural', label: 'Natural', desc: 'Warm acoustic marimba and flute' },
  { id: 'water', label: 'Water', desc: 'Liquid droplets and resonant flow' },
  { id: 'space', label: 'Space', desc: 'Shimmering cosmic pad' },
  { id: 'chimes', label: 'Chimes', desc: 'Glassy crystal bells' },
  { id: 'retro', label: 'Retro', desc: 'Crisp 8-bit chip pulse' },
];

export const LEAD_NOTE_ROWS = ['E6', 'D6', 'C6', 'B5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5'] as const;
export const BASS_NOTE_ROWS = ['C4', 'B3', 'A3', 'G3', 'F3', 'E3', 'D3', 'C3'] as const;
export const DRUM_ROWS: { id: DrumInstrument; label: string }[] = [
  { id: 'kick', label: 'Kick' },
  { id: 'snare', label: 'Snare' },
  { id: 'hihat', label: 'Hi-Hat' },
  { id: 'clap', label: 'Clap' },
];

export const NOTE_FREQS: Record<string, number> = {
  C3: 130.81,
  'C#3': 138.59,
  D3: 146.83,
  'D#3': 155.56,
  E3: 164.81,
  F3: 174.61,
  'F#3': 185.0,
  G3: 196.0,
  'G#3': 207.65,
  A3: 220.0,
  'A#3': 233.08,
  B3: 246.94,
  C4: 261.63,
  'C#4': 277.18,
  D4: 293.66,
  'D#4': 311.13,
  E4: 329.63,
  F4: 349.23,
  'F#4': 369.99,
  G4: 392.0,
  'G#4': 415.3,
  A4: 440.0,
  'A#4': 466.16,
  B4: 493.88,
  C5: 523.25,
  'C#5': 554.37,
  D5: 587.33,
  'D#5': 622.25,
  E5: 659.25,
  F5: 698.46,
  'F#5': 739.99,
  G5: 783.99,
  'G#5': 830.61,
  A5: 880.0,
  'A#5': 932.33,
  B5: 987.77,
  C6: 1046.5,
  'C#6': 1108.73,
  D6: 1174.66,
  'D#6': 1244.51,
  E6: 1318.51,
  F6: 1396.91,
  'F#6': 1479.98,
  G6: 1567.98,
  A6: 1760.0,
};

export type BuiltinMusicCategory = 'calm' | 'spooky' | 'adventure' | 'action';

export interface BuiltinMusicTrackInfo {
  id: string;
  title: string;
  mood: string;
  category?: BuiltinMusicCategory;
  track: SoundEditorTrack;
}

const makePattern = (steps: number, hits: number[]): boolean[] => {
  const arr = Array.from({ length: steps }, () => false);
  for (const h of hits) {
    if (h >= 0 && h < steps) arr[h] = true;
  }
  return arr;
};

const NOW_ISO = '2026-01-01T00:00:00.000Z';

export const BUILTIN_MUSIC_TRACKS: BuiltinMusicTrackInfo[] = [
  {
    id: 'sunny_meadow',
    title: 'Sunny Meadow',
    mood: 'Upbeat Grassland',
    track: {
      id: 'builtin_sunny_meadow',
      title: 'Sunny Meadow',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 124,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'triangle',
      leadNotes: [
        'E5', null, 'G5', null, 'A5', null, 'G5', null,
        'C6', null, 'B5', 'A5', 'G5', null, 'E5', null,
        'F5', null, 'A5', null, 'G5', null, 'E5', null,
        'D5', null, 'E5', 'G5', 'C5', null, null, null,
      ],
      bassNotes: [
        'C3', null, null, null, 'G3', null, null, null,
        'A3', null, null, null, 'E3', null, null, null,
        'F3', null, null, null, 'C3', null, null, null,
        'G3', null, null, null, 'C3', null, 'G3', null,
      ],
      drums: {
        kick: makePattern(32, [0, 4, 8, 12, 16, 20, 24, 28]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'sky_cloud',
    title: 'Sky Cloud Drift',
    mood: 'Breezy Platformer',
    track: {
      id: 'builtin_sky_cloud',
      title: 'Sky Cloud Drift',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 112,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'sine',
      leadNotes: [
        'G5', null, 'E5', 'G5', 'C6', null, 'E6', null,
        'D6', null, 'B5', null, 'A5', null, 'G5', null,
        'F5', null, 'A5', null, 'C6', null, 'B5', null,
        'A5', null, 'G5', null, 'E5', null, null, null,
      ],
      bassNotes: [
        'C3', null, 'G3', null, 'C4', null, 'G3', null,
        'G3', null, 'D3', null, 'G3', null, 'D3', null,
        'F3', null, 'C4', null, 'F3', null, 'C4', null,
        'G3', null, 'D3', null, 'C3', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]),
        clap: makePattern(32, [14, 30]),
      },
      volume: 0.75,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'volcano_dash',
    title: 'Volcano Dash',
    mood: 'High-Energy Lava',
    track: {
      id: 'builtin_volcano_dash',
      title: 'Volcano Dash',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 146,
      stepsCount: 32,
      leadWave: 'sawtooth',
      bassWave: 'square',
      leadNotes: [
        'E5', 'E5', null, 'G5', 'A5', null, 'B5', null,
        'E6', null, 'D6', 'B5', 'A5', null, 'G5', null,
        'F5', 'F5', null, 'A5', 'G5', null, 'E5', null,
        'D5', 'E5', 'G5', null, 'E5', null, null, null,
      ],
      bassNotes: [
        'E3', null, 'E3', null, 'E3', 'E3', null, 'E3',
        'A3', null, 'A3', null, 'G3', null, 'G3', null,
        'F3', null, 'F3', null, 'C3', null, 'C3', null,
        'D3', null, 'D3', null, 'E3', null, 'B3', null,
      ],
      drums: {
        kick: makePattern(32, [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [4, 12, 20, 28, 31]),
      },
      volume: 0.65,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'cyber_neon',
    title: 'Cyber Neon',
    mood: 'Synthwave Night',
    track: {
      id: 'builtin_cyber_neon',
      title: 'Cyber Neon',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 134,
      stepsCount: 32,
      leadWave: 'square',
      bassWave: 'sawtooth',
      leadNotes: [
        'A5', null, 'C6', null, 'E6', null, 'C6', null,
        'G5', null, 'B5', null, 'D6', null, 'B5', null,
        'F5', null, 'A5', null, 'C6', null, 'A5', null,
        'E5', 'G5', 'B5', null, 'E6', null, 'D6', null,
      ],
      bassNotes: [
        'A3', 'A3', null, 'A3', 'A3', null, 'A3', null,
        'G3', 'G3', null, 'G3', 'G3', null, 'G3', null,
        'F3', 'F3', null, 'F3', 'F3', null, 'F3', null,
        'E3', 'E3', null, 'E3', 'E3', null, 'G3', null,
      ],
      drums: {
        kick: makePattern(32, [0, 4, 8, 12, 16, 20, 24, 28]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 25, 26, 27, 29, 30, 31]),
        clap: makePattern(32, [4, 12, 20, 28]),
      },
      volume: 0.66,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'crystal_cavern',
    title: 'Crystal Cavern',
    mood: 'Deep Underground',
    track: {
      id: 'builtin_crystal_cavern',
      title: 'Crystal Cavern',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 96,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'E5', null, null, 'B5', null, null, 'G5', null,
        'A5', null, null, 'E6', null, null, 'D6', null,
        'C6', null, null, 'G5', null, null, 'F5', null,
        'E5', null, 'D5', null, 'E5', null, null, null,
      ],
      bassNotes: [
        'E3', null, null, null, null, null, 'B3', null,
        'A3', null, null, null, null, null, 'E3', null,
        'C3', null, null, null, 'G3', null, null, null,
        'E3', null, null, null, 'B3', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 10, 16, 26]),
        snare: makePattern(32, [8, 24]),
        hihat: makePattern(32, [4, 12, 20, 28]),
        clap: makePattern(32, [14, 30]),
      },
      volume: 0.78,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'spooky_midnight',
    title: 'Spooky Midnight',
    mood: 'Playful Haunted',
    track: {
      id: 'builtin_spooky_midnight',
      title: 'Spooky Midnight',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 118,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'square',
      leadNotes: [
        'A5', null, 'E5', null, 'F5', null, 'E5', null,
        'D5', 'E5', 'F5', null, 'A5', null, 'G#5', null,
        'A5', null, 'C6', null, 'B5', null, 'A5', null,
        'G#5', null, 'E5', null, 'A5', null, null, null,
      ],
      bassNotes: [
        'A3', null, 'E3', null, 'A3', null, 'E3', null,
        'D3', null, 'A3', null, 'E3', null, 'B3', null,
        'A3', null, 'E3', null, 'F3', null, 'C3', null,
        'E3', null, 'B3', null, 'A3', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 6, 8, 16, 22, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 10, 14, 18, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.7,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'winter_bells',
    title: 'Winter Bells',
    mood: 'Crisp Holiday Chimes',
    track: {
      id: 'builtin_winter_bells',
      title: 'Winter Bells',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 120,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'E6', null, 'E6', null, 'E6', null, null, null,
        'E6', null, 'E6', null, 'E6', null, null, null,
        'E6', null, 'G6', null, 'C6', null, 'D6', null,
        'E6', null, null, null, 'D6', null, 'C6', null,
      ],
      bassNotes: [
        'C3', null, 'G3', null, 'C4', null, 'G3', null,
        'C3', null, 'G3', null, 'C4', null, 'G3', null,
        'F3', null, 'G3', null, 'C3', null, 'G3', null,
        'C3', null, 'G3', null, 'C3', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.75,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'boss_showdown',
    title: 'Boss Showdown',
    mood: 'Fast Arcade Battle',
    track: {
      id: 'builtin_boss_showdown',
      title: 'Boss Showdown',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 156,
      stepsCount: 32,
      leadWave: 'square',
      bassWave: 'sawtooth',
      leadNotes: [
        'E5', 'G5', 'A5', 'E5', 'B5', null, 'A5', 'G5',
        'E5', 'D5', 'E5', 'G5', 'A5', null, 'C6', null,
        'D6', 'C6', 'B5', 'A5', 'G5', 'A5', 'B5', 'D6',
        'E6', null, 'D6', 'B5', 'E5', null, null, null,
      ],
      bassNotes: [
        'E3', 'E3', null, 'E3', 'E3', null, 'G3', null,
        'A3', 'A3', null, 'A3', 'G3', null, 'F#3', null,
        'D3', 'D3', null, 'D3', 'G3', null, 'B3', null,
        'E3', null, 'B3', null, 'E3', null, 'G3', null,
      ],
      drums: {
        kick: makePattern(32, [0, 2, 8, 10, 16, 18, 24, 26, 28]),
        snare: makePattern(32, [4, 12, 20, 28, 30]),
        hihat: makePattern(32, [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31]),
        clap: makePattern(32, [4, 12, 20, 28]),
      },
      volume: 0.62,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'quiet_campfire',
    title: 'Quiet Campfire',
    mood: 'Warm Acoustic Dusk',
    category: 'calm',
    track: {
      id: 'builtin_quiet_campfire',
      title: 'Quiet Campfire',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 94,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'G4', null, 'B4', null, 'D5', null, 'B4', null,
        'E5', null, 'D5', null, 'B4', null, 'G4', null,
        'A4', null, 'C5', null, 'E5', null, 'D5', null,
        'B4', null, 'A4', null, 'G4', null, null, null,
      ],
      bassNotes: [
        'G3', null, null, null, 'D3', null, null, null,
        'E3', null, null, null, 'B3', null, null, null,
        'C3', null, null, null, 'D3', null, null, null,
        'G3', null, null, null, 'D3', null, null, null,
      ],
      arpNotes: [
        null, 'D5', null, 'G5', null, 'D5', null, 'G5',
        null, 'B4', null, 'E5', null, 'B4', null, 'E5',
        null, 'C5', null, 'E5', null, 'D5', null, 'F#5',
        null, 'D5', null, 'B4', null, null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 12, 16, 28]),
        snare: makePattern(32, []),
        hihat: makePattern(32, [4, 8, 20, 24]),
        clap: makePattern(32, []),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'emerald_forest',
    title: 'Emerald Forest',
    mood: 'Woodland Breeze',
    category: 'calm',
    track: {
      id: 'builtin_emerald_forest',
      title: 'Emerald Forest',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 108,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'sine',
      leadNotes: [
        'D5', null, 'F#5', null, 'A5', null, 'F#5', null,
        'G5', null, 'B5', null, 'A5', null, null, null,
        'E5', null, 'G5', null, 'F#5', null, 'D5', null,
        'E5', null, 'C#5', null, 'D5', null, null, null,
      ],
      bassNotes: [
        'D3', null, null, null, 'A3', null, null, null,
        'G3', null, null, null, 'D3', null, null, null,
        'E3', null, null, null, 'B3', null, null, null,
        'A3', null, null, null, 'D3', null, null, null,
      ],
      arpNotes: [
        'A4', null, 'D5', null, 'F#5', null, 'D5', null,
        'B4', null, 'D5', null, 'G5', null, 'D5', null,
        'G4', null, 'B4', null, 'F#4', null, 'A4', null,
        'E4', null, 'A4', null, 'D4', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [12, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, []),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'ocean_horizon',
    title: 'Ocean Horizon',
    mood: 'Tidal Sunset Drift',
    category: 'calm',
    track: {
      id: 'builtin_ocean_horizon',
      title: 'Ocean Horizon',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 98,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'C5', null, null, 'E5', 'G5', null, 'B5', null,
        'A5', null, null, 'G5', 'E5', null, null, null,
        'F5', null, null, 'E5', 'D5', null, 'F5', null,
        'E5', null, 'D5', null, 'C5', null, null, null,
      ],
      bassNotes: [
        'C3', null, 'G3', null, 'C4', null, 'G3', null,
        'A3', null, 'E3', null, 'A3', null, 'E3', null,
        'F3', null, 'C4', null, 'G3', null, 'D3', null,
        'C3', null, 'G3', null, 'C3', null, null, null,
      ],
      arpNotes: [
        null, 'E5', 'G5', null, null, 'C6', 'G5', null,
        null, 'C5', 'E5', null, null, 'B5', 'E5', null,
        null, 'A4', 'C5', null, null, 'B4', 'D5', null,
        null, 'G4', 'C5', null, null, null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 10, 16, 26]),
        snare: makePattern(32, [8, 24]),
        hihat: makePattern(32, [4, 12, 20, 28]),
        clap: makePattern(32, []),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'starlight_lullaby',
    title: 'Starlight Lullaby',
    mood: 'Peaceful Starry Sky',
    category: 'calm',
    track: {
      id: 'builtin_starlight_lullaby',
      title: 'Starlight Lullaby',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 86,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'sine',
      leadNotes: [
        'E5', null, 'G5', null, 'C6', null, null, null,
        'B5', null, 'G5', null, 'E5', null, null, null,
        'F5', null, 'A5', null, 'G5', null, 'E5', null,
        'D5', null, 'E5', null, 'C5', null, null, null,
      ],
      bassNotes: [
        'C3', null, null, null, 'G3', null, null, null,
        'E3', null, null, null, 'C3', null, null, null,
        'F3', null, null, null, 'C3', null, null, null,
        'G3', null, null, null, 'C3', null, null, null,
      ],
      arpNotes: [
        null, null, 'C6', null, null, null, 'E6', null,
        null, null, 'B5', null, null, null, 'G5', null,
        null, null, 'A5', null, null, null, 'G5', null,
        null, null, 'D5', null, null, null, 'C5', null,
      ],
      drums: {
        kick: makePattern(32, [0, 16]),
        snare: makePattern(32, []),
        hihat: makePattern(32, [4, 12, 20, 28]),
        clap: makePattern(32, []),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'mossy_brook',
    title: 'Mossy Brook',
    mood: 'Gentle Stream',
    category: 'calm',
    track: {
      id: 'builtin_mossy_brook',
      title: 'Mossy Brook',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 102,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'sine',
      leadNotes: [
        'A5', null, 'E5', null, 'G5', null, 'E5', null,
        'F5', null, 'C5', null, 'D5', null, null, null,
        'G5', null, 'D5', null, 'E5', null, 'C5', null,
        'D5', null, 'B4', null, 'C5', null, null, null,
      ],
      bassNotes: [
        'A3', null, null, null, 'E3', null, null, null,
        'F3', null, null, null, 'D3', null, null, null,
        'G3', null, null, null, 'C3', null, null, null,
        'G3', null, null, null, 'C3', null, null, null,
      ],
      arpNotes: [
        'C5', 'E5', 'A5', null, 'B4', 'E5', 'G5', null,
        'A4', 'C5', 'F5', null, 'A4', 'D5', 'F5', null,
        'B4', 'D5', 'G5', null, 'G4', 'C5', 'E5', null,
        'G4', 'B4', 'D5', null, 'C5', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [12, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, []),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'amber_savanna',
    title: 'Amber Savanna',
    mood: 'Golden Plains',
    category: 'calm',
    track: {
      id: 'builtin_amber_savanna',
      title: 'Amber Savanna',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 112,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'triangle',
      leadNotes: [
        'G5', null, 'A5', 'C6', 'D6', null, 'C6', null,
        'A5', null, 'G5', null, 'E5', null, 'D5', null,
        'C5', null, 'D5', 'E5', 'G5', null, 'A5', null,
        'G5', null, 'E5', null, 'D5', null, null, null,
      ],
      bassNotes: [
        'C3', null, null, 'G3', 'C3', null, 'G3', null,
        'A3', null, null, 'E3', 'A3', null, 'E3', null,
        'F3', null, null, 'C3', 'G3', null, 'D3', null,
        'C3', null, 'G3', null, 'G3', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 6, 8, 16, 22, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 4, 10, 14, 18, 20, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'cloudtop_haven',
    title: 'Cloudtop Haven',
    mood: 'Floating Sanctuary',
    category: 'calm',
    track: {
      id: 'builtin_cloudtop_haven',
      title: 'Cloudtop Haven',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 100,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'F5', null, 'A5', null, 'C6', null, 'E6', null,
        'D6', null, 'C6', null, 'A5', null, null, null,
        'G5', null, 'B5', null, 'D6', null, 'C6', null,
        'B5', null, 'G5', null, 'A5', null, null, null,
      ],
      bassNotes: [
        'F3', null, null, null, 'C4', null, null, null,
        'D3', null, null, null, 'A3', null, null, null,
        'G3', null, null, null, 'D3', null, null, null,
        'C3', null, null, null, 'F3', null, null, null,
      ],
      arpNotes: [
        null, 'A5', null, 'C6', null, 'E6', null, 'C6',
        null, 'A5', null, 'F5', null, 'A5', null, 'C6',
        null, 'B5', null, 'D6', null, 'G5', null, 'B5',
        null, 'G5', null, 'E5', null, 'F5', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [12, 28]),
        hihat: makePattern(32, [4, 6, 12, 14, 20, 22, 28, 30]),
        clap: makePattern(32, []),
      },
      volume: 0.75,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'sunrise_trail',
    title: 'Sunrise Trail',
    mood: 'Morning Journey',
    category: 'calm',
    track: {
      id: 'builtin_sunrise_trail',
      title: 'Sunrise Trail',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 114,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'triangle',
      leadNotes: [
        'C5', null, 'D5', null, 'E5', null, 'G5', null,
        'A5', null, 'G5', null, 'E5', null, 'D5', null,
        'E5', null, 'G5', null, 'C6', null, 'B5', null,
        'A5', null, 'G5', null, 'E5', null, null, null,
      ],
      bassNotes: [
        'C3', null, null, null, 'G3', null, null, null,
        'F3', null, null, null, 'C3', null, null, null,
        'A3', null, null, null, 'E3', null, null, null,
        'G3', null, null, null, 'C3', null, null, null,
      ],
      arpNotes: [
        null, 'G4', 'C5', null, null, 'G4', 'D5', null,
        null, 'A4', 'C5', null, null, 'G4', 'C5', null,
        null, 'C5', 'E5', null, null, 'B4', 'E5', null,
        null, 'B4', 'D5', null, null, 'G4', 'C5', null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [28]),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'haunted_woods',
    title: 'Haunted Woods',
    mood: 'Eerie Night Shadows',
    category: 'spooky',
    track: {
      id: 'builtin_haunted_woods',
      title: 'Haunted Woods',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 100,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'E5', null, null, 'G5', 'F#5', null, 'E5', null,
        'D#5', null, null, 'E5', 'B4', null, null, null,
        'E5', null, 'A5', null, 'G5', null, 'F#5', null,
        'D#5', null, 'F#5', null, 'E5', null, null, null,
      ],
      bassNotes: [
        'E3', null, null, null, 'B3', null, null, null,
        'C3', null, null, null, 'B3', null, null, null,
        'A3', null, null, null, 'G3', null, null, null,
        'B3', null, null, null, 'E3', null, null, null,
      ],
      arpNotes: [
        null, null, 'B5', null, null, null, 'G5', null,
        null, null, 'F#5', null, null, null, 'D#5', null,
        null, null, 'C6', null, null, null, 'B5', null,
        null, null, 'F#5', null, null, null, 'E5', null,
      ],
      drums: {
        kick: makePattern(32, [0, 3, 16, 19]),
        snare: makePattern(32, [12, 28]),
        hihat: makePattern(32, [6, 14, 22, 30]),
        clap: makePattern(32, [24]),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'phantom_lantern',
    title: 'Phantom Lantern',
    mood: 'Spooky Mist & Echoes',
    category: 'spooky',
    track: {
      id: 'builtin_phantom_lantern',
      title: 'Phantom Lantern',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 94,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'sine',
      leadNotes: [
        'D5', null, 'F5', null, 'E5', null, 'C#5', null,
        'D5', null, null, 'A5', 'G5', null, 'F5', null,
        'E5', null, 'G5', null, 'F5', null, 'D5', null,
        'C#5', null, 'E5', null, 'D5', null, null, null,
      ],
      bassNotes: [
        'D3', null, null, null, 'A3', null, null, null,
        'B3', null, null, null, 'A3', null, null, null,
        'G3', null, null, null, 'F3', null, null, null,
        'A3', null, null, null, 'D3', null, null, null,
      ],
      arpNotes: [
        null, 'A5', null, null, 'G5', null, 'E5', null,
        null, 'F5', null, null, 'A5', null, 'D6', null,
        null, 'G5', null, null, 'F5', null, 'D5', null,
        null, 'E5', null, 'C#5', null, 'D5', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [10, 26]),
        hihat: makePattern(32, [4, 12, 20, 28]),
        clap: makePattern(32, [14, 30]),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'midnight_crypt',
    title: 'Midnight Crypt',
    mood: 'Dark Dungeon Chills',
    category: 'spooky',
    track: {
      id: 'builtin_midnight_crypt',
      title: 'Midnight Crypt',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 108,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'square',
      leadNotes: [
        'C5', null, 'D#5', null, 'G5', null, 'F#5', null,
        'G5', null, 'G#5', null, 'G5', null, 'D#5', null,
        'F5', null, 'D#5', null, 'D5', null, 'C5', null,
        'B4', null, 'D5', null, 'C5', null, null, null,
      ],
      bassNotes: [
        'C3', null, 'G3', null, 'C3', null, 'G3', null,
        'G#3', null, 'D#3', null, 'G3', null, 'D3', null,
        'F3', null, 'C3', null, 'G3', null, 'D3', null,
        'G3', null, 'B3', null, 'C3', null, null, null,
      ],
      arpNotes: [
        null, 'G5', null, 'D#5', null, 'C6', null, 'G5',
        null, 'G#5', null, 'D#5', null, 'G5', null, 'B5',
        null, 'F5', null, 'C5', null, 'D5', null, 'B4',
        null, 'G5', null, 'D5', null, 'C5', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 6, 16, 22]),
        snare: makePattern(32, [8, 24]),
        hihat: makePattern(32, [2, 10, 14, 18, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.7,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'desert_mirage',
    title: 'Desert Mirage',
    mood: 'Sunlit Canyon Ruins',
    category: 'adventure',
    track: {
      id: 'builtin_desert_mirage',
      title: 'Desert Mirage',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 118,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'triangle',
      leadNotes: [
        'E5', null, 'F5', 'G#5', 'A5', null, 'G#5', null,
        'F5', null, 'E5', 'D5', 'E5', null, null, null,
        'B5', null, 'A5', 'G#5', 'F5', null, 'E5', null,
        'D5', null, 'F5', 'E5', 'E5', null, null, null,
      ],
      bassNotes: [
        'E3', null, 'B3', null, 'E3', null, 'B3', null,
        'F3', null, 'C4', null, 'E3', null, 'B3', null,
        'D3', null, 'A3', null, 'F3', null, 'C4', null,
        'D3', null, 'F3', null, 'E3', null, 'B3', null,
      ],
      drums: {
        kick: makePattern(32, [0, 6, 8, 16, 22, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'frost_glacier',
    title: 'Frost Glacier',
    mood: 'Crystalline Ice Peaks',
    category: 'calm',
    track: {
      id: 'builtin_frost_glacier',
      title: 'Frost Glacier',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 114,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'triangle',
      leadNotes: [
        'B5', null, 'D6', null, 'F#6', null, 'E6', null,
        'D6', null, 'B5', null, 'A5', null, null, null,
        'G5', null, 'B5', null, 'D6', null, 'C#6', null,
        'B5', null, 'A5', null, 'B5', null, null, null,
      ],
      bassNotes: [
        'B3', null, null, null, 'F#3', null, null, null,
        'D3', null, null, null, 'A3', null, null, null,
        'G3', null, null, null, 'D3', null, null, null,
        'F#3', null, null, null, 'B3', null, null, null,
      ],
      arpNotes: [
        'F#5', null, 'B5', null, 'D6', null, 'B5', null,
        'A5', null, 'D6', null, 'F#5', null, 'A5', null,
        'G5', null, 'B5', null, 'E5', null, 'A5', null,
        'F#5', null, 'C#6', null, 'B5', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]),
        clap: makePattern(32, []),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'jungle_temple',
    title: 'Jungle Temple',
    mood: 'Ancient Ruins Groove',
    category: 'adventure',
    track: {
      id: 'builtin_jungle_temple',
      title: 'Jungle Temple',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 122,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'triangle',
      leadNotes: [
        'D5', null, 'F5', null, 'G5', 'A5', 'C6', null,
        'A5', null, 'G5', null, 'F5', null, 'D5', null,
        'C5', null, 'D5', null, 'F5', null, 'G5', null,
        'A5', null, 'G5', 'F5', 'D5', null, null, null,
      ],
      bassNotes: [
        'D3', null, 'D3', null, 'A3', null, 'D3', null,
        'C3', null, 'C3', null, 'G3', null, 'C3', null,
        'A3', null, 'A3', null, 'F3', null, 'C3', null,
        'G3', null, 'A3', null, 'D3', null, null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 3, 8, 14, 16, 19, 24, 30]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [6, 12, 22, 28]),
      },
      volume: 0.72,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'retro_arcade',
    title: 'Retro Arcade',
    mood: 'Classic 8-Bit Quest',
    category: 'action',
    track: {
      id: 'builtin_retro_arcade',
      title: 'Retro Arcade',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 138,
      stepsCount: 32,
      leadWave: 'square',
      bassWave: 'triangle',
      leadNotes: [
        'C5', 'E5', 'G5', null, 'C6', null, 'G5', 'E5',
        'F5', null, 'A5', null, 'G5', null, null, null,
        'D5', 'F5', 'A5', null, 'B5', null, 'G5', 'D5',
        'E5', 'G5', 'C6', null, 'C6', null, null, null,
      ],
      bassNotes: [
        'C3', null, 'G3', null, 'C3', null, 'G3', null,
        'F3', null, 'C4', null, 'G3', null, 'D3', null,
        'D3', null, 'A3', null, 'G3', null, 'D3', null,
        'C3', null, 'G3', null, 'C3', null, 'G3', null,
      ],
      arpNotes: [
        null, 'C6', null, 'G5', null, 'E5', null, 'C5',
        null, 'A5', null, 'F5', null, 'G5', null, 'D5',
        null, 'A5', null, 'F5', null, 'B5', null, 'G5',
        null, 'E5', null, 'G5', null, 'C6', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 4, 8, 12, 16, 20, 24, 28]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [12, 28]),
      },
      volume: 0.65,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'space_station',
    title: 'Space Station',
    mood: 'Zero-Gravity Orbit',
    category: 'adventure',
    track: {
      id: 'builtin_space_station',
      title: 'Space Station',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 124,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'sawtooth',
      leadNotes: [
        'E5', null, 'B5', null, 'G5', null, 'D6', null,
        'C6', null, 'B5', null, 'A5', null, 'G5', null,
        'F#5', null, 'A5', null, 'D6', null, 'B5', null,
        'A5', null, 'G5', null, 'E5', null, null, null,
      ],
      bassNotes: [
        'E3', null, 'E3', null, 'G3', null, 'E3', null,
        'C3', null, 'C3', null, 'G3', null, 'C3', null,
        'D3', null, 'D3', null, 'A3', null, 'D3', null,
        'B3', null, 'A3', null, 'E3', null, null, null,
      ],
      arpNotes: [
        'B5', 'E6', 'G5', 'B5', 'D6', 'B5', 'G5', 'E5',
        'C6', 'E6', 'G5', 'C6', 'E5', 'G5', 'C6', 'E6',
        'A5', 'D6', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'D5',
        'G5', 'B5', 'E5', 'G5', 'B5', 'E6', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 8, 16, 24]),
        snare: makePattern(32, [4, 12, 20, 28]),
        hihat: makePattern(32, [2, 6, 10, 14, 18, 22, 26, 30]),
        clap: makePattern(32, [14, 30]),
      },
      volume: 0.68,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'bamboo_garden',
    title: 'Bamboo Garden',
    mood: 'Tranquil Zen Courtyard',
    category: 'calm',
    track: {
      id: 'builtin_bamboo_garden',
      title: 'Bamboo Garden',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 96,
      stepsCount: 32,
      leadWave: 'sine',
      bassWave: 'sine',
      leadNotes: [
        'D5', null, 'E5', null, 'G5', null, 'A5', null,
        'B5', null, 'A5', null, 'G5', null, null, null,
        'E5', null, 'G5', null, 'D5', null, 'E5', null,
        'G5', null, 'E5', null, 'D5', null, null, null,
      ],
      bassNotes: [
        'G3', null, null, null, 'D3', null, null, null,
        'E3', null, null, null, 'B3', null, null, null,
        'C3', null, null, null, 'G3', null, null, null,
        'D3', null, null, null, 'G3', null, null, null,
      ],
      arpNotes: [
        null, 'G5', null, 'D5', null, 'E5', null, 'B5',
        null, 'A5', null, 'E5', null, 'G5', null, 'D5',
        null, 'E5', null, 'G5', null, 'D5', null, 'A5',
        null, 'G5', null, 'E5', null, 'D5', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 12, 16]),
        snare: makePattern(32, []),
        hihat: makePattern(32, [4, 8, 20, 24, 28]),
        clap: makePattern(32, []),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
  {
    id: 'meadow_lanterns',
    title: 'Meadow Lanterns',
    mood: 'Twilight Breeze',
    category: 'calm',
    track: {
      id: 'builtin_meadow_lanterns',
      title: 'Meadow Lanterns',
      authorName: 'Cubio',
      authorId: 'cubio',
      bpm: 100,
      stepsCount: 32,
      leadWave: 'triangle',
      bassWave: 'sine',
      leadNotes: [
        'G5', null, 'E5', null, 'C5', null, 'D5', null,
        'E5', null, 'G5', null, 'A5', null, null, null,
        'F5', null, 'E5', null, 'D5', null, 'C5', null,
        'D5', null, 'E5', null, 'C5', null, null, null,
      ],
      bassNotes: [
        'C3', null, null, null, 'E3', null, null, null,
        'A3', null, null, null, 'F3', null, null, null,
        'D3', null, null, null, 'G3', null, null, null,
        'G3', null, null, null, 'C3', null, null, null,
      ],
      arpNotes: [
        null, 'C5', 'E5', null, null, 'G5', 'E5', null,
        null, 'A4', 'C5', null, null, 'F5', 'C5', null,
        null, 'A4', 'D5', null, null, 'G4', 'B4', null,
        null, 'B4', 'D5', null, null, 'E5', null, null,
      ],
      drums: {
        kick: makePattern(32, [0, 10, 16, 26]),
        snare: makePattern(32, [8, 24]),
        hihat: makePattern(32, [4, 12, 20, 28]),
        clap: makePattern(32, []),
      },
      volume: 0.74,
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  },
];

export const SURVIVAL_SPOOKY_TRACK_IDS = new Set([
  'spooky_midnight',
  'haunted_woods',
  'phantom_lantern',
  'midnight_crypt',
]);

export function getSurvivalDayBuiltinTracks(): BuiltinMusicTrackInfo[] {
  return BUILTIN_MUSIC_TRACKS.filter(
    (t) =>
      !SURVIVAL_SPOOKY_TRACK_IDS.has(t.id) &&
      t.id !== 'boss_showdown' &&
      t.id !== 'volcano_dash'
  );
}

export function getSurvivalNightBuiltinTracks(): BuiltinMusicTrackInfo[] {
  return BUILTIN_MUSIC_TRACKS.filter((t) => SURVIVAL_SPOOKY_TRACK_IDS.has(t.id));
}

export function getBuiltinMusicTrack(builtinId?: string): BuiltinMusicTrackInfo | undefined {
  if (!builtinId) return undefined;
  return BUILTIN_MUSIC_TRACKS.find((t) => t.id === builtinId);
}

class MusicPlayerEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private schedulerId: number | null = null;
  private activeTrack: SoundEditorTrack | null = null;
  private stepIndex = 0;
  private nextStepTime = 0;
  private stepCallback: ((step: number) => void) | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private currentVolume = 0.7;
  private pendingUnlockHandler: (() => void) | null = null;
  private loopEnabled = true;
  private tempoScale = 1;
  private gentleMode = false;
  private voiceBufferCache = new Map<string, AudioBuffer>();
  private voiceLoadingSet = new Set<string>();
  private activeVoiceSources = new Set<AudioBufferSourceNode>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('cag_mute_changed', (ev: Event) => {
        const detail = (ev as CustomEvent<{ muted?: boolean }>).detail;
        const muted = typeof detail?.muted === 'boolean' ? detail.muted : sounds.getMuted();
        this.applyMuteState(muted);
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        sounds.getMuted() ? 0 : this.currentVolume,
        this.ctx.currentTime
      );
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyMuteState(muted: boolean) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        muted ? 0 : this.currentVolume,
        this.ctx.currentTime
      );
    }
    if (this.audioEl) {
      this.audioEl.muted = muted;
      this.audioEl.volume = muted ? 0 : Math.max(0, Math.min(1, this.currentVolume));
    }
  }

  public setVolume(vol: number) {
    this.currentVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.7));
    this.applyMuteState(sounds.getMuted());
  }

  public updateLiveTrack(track: SoundEditorTrack) {
    this.activeTrack = track;
    if (typeof track.volume === 'number') {
      this.setVolume(track.volume);
    }
    if (track.voiceClipDataUrl) {
      this.preloadVoiceBuffer(track.voiceClipDataUrl);
    }
  }

  public isPlaying(): boolean {
    return this.schedulerId !== null || (this.audioEl !== null && !this.audioEl.paused);
  }

  private clearUnlockHandler() {
    if (this.pendingUnlockHandler && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.pendingUnlockHandler);
      window.removeEventListener('keydown', this.pendingUnlockHandler);
      this.pendingUnlockHandler = null;
    }
  }

  private stopActiveVoices() {
    this.activeVoiceSources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    });
    this.activeVoiceSources.clear();
  }

  public stop() {
    this.clearUnlockHandler();
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.stopActiveVoices();
    this.activeTrack = null;
    this.tempoScale = 1;
    this.gentleMode = false;
    if (this.stepCallback) {
      this.stepCallback(-1);
      this.stepCallback = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.audioEl.src = '';
      } catch {}
      this.audioEl = null;
    }
  }

  private preloadVoiceBuffer(dataUrl: string) {
    const ctx = this.ensureContext();
    if (!ctx || !dataUrl) return;
    if (this.voiceBufferCache.has(dataUrl) || this.voiceLoadingSet.has(dataUrl)) return;
    this.voiceLoadingSet.add(dataUrl);
    fetch(dataUrl)
      .then((res) => res.arrayBuffer())
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => {
        this.voiceBufferCache.set(dataUrl, decoded);
      })
      .catch(() => {})
      .finally(() => {
        this.voiceLoadingSet.delete(dataUrl);
      });
  }

  private scheduleVoiceClip(dataUrl: string, when: number, voiceVolume = 0.88) {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || !dataUrl || sounds.getMuted()) return;
    const buffer = this.voiceBufferCache.get(dataUrl);
    if (!buffer) {
      this.preloadVoiceBuffer(dataUrl);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    const safeVol = Math.max(0.05, Math.min(1.5, voiceVolume));
    g.gain.setValueAtTime(safeVol, when);
    src.connect(g);
    g.connect(out);
    this.activeVoiceSources.add(src);
    src.onended = () => {
      this.activeVoiceSources.delete(src);
    };
    src.start(when);
  }

  public async previewVoiceClip(dataUrl: string, voiceVolume = 0.9) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !dataUrl || sounds.getMuted()) return;
    this.stopActiveVoices();
    let buffer = this.voiceBufferCache.get(dataUrl);
    if (!buffer) {
      try {
        const res = await fetch(dataUrl);
        const arr = await res.arrayBuffer();
        buffer = await ctx.decodeAudioData(arr);
        this.voiceBufferCache.set(dataUrl, buffer);
      } catch {
        return;
      }
    }
    this.scheduleVoiceClip(dataUrl, ctx.currentTime + 0.01, voiceVolume);
  }

  private scheduleNote(
    note: string,
    wave: SynthWaveType,
    when: number,
    durationSec: number,
    gainPeak: number,
    tone: SynthTonePreset = 'synth'
  ) {
    const freq = NOTE_FREQS[note];
    if (!freq || !this.ctx || !this.masterGain) return;
    if (sounds.getMuted()) return;
    const ctx = this.ctx;
    const out = this.masterGain;
    const safeDur = Math.max(0.05, this.gentleMode ? durationSec * 1.3 : durationSec);
    const peak = this.gentleMode ? gainPeak * 0.8 : gainPeak;

    if (tone === 'natural') {
      // Warm acoustic marimba / plucked wood / soft flute blend
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5400, freq * 5.2), when);
      filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.9), when + safeDur);
      filter.Q.setValueAtTime(1.1, when);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, when);
      env.gain.linearRampToValueAtTime(peak * 1.05, when + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, when + safeDur * 1.12);

      const oscMain = ctx.createOscillator();
      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(freq, when);

      const oscBody = ctx.createOscillator();
      oscBody.type = 'sine';
      oscBody.frequency.setValueAtTime(freq * 2, when);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.26, when);
      bodyGain.gain.exponentialRampToValueAtTime(0.01, when + Math.min(0.14, safeDur * 0.6));

      oscMain.connect(filter);
      oscBody.connect(bodyGain);
      bodyGain.connect(filter);
      filter.connect(env);
      env.connect(out);

      oscMain.start(when);
      oscBody.start(when);
      oscMain.stop(when + safeDur * 1.15);
      oscBody.stop(when + safeDur * 1.15);
      return;
    }

    if (tone === 'water') {
      // Liquid bubble & resonant droplet shimmer
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.35, when);
      filter.frequency.exponentialRampToValueAtTime(freq * 2.4, when + safeDur * 0.65);
      filter.Q.setValueAtTime(4.2, when);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, when);
      env.gain.linearRampToValueAtTime(peak * 1.18, when + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, when + safeDur * 1.2);

      const dropOsc = ctx.createOscillator();
      dropOsc.type = 'sine';
      dropOsc.frequency.setValueAtTime(freq * 0.94, when);
      dropOsc.frequency.exponentialRampToValueAtTime(freq * 1.03, when + 0.055);
      dropOsc.frequency.setValueAtTime(freq, when + 0.06);

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(freq, when);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(peak * 0.6, when);
      subGain.gain.exponentialRampToValueAtTime(0.0001, when + safeDur);

      dropOsc.connect(filter);
      filter.connect(env);
      env.connect(out);
      subOsc.connect(subGain);
      subGain.connect(out);

      dropOsc.start(when);
      subOsc.start(when);
      dropOsc.stop(when + safeDur * 1.25);
      subOsc.stop(when + safeDur * 1.05);
      return;
    }

    if (tone === 'space') {
      // Shimmering detuned ambient pad + fifth cosmic overtone
      const spaceDur = Math.max(0.18, safeDur * 1.45);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 1.6, when);
      filter.frequency.linearRampToValueAtTime(Math.min(6200, freq * 4.5), when + spaceDur * 0.5);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.4, when + spaceDur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, when);
      env.gain.linearRampToValueAtTime(peak * 0.9, when + Math.min(0.06, spaceDur * 0.28));
      env.gain.exponentialRampToValueAtTime(0.0001, when + spaceDur);

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(freq * 0.994, when);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freq * 1.006, when);

      const oscFifth = ctx.createOscillator();
      oscFifth.type = 'sine';
      oscFifth.frequency.setValueAtTime(freq * 1.5, when);
      const fifthGain = ctx.createGain();
      fifthGain.gain.setValueAtTime(0.24, when);

      oscA.connect(filter);
      oscB.connect(filter);
      oscFifth.connect(fifthGain);
      fifthGain.connect(filter);
      filter.connect(env);
      env.connect(out);

      oscA.start(when);
      oscB.start(when);
      oscFifth.start(when);
      oscA.stop(when + spaceDur + 0.02);
      oscB.stop(when + spaceDur + 0.02);
      oscFifth.stop(when + spaceDur + 0.02);
      return;
    }

    if (tone === 'chimes') {
      // Glassy crystal bell partials
      const chimeDur = Math.max(0.14, safeDur * 1.35);
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const env1 = ctx.createGain();
      const env2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, when);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.005, when);

      env1.gain.setValueAtTime(0.0001, when);
      env1.gain.linearRampToValueAtTime(peak * 0.95, when + 0.006);
      env1.gain.exponentialRampToValueAtTime(0.0001, when + chimeDur);

      env2.gain.setValueAtTime(0.0001, when);
      env2.gain.linearRampToValueAtTime(peak * 0.42, when + 0.005);
      env2.gain.exponentialRampToValueAtTime(0.0001, when + chimeDur * 0.55);

      osc1.connect(env1);
      osc2.connect(env2);
      env1.connect(out);
      env2.connect(out);

      osc1.start(when);
      osc2.start(when);
      osc1.stop(when + chimeDur + 0.02);
      osc2.stop(when + chimeDur * 0.6 + 0.02);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const effectiveWave: SynthWaveType =
      tone === 'retro'
        ? wave === 'sine'
          ? 'square'
          : wave
        : this.gentleMode
        ? wave === 'sawtooth'
          ? 'triangle'
          : wave === 'square'
          ? 'sine'
          : wave
        : wave;
    osc.type = effectiveWave;
    osc.frequency.setValueAtTime(freq, when);

    const attack = tone === 'retro' ? 0.003 : this.gentleMode ? 0.024 : 0.008;
    const retroPeak = tone === 'retro' ? peak * 0.85 : peak;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(retroPeak, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + safeDur);

    osc.connect(gain);
    gain.connect(out);
    osc.start(when);
    osc.stop(when + safeDur + 0.02);
  }

  private scheduleDrum(kind: DrumInstrument, when: number) {
    if (!this.ctx || !this.masterGain || sounds.getMuted()) return;
    const ctx = this.ctx;
    const out = this.masterGain;
    const drumMul = this.gentleMode ? 0.45 : 1;

    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, when);
      osc.frequency.exponentialRampToValueAtTime(42, when + 0.12);
      gain.gain.setValueAtTime(0.32 * drumMul, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
      osc.connect(gain);
      gain.connect(out);
      osc.start(when);
      osc.stop(when + 0.15);
      return;
    }

    if (kind === 'snare') {
      const len = Math.floor(ctx.sampleRate * 0.12);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 * drumMul, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.12);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(when);

      const tone = ctx.createOscillator();
      const toneGain = ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(190, when);
      tone.frequency.exponentialRampToValueAtTime(95, when + 0.08);
      toneGain.gain.setValueAtTime(0.14 * drumMul, when);
      toneGain.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
      tone.connect(toneGain);
      toneGain.connect(out);
      tone.start(when);
      tone.stop(when + 0.09);
      return;
    }

    if (kind === 'hihat') {
      const len = Math.floor(ctx.sampleRate * 0.045);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09 * drumMul, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.045);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(when);
      return;
    }

    if (kind === 'clap') {
      const len = Math.floor(ctx.sampleRate * 0.11);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = i < len * 0.15 ? 1 : i < len * 0.35 ? 0.65 : 1 - i / len;
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, when);
      filter.Q.setValueAtTime(1.4, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 * drumMul, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.11);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(when);
    }
  }

  public previewNote(
    note: string,
    wave: SynthWaveType = 'triangle',
    volume = 0.55,
    tone: SynthTonePreset = 'synth'
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.setVolume(volume);
    this.scheduleNote(note, wave, ctx.currentTime, 0.22, 0.16, tone);
  }

  public previewDrum(kind: DrumInstrument, volume = 0.7) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.setVolume(volume);
    this.scheduleDrum(kind, ctx.currentTime);
  }

  public playTrack(
    track: SoundEditorTrack,
    opts?: {
      volume?: number;
      loop?: boolean;
      tempoScale?: number;
      gentle?: boolean;
      onStep?: (step: number) => void;
    }
  ) {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.activeTrack = track;
    this.loopEnabled = opts?.loop ?? true;
    this.tempoScale = Math.max(0.4, Math.min(2, opts?.tempoScale ?? 1));
    this.gentleMode = Boolean(opts?.gentle);
    this.stepCallback = opts?.onStep || null;
    this.setVolume(opts?.volume ?? track.volume ?? 0.7);
    if (track.voiceClipDataUrl) {
      this.preloadVoiceBuffer(track.voiceClipDataUrl);
    }
    this.stepIndex = 0;
    this.nextStepTime = ctx.currentTime + 0.04;

    const tick = () => {
      const c = this.ctx;
      const t = this.activeTrack;
      if (!c || !t) return;
      if (c.state === 'suspended') {
        c.resume().catch(() => {});
        return;
      }

      const stepsCount = t.stepsCount === 32 ? 32 : 16;
      const effectiveBpm = Math.max(40, Math.min(200, (Number(t.bpm) || 120) * this.tempoScale));
      const stepSec = 60 / effectiveBpm / 4; // 16th note steps

      while (this.nextStepTime < c.currentTime + 0.12) {
        const s = this.stepIndex % stepsCount;
        const when = this.nextStepTime;

        const leadNote = t.leadNotes?.[s];
        if (leadNote) {
          this.scheduleNote(
            leadNote,
            t.leadWave || 'triangle',
            when,
            stepSec * 1.65,
            0.14,
            t.leadTone || 'synth'
          );
        }

        const bassNote = t.bassNotes?.[s];
        if (bassNote) {
          this.scheduleNote(
            bassNote,
            t.bassWave || 'triangle',
            when,
            stepSec * 1.85,
            0.17,
            t.bassTone || 'synth'
          );
        }

        const arpNote = t.arpNotes?.[s];
        if (arpNote) {
          this.scheduleNote(arpNote, 'sine', when, stepSec * 1.2, 0.09, t.leadTone || 'synth');
        }

        if (t.voiceClipDataUrl) {
          const hasCustomSteps = Array.isArray(t.voiceSteps) && t.voiceSteps.some(Boolean);
          const shouldFireVoice = hasCustomSteps ? Boolean(t.voiceSteps?.[s]) : s === 0;
          if (shouldFireVoice) {
            this.scheduleVoiceClip(t.voiceClipDataUrl, when, t.voiceVolume ?? 0.9);
          }
        }

        if (t.drums?.kick?.[s]) this.scheduleDrum('kick', when);
        if (t.drums?.snare?.[s]) this.scheduleDrum('snare', when);
        if (t.drums?.hihat?.[s]) this.scheduleDrum('hihat', when);
        if (t.drums?.clap?.[s]) this.scheduleDrum('clap', when);

        if (this.stepCallback) {
          const delayMs = Math.max(0, (when - c.currentTime) * 1000);
          const cb = this.stepCallback;
          window.setTimeout(() => {
            if (this.activeTrack) cb(s);
          }, delayMs);
        }

        this.nextStepTime += stepSec;
        this.stepIndex += 1;

        if (!this.loopEnabled && this.stepIndex >= stepsCount) {
          const remainingMs = Math.max(50, (this.nextStepTime - c.currentTime) * 1000);
          window.setTimeout(() => this.stop(), remainingMs);
          if (this.schedulerId !== null) {
            window.clearInterval(this.schedulerId);
            this.schedulerId = null;
          }
          break;
        }
      }
    };

    tick();
    this.schedulerId = window.setInterval(tick, 25);

    if (ctx.state === 'suspended') {
      const unlock = () => {
        ctx.resume().catch(() => {});
        this.clearUnlockHandler();
      };
      this.pendingUnlockHandler = unlock;
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  public playAudioDataUrl(dataUrl: string, opts?: { volume?: number; loop?: boolean }) {
    this.stop();
    if (!dataUrl || typeof window === 'undefined') return;

    const audio = new Audio(dataUrl);
    audio.loop = opts?.loop ?? true;
    const vol = Math.max(0, Math.min(1, opts?.volume ?? 0.7));
    this.currentVolume = vol;
    audio.muted = sounds.getMuted();
    audio.volume = sounds.getMuted() ? 0 : vol;
    this.audioEl = audio;

    audio.play().catch(() => {
      const retry = () => {
        if (this.audioEl === audio) {
          audio.muted = sounds.getMuted();
          audio.volume = sounds.getMuted() ? 0 : this.currentVolume;
          audio.play().catch(() => {});
        }
        this.clearUnlockHandler();
      };
      this.pendingUnlockHandler = retry;
      window.addEventListener('pointerdown', retry, { passive: true });
      window.addEventListener('keydown', retry, { passive: true });
    });
  }

  public playMapMusic(music?: MapMusicConfig | null) {
    if (!music || music.source === 'none') {
      this.stop();
      return;
    }
    const vol = typeof music.volume === 'number' ? music.volume : 0.7;
    const loop = music.loop !== false;

    if (music.source === 'builtin') {
      const found = getBuiltinMusicTrack(music.builtinId);
      if (found) {
        this.playTrack(found.track, { volume: vol, loop });
      } else {
        this.stop();
      }
      return;
    }

    if (music.source === 'sound_editor') {
      if (music.soundTrack) {
        this.playTrack(music.soundTrack, { volume: vol, loop });
      } else {
        this.stop();
      }
      return;
    }

    if (music.source === 'upload' && music.uploadedAudioDataUrl) {
      this.playAudioDataUrl(music.uploadedAudioDataUrl, { volume: vol, loop });
      return;
    }

    this.stop();
  }
}

export const musicPlayer = new MusicPlayerEngine();

function encodeMonoWav8BitDataUrl(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byte rate
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // 8-bit unsigned
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setUint8(44 + i, Math.round((clamped * 0.5 + 0.5) * 255));
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export async function processUploadedAudioFile(file: File): Promise<{
  dataUrl: string;
  fileName: string;
  compressed: boolean;
  durationSec: number;
}> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Audio file is over 15 MB. Please pick a shorter or smaller audio file.');
  }

  const readAsDataUrl = () =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read audio file.'));
      reader.readAsDataURL(file);
    });

  const rawDataUrl = await readAsDataUrl();
  if (!rawDataUrl.startsWith('data:audio') && !rawDataUrl.startsWith('data:video')) {
    // Allow generic octet-stream if extension matches audio
    if (!/\.(mp3|wav|ogg|m4a|webm|aac|flac)$/i.test(file.name)) {
      throw new Error('Please upload a valid audio file (.mp3, .wav, .ogg, .m4a, or .webm).');
    }
  }

  // If already compact enough for Firestore + localStorage (< 420 KB encoded), keep original quality
  if (rawDataUrl.length <= 420_000) {
    return {
      dataUrl: rawDataUrl,
      fileName: file.name,
      compressed: false,
      durationSec: 0,
    };
  }

  // Otherwise decode and downsample cleanly to fit cloud map storage (~380 KB max WAV loop)
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Audio compression unavailable in this browser.');
    }
    const ctx = new AudioCtx();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    await ctx.close().catch(() => {});

    const targetRate = 11025;
    const maxSec = Math.min(decoded.duration, 24);
    const totalOutSamples = Math.max(1, Math.floor(maxSec * targetRate));
    const offline = new OfflineAudioContext(1, totalOutSamples, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0, 0, maxSec);
    const rendered = await offline.startRendering();
    const channelData = rendered.getChannelData(0);
    const wavDataUrl = encodeMonoWav8BitDataUrl(channelData, targetRate);

    if (wavDataUrl.length > 560_000) {
      // Trim slightly shorter if needed to guarantee < 560 KB
      const maxSamples = Math.floor(targetRate * 18);
      const trimmedUrl = encodeMonoWav8BitDataUrl(channelData.slice(0, maxSamples), targetRate);
      return {
        dataUrl: trimmedUrl,
        fileName: file.name,
        compressed: true,
        durationSec: Math.round(maxSamples / targetRate),
      };
    }

    return {
      dataUrl: wavDataUrl,
      fileName: file.name,
      compressed: true,
      durationSec: Math.round(maxSec),
    };
  } catch {
    throw new Error('This audio file is too large to embed in a map. Please upload a shorter clip (under 420 KB).');
  }
}

export async function compressRecordedVoiceBlob(blob: Blob): Promise<{
  dataUrl: string;
  durationSec: number;
}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Voice compression is unavailable in this browser.');
  }
  const ctx = new AudioCtx();
  try {
    const arrBuf = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
    const targetRate = 11025;
    const maxSec = Math.min(decoded.duration, 6);
    const totalSamples = Math.max(1, Math.floor(maxSec * targetRate));
    const offline = new OfflineAudioContext(1, totalSamples, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0, 0, maxSec);
    const rendered = await offline.startRendering();
    const channelData = rendered.getChannelData(0);
    // Normalize mic peak gently for crisp audibility
    let peak = 0;
    for (let i = 0; i < channelData.length; i++) {
      const a = Math.abs(channelData[i]);
      if (a > peak) peak = a;
    }
    if (peak > 0.02 && peak < 0.85) {
      const boost = Math.min(4.2, 0.85 / peak);
      for (let i = 0; i < channelData.length; i++) {
        channelData[i] = Math.max(-1, Math.min(1, channelData[i] * boost));
      }
    }
    const wavDataUrl = encodeMonoWav8BitDataUrl(channelData, targetRate);
    return {
      dataUrl: wavDataUrl,
      durationSec: Math.max(0.2, Math.round(maxSec * 10) / 10),
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
