import { DifficultyType, GameMap, LevelElement } from '../types';

export const PAPERWHITE_TOTAL_LEVELS = 100;
const PROGRESS_STORAGE_KEY = 'cag_paperwhite_progress_v1';

export interface PaperWhiteProgress {
  clearedLevels: Record<number, { bestTimeMs: number; clearedAt: string }>;
}

export interface PaperWhiteChapterInfo {
  chapter: number;
  title: string;
  startLevel: number;
  endLevel: number;
  bossName: string;
}

export const PAPERWHITE_CHAPTERS: PaperWhiteChapterInfo[] = [
  { chapter: 1, title: 'Sketchbook Plains', startLevel: 1, endLevel: 10, bossName: 'Doodle King' },
  { chapter: 2, title: 'Ruled Cliffs', startLevel: 11, endLevel: 20, bossName: 'Graphite Golem' },
  { chapter: 3, title: 'Charcoal Spikes', startLevel: 21, endLevel: 30, bossName: 'Inkhorn Warden' },
  { chapter: 4, title: 'Eraser Caverns', startLevel: 31, endLevel: 40, bossName: 'Eraser Brute' },
  { chapter: 5, title: 'Drafting Bridges', startLevel: 41, endLevel: 50, bossName: 'Steel Nib Mech' },
  { chapter: 6, title: 'Origami Winds', startLevel: 51, endLevel: 60, bossName: 'Origami Wyrm' },
  { chapter: 7, title: 'Sawtooth Margin', startLevel: 61, endLevel: 70, bossName: 'Compass Tyrant' },
  { chapter: 8, title: 'Graph Lockworks', startLevel: 71, endLevel: 80, bossName: 'Padlock Titan' },
  { chapter: 9, title: 'Inkwell Fortress', startLevel: 81, endLevel: 90, bossName: 'Shadow Dragon Lord' },
  { chapter: 10, title: 'Master Paper Gauntlet', startLevel: 91, endLevel: 100, bossName: 'Grand Paper Boss' },
];

export function isPaperWhiteMapId(mapId?: string): boolean {
  return Boolean(mapId && /^PAPERWHITE-\d{3}$/.test(mapId));
}

export function getPaperWhiteLevelNumber(mapId?: string): number | null {
  if (!mapId) return null;
  const match = mapId.match(/^PAPERWHITE-(\d{3})$/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 1 && num <= PAPERWHITE_TOTAL_LEVELS ? num : null;
}

export function getPaperWhiteProgress(): PaperWhiteProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { clearedLevels: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.clearedLevels === 'object' && parsed.clearedLevels !== null) {
      return { clearedLevels: parsed.clearedLevels };
    }
  } catch {}
  return { clearedLevels: {} };
}

export function markPaperWhiteLevelCleared(levelNum: number, clearTimeMs: number): PaperWhiteProgress {
  const prev = getPaperWhiteProgress();
  const existing = prev.clearedLevels[levelNum];
  const bestTimeMs =
    existing && existing.bestTimeMs > 0
      ? Math.min(existing.bestTimeMs, Math.max(1, clearTimeMs))
      : Math.max(1, clearTimeMs);
  const next: PaperWhiteProgress = {
    clearedLevels: {
      ...prev.clearedLevels,
      [levelNum]: {
        bestTimeMs,
        clearedAt: new Date().toISOString(),
      },
    },
  };
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('cag_paperwhite_progress_updated'));
  } catch {}
  return next;
}

function seededRandom(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getChapterForLevel(level: number): PaperWhiteChapterInfo {
  const idx = Math.min(9, Math.max(0, Math.floor((level - 1) / 10)));
  return PAPERWHITE_CHAPTERS[idx];
}

function getDifficultyForLevel(level: number): DifficultyType {
  if (level <= 15) return 'Easy';
  if (level <= 45) return 'Normal';
  if (level <= 80) return 'Hard';
  return 'Insane';
}

const LEVEL_SUBTITLES = [
  'First Strokes',
  'Margin Hop',
  'Pencil Meadow',
  'Two-Step Ridge',
  'Sketchbook Gap',
  'Wobbly Pines',
  'Graphite Leap',
  'Springy Notes',
  'Ink & Coins',
  'Boss: Doodle King',
  'Ruled Ledges',
  'Notebook Ascent',
  'Penciled Cliffs',
  'Double Bounce',
  'Shaded Valley',
  'Chaser Trail',
  'Hopper Crossing',
  'High Draft',
  'Crosshatch Canyon',
  'Boss: Graphite Golem',
  'Sharp Margin',
  'Ceiling Spikes',
  'Wall Ricochet',
  'Flyer Skies',
  'Pencil Springs',
  'Spiked Corridor',
  'Sketch Towers',
  'Bumper Note',
  'Charcoal Dash',
  'Boss: Inkhorn Warden',
  'Slippery Sheet',
  'Crumble Lines',
  'Stone & Eraser',
  'Glass Pane',
  'Wood Plank',
  'Ice & Spikes',
  'Fragile Margin',
  'Brittle Step',
  'Crumble Gauntlet',
  'Boss: Eraser Brute',
  'Rolling Belts',
  'Moving Draft',
  'Elevator Sketch',
  'Girder Beams',
  'Falling Slate',
  'Metal Foundry',
  'Scaffold Climb',
  'Conveyor Dash',
  'Sky Bridges',
  'Boss: Steel Nib Mech',
  'Updraft Gust',
  'Cloud Cushion',
  'Portal A to B',
  'Dash Rings',
  'Wind Tunnel',
  'Shielded Run',
  'Floating Paper',
  'Dual Portals',
  'Aero Sketch',
  'Boss: Origami Wyrm',
  'Spinning Teeth',
  'Flip World',
  'Upside-Down Note',
  'Sawblade Alley',
  'Bumper Orbit',
  'Gravity Swap',
  'Double Saw',
  'Ceiling Walk',
  'Razor Margin',
  'Boss: Compass Tyrant',
  'Slime Pad',
  'Switch Gate',
  'Crate Push',
  'Red Bridge',
  'Locked Margin',
  'Turret Alley',
  'Sticky Descent',
  'Keymaster Run',
  'Maze of Switches',
  'Boss: Padlock Titan',
  'Laser Timing',
  'Gravity Pipe',
  'Trapdoor Drop',
  'Dragon Nest',
  'Void Well',
  'Spikeball Ramp',
  'Fortress Wall',
  'Pipe Overload',
  'Shadow Approach',
  'Boss: Shadow Dragon Lord',
  'Gauntlet I: Ink',
  'Gauntlet II: Wind',
  'Gauntlet III: Crumbles',
  'Gauntlet IV: Saws',
  'Gauntlet V: Lasers',
  'Gauntlet VI: Gravity',
  'Gauntlet VII: Slimes',
  'Gauntlet VIII: Dragons',
  'Gauntlet IX: Final Ascent',
  'Finale: Grand Paper Boss',
];

function buildLevelElements(level: number): LevelElement[] {
  const rand = seededRandom(level * 9176 + 1337);
  const chapter = getChapterForLevel(level).chapter;
  const isBossLevel = level % 10 === 0;
  const elements: LevelElement[] = [];
  let idCounter = 1;
  const nid = (prefix: string) => `pw_${level}_${prefix}_${idCounter++}`;

  const baseY = 440;
  let cursorX = 40;
  let curY = baseY;

  const clampY = (y: number) => Math.max(230, Math.min(490, y));

  // Start platform + spawn
  const startW = 240;
  elements.push({ id: nid('start_g'), type: 'grass', x: cursorX, y: curY, width: startW, height: 180 });
  elements.push({ id: 'spawn', type: 'spawn', x: cursorX + 44, y: curY - 40, width: 32, height: 32 });
  elements.push({ id: nid('sign'), type: 'signpost', x: cursorX + 120, y: curY - 44, width: 34, height: 44 });
  if (rand() > 0.35) {
    elements.push({ id: nid('tree'), type: 'tree', x: cursorX + 168, y: curY - 92, width: 64, height: 92 });
  }
  cursorX += startW;

  // Number of platforming chunks scales smoothly with level
  const chunkCount = isBossLevel ? 4 + Math.min(3, Math.floor(chapter / 3)) : 5 + Math.min(5, Math.floor(level / 16));

  type MechanicTag =
    | 'classic_pit'
    | 'stairs_coins'
    | 'spring_cliff'
    | 'chaser_patrol'
    | 'hopper_valley'
    | 'flyer_gap'
    | 'spike_ceiling'
    | 'bounce_wall'
    | 'ice_slide'
    | 'crumble_bridge'
    | 'stone_wood_step'
    | 'conveyor_run'
    | 'moving_h'
    | 'moving_v'
    | 'falling_steps'
    | 'metal_girder'
    | 'wind_up'
    | 'dash_leap'
    | 'portal_jump'
    | 'cloud_bounce'
    | 'sawblade_run'
    | 'gravity_flip'
    | 'bumper_hop'
    | 'slime_bounce'
    | 'switch_bridge'
    | 'key_door'
    | 'turret_dodge'
    | 'crate_step'
    | 'laser_gate'
    | 'trapdoor_run'
    | 'pipe_crossing'
    | 'dragon_egg'
    | 'spikeball_hill';

  const poolForChapter = (chap: number): MechanicTag[] => {
    switch (chap) {
      case 1:
        return ['classic_pit', 'stairs_coins', 'spring_cliff', 'chaser_patrol', 'stone_wood_step'];
      case 2:
        return ['stairs_coins', 'spring_cliff', 'chaser_patrol', 'hopper_valley', 'classic_pit', 'stone_wood_step'];
      case 3:
        return ['spike_ceiling', 'bounce_wall', 'flyer_gap', 'spring_cliff', 'bumper_hop', 'chaser_patrol'];
      case 4:
        return ['ice_slide', 'crumble_bridge', 'stone_wood_step', 'hopper_valley', 'spike_ceiling'];
      case 5:
        return ['conveyor_run', 'moving_h', 'moving_v', 'falling_steps', 'metal_girder', 'crumble_bridge'];
      case 6:
        return ['wind_up', 'dash_leap', 'portal_jump', 'cloud_bounce', 'moving_h', 'flyer_gap'];
      case 7:
        return ['sawblade_run', 'gravity_flip', 'bumper_hop', 'bounce_wall', 'moving_v', 'spikeball_hill'];
      case 8:
        return ['slime_bounce', 'switch_bridge', 'key_door', 'turret_dodge', 'crate_step', 'conveyor_run'];
      case 9:
        return ['laser_gate', 'trapdoor_run', 'pipe_crossing', 'dragon_egg', 'spikeball_hill', 'sawblade_run'];
      default:
        return [
          'moving_h',
          'crumble_bridge',
          'wind_up',
          'dash_leap',
          'sawblade_run',
          'slime_bounce',
          'switch_bridge',
          'laser_gate',
          'dragon_egg',
          'turret_dodge',
          'spikeball_hill',
        ];
    }
  };

  const pool = poolForChapter(chapter);
  const checkpointIdx = Math.floor(chunkCount / 2);

  for (let c = 0; c < chunkCount; c++) {
    // First chunk favors chapter's signature mechanic so each chapter feels distinct immediately
    const mech = c === 0 ? pool[level % pool.length] : pool[Math.floor(rand() * pool.length)];

    if (c === checkpointIdx && !isBossLevel) {
      elements.push({ id: nid('cp_g'), type: 'grass', x: cursorX + 40, y: curY, width: 120, height: 180 });
      elements.push({ id: nid('cp'), type: 'checkpoint', x: cursorX + 84, y: curY - 56, width: 32, height: 56 });
      cursorX += 160;
    }

    if (mech === 'classic_pit') {
      const gap = 82 + Math.floor(rand() * 32);
      const nextY = clampY(curY + (rand() > 0.5 ? -32 : 24));
      elements.push({ id: nid('pit_spk'), type: 'spike', x: cursorX + 8, y: curY + 76, width: Math.max(48, gap - 16), height: 24, spikeDir: 'up' });
      elements.push({ id: nid('pit_g_floor'), type: 'ground', x: cursorX, y: curY + 100, width: gap, height: 120 });
      elements.push({ id: nid('coin_arc'), type: 'coin', x: cursorX + gap * 0.5 - 12, y: Math.min(curY, nextY) - 52, width: 24, height: 24 });
      cursorX += gap;
      const landW = 180 + Math.floor(rand() * 60);
      elements.push({ id: nid('land'), type: 'grass', x: cursorX, y: nextY, width: landW, height: 200 });
      if (rand() > 0.4) {
        elements.push({ id: nid('prop'), type: rand() > 0.5 ? 'bush' : 'rock', x: cursorX + 36, y: nextY - 28, width: 34, height: 28 });
      }
      curY = nextY;
      cursorX += landW;
    } else if (mech === 'stairs_coins') {
      const stepW = 104;
      const up1 = clampY(curY - 56);
      const up2 = clampY(up1 - 56);
      elements.push({ id: nid('st_p1'), type: 'platform', x: cursorX + 52, y: up1, width: stepW, height: 22 });
      elements.push({ id: nid('st_c1'), type: 'coin', x: cursorX + 92, y: up1 - 40, width: 24, height: 24 });
      elements.push({ id: nid('st_p2'), type: 'platform', x: cursorX + 206, y: up2, width: stepW, height: 22 });
      elements.push({ id: nid('st_c2'), type: 'coin', x: cursorX + 246, y: up2 - 40, width: 24, height: 24 });
      const endY = clampY(up2 + 48);
      elements.push({ id: nid('st_end'), type: 'grass', x: cursorX + 356, y: endY, width: 170, height: 220 });
      curY = endY;
      cursorX += 526;
    } else if (mech === 'spring_cliff') {
      elements.push({ id: nid('sp_pad_g'), type: 'stone', x: cursorX + 40, y: curY + 20, width: 120, height: 180 });
      elements.push({ id: nid('spring'), type: 'spring', x: cursorX + 84, y: curY - 12, width: 34, height: 32 });
      const highY = clampY(curY - 135);
      elements.push({ id: nid('sp_c1'), type: 'coin', x: cursorX + 150, y: highY - 30, width: 24, height: 24 });
      elements.push({ id: nid('sp_land'), type: 'grass', x: cursorX + 220, y: highY, width: 190, height: 260 });
      curY = highY;
      cursorX += 410;
    } else if (mech === 'chaser_patrol') {
      const w = 310;
      elements.push({ id: nid('ch_g'), type: 'grass', x: cursorX + 48, y: curY, width: w, height: 180 });
      elements.push({ id: nid('chaser'), type: 'chaser', x: cursorX + 190, y: curY - 30, width: 30, height: 30, patrolRange: 90, chaseSpeed: 2.0 + Math.min(1.6, chapter * 0.16) });
      elements.push({ id: nid('ch_c1'), type: 'coin', x: cursorX + 140, y: curY - 70, width: 24, height: 24 });
      cursorX += 48 + w;
    } else if (mech === 'hopper_valley') {
      const w = 300;
      elements.push({ id: nid('hp_g'), type: 'grass', x: cursorX + 54, y: curY, width: w, height: 180 });
      elements.push({ id: nid('hopper'), type: 'hopper', x: cursorX + 190, y: curY - 32, width: 30, height: 30, patrolRange: 95 });
      elements.push({ id: nid('hp_c'), type: 'coin', x: cursorX + 185, y: curY - 96, width: 24, height: 24 });
      cursorX += 54 + w;
    } else if (mech === 'flyer_gap') {
      elements.push({ id: nid('fl_p1'), type: 'platform', x: cursorX + 56, y: curY - 24, width: 100, height: 22 });
      elements.push({ id: nid('flyer'), type: 'flyer', x: cursorX + 190, y: curY - 92, width: 34, height: 26, patrolRange: 75 });
      elements.push({ id: nid('fl_p2'), type: 'platform', x: cursorX + 236, y: curY - 24, width: 110, height: 22 });
      elements.push({ id: nid('fl_g'), type: 'grass', x: cursorX + 400, y: curY, width: 140, height: 180 });
      cursorX += 540;
    } else if (mech === 'spike_ceiling') {
      const w = 260;
      elements.push({ id: nid('sc_floor'), type: 'stone', x: cursorX + 48, y: curY, width: w, height: 180 });
      elements.push({ id: nid('sc_ceil'), type: 'stone', x: cursorX + 98, y: curY - 128, width: 160, height: 32 });
      elements.push({ id: nid('sc_down'), type: 'spike', x: cursorX + 114, y: curY - 96, width: 128, height: 26, spikeDir: 'down' });
      elements.push({ id: nid('sc_up'), type: 'spike', x: cursorX + 160, y: curY - 24, width: 48, height: 24, spikeDir: 'up' });
      cursorX += 48 + w;
    } else if (mech === 'bounce_wall') {
      elements.push({ id: nid('bw_floor'), type: 'grass', x: cursorX + 48, y: curY, width: 180, height: 180 });
      elements.push({ id: nid('bw_wall'), type: 'bouncewall', x: cursorX + 196, y: curY - 110, width: 32, height: 110 });
      const topY = clampY(curY - 82);
      elements.push({ id: nid('bw_land'), type: 'platform', x: cursorX + 64, y: topY, width: 110, height: 22 });
      elements.push({ id: nid('bw_exit'), type: 'grass', x: cursorX + 276, y: topY + 12, width: 160, height: 220 });
      curY = topY + 12;
      cursorX += 436;
    } else if (mech === 'ice_slide') {
      elements.push({ id: nid('ice_b'), type: 'ice', x: cursorX + 54, y: curY, width: 260, height: 36 });
      elements.push({ id: nid('ice_spk'), type: 'spike', x: cursorX + 178, y: curY - 24, width: 32, height: 24, spikeDir: 'up' });
      elements.push({ id: nid('ice_g'), type: 'grass', x: cursorX + 368, y: curY, width: 150, height: 180 });
      cursorX += 518;
    } else if (mech === 'crumble_bridge') {
      elements.push({ id: nid('cr_1'), type: 'crumble', x: cursorX + 64, y: curY - 8, width: 84, height: 22 });
      elements.push({ id: nid('cr_2'), type: 'crumble', x: cursorX + 204, y: curY - 24, width: 84, height: 22 });
      elements.push({ id: nid('cr_3'), type: 'crumble', x: cursorX + 344, y: curY - 12, width: 84, height: 22 });
      elements.push({ id: nid('cr_g'), type: 'grass', x: cursorX + 488, y: curY, width: 150, height: 180 });
      cursorX += 638;
    } else if (mech === 'stone_wood_step') {
      const y1 = clampY(curY - 48);
      elements.push({ id: nid('wood_b'), type: 'wood', x: cursorX + 56, y: y1, width: 110, height: 28 });
      elements.push({ id: nid('brick_b'), type: 'brick', x: cursorX + 220, y: y1 - 36, width: 110, height: 36 });
      elements.push({ id: nid('stone_g'), type: 'stone', x: cursorX + 384, y: curY, width: 170, height: 180 });
      cursorX += 554;
    } else if (mech === 'conveyor_run') {
      elements.push({ id: nid('conv1'), type: 'conveyor', x: cursorX + 54, y: curY, width: 180, height: 28, boostDir: rand() > 0.45 ? 'right' : 'left' });
      elements.push({ id: nid('conv_c'), type: 'coin', x: cursorX + 132, y: curY - 48, width: 24, height: 24 });
      elements.push({ id: nid('conv_g'), type: 'grass', x: cursorX + 294, y: curY, width: 160, height: 180 });
      cursorX += 454;
    } else if (mech === 'moving_h') {
      elements.push({
        id: nid('mh'),
        type: 'movingplatform',
        x: cursorX + 128,
        y: curY - 16,
        width: 96,
        height: 22,
        moveAxis: 'horizontal',
        moveRange: 72,
        moveSpeed: 1.7 + Math.min(1.2, chapter * 0.1),
      });
      elements.push({ id: nid('mh_c'), type: 'coin', x: cursorX + 164, y: curY - 62, width: 24, height: 24 });
      elements.push({ id: nid('mh_g'), type: 'grass', x: cursorX + 324, y: curY, width: 160, height: 180 });
      cursorX += 484;
    } else if (mech === 'moving_v') {
      const targetY = clampY(curY - 88);
      elements.push({
        id: nid('mv'),
        type: 'movingplatform',
        x: cursorX + 76,
        y: curY - 48,
        width: 96,
        height: 22,
        moveAxis: 'vertical',
        moveRange: 64,
        moveSpeed: 1.8,
      });
      elements.push({ id: nid('mv_g'), type: 'grass', x: cursorX + 240, y: targetY, width: 170, height: 240 });
      curY = targetY;
      cursorX += 410;
    } else if (mech === 'falling_steps') {
      elements.push({ id: nid('fp1'), type: 'fallingplatform', x: cursorX + 64, y: curY - 10, width: 88, height: 22 });
      elements.push({ id: nid('fp2'), type: 'fallingplatform', x: cursorX + 216, y: curY - 28, width: 88, height: 22 });
      elements.push({ id: nid('fp_g'), type: 'grass', x: cursorX + 368, y: curY, width: 160, height: 180 });
      cursorX += 528;
    } else if (mech === 'metal_girder') {
      elements.push({ id: nid('girder1'), type: 'girder', x: cursorX + 54, y: curY - 12, width: 140, height: 26 });
      elements.push({ id: nid('metal1'), type: 'metal', x: cursorX + 252, y: curY - 36, width: 96, height: 96 });
      elements.push({ id: nid('scaf1'), type: 'scaffold', x: cursorX + 398, y: curY - 14, width: 120, height: 24 });
      cursorX += 518;
    } else if (mech === 'wind_up') {
      elements.push({ id: nid('wf_g'), type: 'stone', x: cursorX + 46, y: curY + 24, width: 100, height: 180 });
      elements.push({ id: nid('wf'), type: 'windfan', x: cursorX + 74, y: curY - 8, width: 44, height: 32, windDir: 'up', windRange: 210, windStrength: 120 });
      const topY = clampY(curY - 125);
      elements.push({ id: nid('wf_c'), type: 'coin', x: cursorX + 84, y: topY - 40, width: 24, height: 24 });
      elements.push({ id: nid('wf_land'), type: 'grass', x: cursorX + 212, y: topY, width: 170, height: 260 });
      curY = topY;
      cursorX += 382;
    } else if (mech === 'dash_leap') {
      elements.push({ id: nid('dr_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 120, height: 180 });
      elements.push({ id: nid('dr'), type: 'dashring', x: cursorX + 220, y: curY - 56, width: 42, height: 42, boostDir: 'right' });
      elements.push({ id: nid('dr_c'), type: 'coin', x: cursorX + 310, y: curY - 64, width: 24, height: 24 });
      elements.push({ id: nid('dr_g2'), type: 'grass', x: cursorX + 396, y: curY, width: 160, height: 180 });
      cursorX += 556;
    } else if (mech === 'portal_jump') {
      const ch = c % 2 === 0 ? 'A' : 'B';
      elements.push({ id: nid('po_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 140, height: 180 });
      elements.push({ id: nid('po_in'), type: 'portal', x: cursorX + 132, y: curY - 64, width: 36, height: 64, portalChannel: ch });
      // Impassable tall wall so portal is the intended warp
      elements.push({ id: nid('po_wall'), type: 'stone', x: cursorX + 210, y: curY - 190, width: 34, height: 220 });
      elements.push({ id: nid('po_g2'), type: 'grass', x: cursorX + 276, y: curY, width: 180, height: 180 });
      elements.push({ id: nid('po_out'), type: 'portal', x: cursorX + 306, y: curY - 64, width: 36, height: 64, portalChannel: ch });
      cursorX += 456;
    } else if (mech === 'cloud_bounce') {
      elements.push({ id: nid('cl1'), type: 'cloudpad', x: cursorX + 68, y: curY - 12, width: 88, height: 26 });
      elements.push({ id: nid('cl2'), type: 'cloudpad', x: cursorX + 218, y: curY - 54, width: 88, height: 26 });
      elements.push({ id: nid('cl_g'), type: 'grass', x: cursorX + 368, y: curY, width: 160, height: 180 });
      cursorX += 528;
    } else if (mech === 'sawblade_run') {
      const w = 310;
      elements.push({ id: nid('sb_g'), type: 'stone', x: cursorX + 52, y: curY, width: w, height: 180 });
      elements.push({
        id: nid('sb'),
        type: 'sawblade',
        x: cursorX + 190,
        y: curY - 22,
        width: 44,
        height: 44,
        moveAxis: 'horizontal',
        moveRange: 80,
        moveSpeed: 2.1,
      });
      elements.push({ id: nid('sb_p'), type: 'platform', x: cursorX + 152, y: curY - 82, width: 96, height: 20 });
      elements.push({ id: nid('sb_c'), type: 'coin', x: cursorX + 188, y: curY - 120, width: 24, height: 24 });
      cursorX += 52 + w;
    } else if (mech === 'gravity_flip') {
      // Paired gravity flip so the player flips to the ceiling bridge and safely flips right back
      elements.push({ id: nid('gf_g1'), type: 'stone', x: cursorX + 46, y: curY, width: 130, height: 180 });
      elements.push({ id: nid('gf_1'), type: 'gravityflip', x: cursorX + 116, y: curY - 38, width: 38, height: 38, flipDirection: 'up' });
      elements.push({ id: nid('gf_ceil'), type: 'stone', x: cursorX + 100, y: curY - 170, width: 250, height: 32 });
      elements.push({ id: nid('gf_2'), type: 'gravityflip', x: cursorX + 286, y: curY - 138, width: 38, height: 38, flipDirection: 'down' });
      elements.push({ id: nid('gf_g2'), type: 'grass', x: cursorX + 244, y: curY, width: 170, height: 180 });
      cursorX += 414;
    } else if (mech === 'bumper_hop') {
      elements.push({ id: nid('bo_g1'), type: 'grass', x: cursorX + 44, y: curY, width: 120, height: 180 });
      elements.push({ id: nid('bo'), type: 'bumperorb', x: cursorX + 224, y: curY - 36, width: 42, height: 42 });
      elements.push({ id: nid('bo_c'), type: 'coin', x: cursorX + 233, y: curY - 98, width: 24, height: 24 });
      elements.push({ id: nid('bo_g2'), type: 'grass', x: cursorX + 324, y: curY, width: 160, height: 180 });
      cursorX += 484;
    } else if (mech === 'slime_bounce') {
      elements.push({ id: nid('sl_1'), type: 'slime', x: cursorX + 54, y: curY, width: 120, height: 36 });
      elements.push({ id: nid('sl_p'), type: 'platform', x: cursorX + 234, y: curY - 36, width: 110, height: 22 });
      elements.push({ id: nid('sl_g'), type: 'grass', x: cursorX + 404, y: curY, width: 150, height: 180 });
      cursorX += 554;
    } else if (mech === 'switch_bridge') {
      elements.push({ id: nid('sw_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 150, height: 180 });
      elements.push({ id: nid('sw_btn'), type: 'switchblock', x: cursorX + 124, y: curY - 22, width: 36, height: 22, switchColor: 'red' });
      elements.push({ id: nid('sw_br'), type: 'bridgeblock', x: cursorX + 228, y: curY, width: 140, height: 24, switchColor: 'red', bridgeDefaultOpen: true });
      elements.push({ id: nid('sw_g2'), type: 'grass', x: cursorX + 402, y: curY, width: 160, height: 180 });
      cursorX += 562;
    } else if (mech === 'key_door') {
      elements.push({ id: nid('kd_g1'), type: 'stone', x: cursorX + 46, y: curY, width: 320, height: 180 });
      elements.push({ id: nid('kd_p'), type: 'platform', x: cursorX + 112, y: curY - 72, width: 92, height: 20 });
      elements.push({ id: nid('kd_key'), type: 'key', x: cursorX + 144, y: curY - 110, width: 28, height: 28, keyColor: 'gold' });
      elements.push({ id: nid('kd_roof'), type: 'stone', x: cursorX + 276, y: curY - 180, width: 64, height: 84 });
      elements.push({ id: nid('kd_door'), type: 'lockeddoor', x: cursorX + 292, y: curY - 96, width: 32, height: 96, keyColor: 'gold' });
      cursorX += 366;
    } else if (mech === 'turret_dodge') {
      elements.push({ id: nid('tu_g'), type: 'stone', x: cursorX + 52, y: curY, width: 320, height: 180 });
      elements.push({ id: nid('tu_plat'), type: 'platform', x: cursorX + 124, y: curY - 72, width: 100, height: 20 });
      elements.push({ id: nid('turret'), type: 'turret', x: cursorX + 300, y: curY - 34, width: 32, height: 34, fireIntervalMs: 1900 });
      cursorX += 372;
    } else if (mech === 'crate_step') {
      elements.push({ id: nid('cr_g'), type: 'grass', x: cursorX + 46, y: curY, width: 320, height: 180 });
      elements.push({ id: nid('crate'), type: 'crate', x: cursorX + 110, y: curY - 36, width: 36, height: 36 });
      elements.push({ id: nid('cr_wall'), type: 'wood', x: cursorX + 240, y: curY - 92, width: 42, height: 92 });
      cursorX += 366;
    } else if (mech === 'laser_gate') {
      elements.push({ id: nid('lg_g'), type: 'metal', x: cursorX + 48, y: curY, width: 280, height: 180 });
      elements.push({ id: nid('lg_top'), type: 'metal', x: cursorX + 168, y: curY - 150, width: 48, height: 32 });
      elements.push({ id: nid('laser'), type: 'laserbeam', x: cursorX + 174, y: curY - 118, width: 36, height: 118 });
      cursorX += 328;
    } else if (mech === 'trapdoor_run') {
      elements.push({ id: nid('td_g1'), type: 'stone', x: cursorX + 46, y: curY, width: 110, height: 180 });
      elements.push({ id: nid('td'), type: 'trapdoor', x: cursorX + 178, y: curY, width: 96, height: 22 });
      elements.push({ id: nid('td_g2'), type: 'grass', x: cursorX + 302, y: curY, width: 150, height: 180 });
      cursorX += 452;
    } else if (mech === 'pipe_crossing') {
      elements.push({ id: nid('gp_g1'), type: 'stone', x: cursorX + 46, y: curY, width: 110, height: 180 });
      elements.push({ id: nid('gp'), type: 'gravitypipe', x: cursorX + 164, y: curY, width: 140, height: 28 });
      elements.push({ id: nid('gp_g2'), type: 'grass', x: cursorX + 314, y: curY, width: 150, height: 180 });
      cursorX += 464;
    } else if (mech === 'dragon_egg') {
      elements.push({ id: nid('de_g'), type: 'grass', x: cursorX + 48, y: curY, width: 320, height: 180 });
      elements.push({ id: nid('de'), type: 'dragonegg', x: cursorX + 240, y: curY - 44, width: 38, height: 44, dragonHatchSec: 3.5, dragonBreath: 'rock' });
      elements.push({ id: nid('de_p'), type: 'platform', x: cursorX + 128, y: curY - 76, width: 96, height: 20 });
      cursorX += 368;
    } else {
      // spikeball_hill
      elements.push({ id: nid('sb_g1'), type: 'stone', x: cursorX + 48, y: curY, width: 320, height: 180 });
      elements.push({ id: nid('spikeball'), type: 'spikeball', x: cursorX + 200, y: curY - 30, width: 30, height: 30, patrolRange: 95 });
      elements.push({ id: nid('sb_plat'), type: 'platform', x: cursorX + 160, y: curY - 76, width: 96, height: 20 });
      cursorX += 368;
    }
  }

  // Boss Battle Finale every 10 levels (10, 20, ..., 100)
  if (isBossLevel) {
    const bossIndex = level / 10; // 1..10
    const arenaY = clampY(curY);
    elements.push({ id: nid('boss_cp_g'), type: 'grass', x: cursorX + 40, y: arenaY, width: 120, height: 200 });
    elements.push({ id: nid('boss_cp'), type: 'checkpoint', x: cursorX + 84, y: arenaY - 56, width: 32, height: 56 });
    cursorX += 160;

    // Enclosed Boss Arena with bounce platforms to make stomping dynamic and fun
    const arenaX = cursorX + 44;
    const arenaW = 480;
    elements.push({ id: nid('arena_floor'), type: 'stone', x: arenaX, y: arenaY, width: arenaW, height: 200 });
    elements.push({ id: nid('arena_left_step'), type: 'platform', x: arenaX + 44, y: arenaY - 74, width: 96, height: 20 });
    elements.push({ id: nid('arena_right_step'), type: 'platform', x: arenaX + arenaW - 140, y: arenaY - 74, width: 96, height: 20 });
    if (bossIndex >= 4) {
      elements.push({ id: nid('arena_mid_spring'), type: 'spring', x: arenaX + arenaW * 0.5 - 16, y: arenaY - 32, width: 32, height: 32 });
    }
    // Right boundary wall + treasure key locked door so beating the boss unlocks the finish!
    elements.push({ id: nid('arena_wall_top'), type: 'stone', x: arenaX + arenaW - 44, y: arenaY - 220, width: 44, height: 124 });
    elements.push({ id: nid('arena_boss_door'), type: 'lockeddoor', x: arenaX + arenaW - 38, y: arenaY - 96, width: 32, height: 96, keyColor: 'treasure' });

    const bossHp = 90 + (bossIndex - 1) * 20; // 90 HP (3 hits) on L10 up to 270 HP (9 hits) on L100
    elements.push({
      id: nid('boss'),
      type: 'boss',
      x: arenaX + arenaW * 0.54,
      y: arenaY - 64,
      width: 64,
      height: 64,
      bossHp,
      hasKey: true,
      chaseSpeed: 2.1 + Math.min(1.5, bossIndex * 0.14),
      fireIntervalMs: Math.max(1300, 2300 - bossIndex * 90),
      patrolRange: 170,
    });
    cursorX = arenaX + arenaW;
    curY = arenaY;
  }

  // Final Victory Goal Pad + Star Coin reward
  const goalX = cursorX + 48;
  elements.push({ id: nid('end_g'), type: 'grass', x: goalX, y: curY, width: 220, height: 200 });
  elements.push({ id: nid('starcoin'), type: 'starcoin', x: goalX + 48, y: curY - 46, width: 32, height: 32 });
  elements.push({ id: nid('flag'), type: 'flag', x: goalX + 128, y: curY - 80, width: 40, height: 80 });

  return elements;
}

const cachedLevels: GameMap[] = [];

export function getPaperWhiteLevels(): GameMap[] {
  if (cachedLevels.length === PAPERWHITE_TOTAL_LEVELS) {
    return cachedLevels;
  }
  cachedLevels.length = 0;
  for (let lvl = 1; lvl <= PAPERWHITE_TOTAL_LEVELS; lvl++) {
    const chapter = getChapterForLevel(lvl);
    const id = `PAPERWHITE-${String(lvl).padStart(3, '0')}`;
    const subtitle = LEVEL_SUBTITLES[lvl - 1] || `Sketch Stage ${lvl}`;
    const isBoss = lvl % 10 === 0;
    cachedLevels.push({
      id,
      title: `PaperWhite ${lvl}: ${subtitle}`,
      description: isBoss
        ? `Chapter ${chapter.chapter} Boss Battle (${chapter.bossName}) in monochrome pencil PaperWhite.`
        : `${chapter.title} · Stage ${lvl} of 100 in Cubio PaperWhite.`,
      authorName: 'Cubio',
      authorId: 'cubio_official',
      verified: true,
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: getDifficultyForLevel(lvl),
      theme: 'Paper',
      gameMode: 'classic',
      createdAt: '2026-12-06T00:00:00.000Z',
      elements: buildLevelElements(lvl),
    });
  }
  return cachedLevels;
}

export function getPaperWhiteMapByLevel(levelNum: number): GameMap | null {
  if (levelNum < 1 || levelNum > PAPERWHITE_TOTAL_LEVELS) return null;
  const levels = getPaperWhiteLevels();
  return levels[levelNum - 1] || null;
}
