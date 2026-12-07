import { DifficultyType, GameMap, LevelElement } from '../types';

export const NEWWORLD_TOTAL_LEVELS = 50;
const PROGRESS_STORAGE_KEY = 'cag_newworld_progress_v1';

export interface NewWorldProgress {
  clearedLevels: Record<number, { bestTimeMs: number; clearedAt: string }>;
}

export interface NewWorldChapterInfo {
  chapter: number;
  title: string;
  startLevel: number;
  endLevel: number;
  bossName: string;
  cutsceneTitle: string;
  cutsceneSubtitle: string;
}

export const NEWWORLD_CHAPTERS: NewWorldChapterInfo[] = [
  {
    chapter: 1,
    title: 'Spaceship Landing',
    startLevel: 1,
    endLevel: 10,
    bossName: 'Orbit Warden',
    cutsceneTitle: 'Chapter 1: Spaceship Landing',
    cutsceneSubtitle: 'Touchdown on the Pink and Purple ringed horizon. Defeat the Orbit Warden.',
  },
  {
    chapter: 2,
    title: 'Pink Nebula Drift',
    startLevel: 11,
    endLevel: 20,
    bossName: 'Nebula Serpent',
    cutsceneTitle: 'Chapter 2: Pink Nebula Drift',
    cutsceneSubtitle: 'Launch deeper into the star clouds where the Nebula Serpent prowls.',
  },
  {
    chapter: 3,
    title: 'Violet Ring Belt',
    startLevel: 21,
    endLevel: 30,
    bossName: 'Ring Sentinel',
    cutsceneTitle: 'Chapter 3: Violet Ring Belt',
    cutsceneSubtitle: 'Cross the shattered planetary rings guarded by the Ring Sentinel.',
  },
  {
    chapter: 4,
    title: 'Gravity Rift',
    startLevel: 31,
    endLevel: 40,
    bossName: 'Void Dragon Lord',
    cutsceneTitle: 'Chapter 4: Gravity Rift',
    cutsceneSubtitle: 'Flip gravity across cosmic anomalies and face the Void Dragon Lord.',
  },
  {
    chapter: 5,
    title: 'Galactic Citadel',
    startLevel: 41,
    endLevel: 50,
    bossName: 'Galactic Overlord',
    cutsceneTitle: 'Chapter 5: Galactic Citadel',
    cutsceneSubtitle: 'Ascend the citadel spire to confront the Galactic Overlord.',
  },
];

export function isNewWorldMapId(mapId?: string): boolean {
  return Boolean(mapId && /^NEWWORLD-\d{3}$/.test(mapId));
}

export function getNewWorldLevelNumber(mapId?: string): number | null {
  if (!mapId) return null;
  const match = mapId.match(/^NEWWORLD-(\d{3})$/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 1 && num <= NEWWORLD_TOTAL_LEVELS ? num : null;
}

export function getNewWorldChapterForLevel(level: number): NewWorldChapterInfo {
  const idx = Math.min(NEWWORLD_CHAPTERS.length - 1, Math.max(0, Math.floor((level - 1) / 10)));
  return NEWWORLD_CHAPTERS[idx];
}

export function getNewWorldProgress(): NewWorldProgress {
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

export function markNewWorldLevelCleared(levelNum: number, clearTimeMs: number): NewWorldProgress {
  const prev = getNewWorldProgress();
  const existing = prev.clearedLevels[levelNum];
  const bestTimeMs =
    existing && existing.bestTimeMs > 0
      ? Math.min(existing.bestTimeMs, Math.max(1, clearTimeMs))
      : Math.max(1, clearTimeMs);
  const next: NewWorldProgress = {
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
    window.dispatchEvent(new Event('cag_newworld_progress_updated'));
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

function getDifficultyForLevel(level: number): DifficultyType {
  if (level <= 10) return 'Easy';
  if (level <= 26) return 'Normal';
  if (level <= 42) return 'Hard';
  return 'Insane';
}

const NEWWORLD_SUBTITLES = [
  'Spaceship Landing',
  'Starlight Pads',
  'Pink Crater Leap',
  'Nebula Dash',
  'Cosmic Springs',
  'Orbiter Patrol',
  'Warp Ring Alpha',
  'Meteor Crossing',
  'Launchpad Ascent',
  'Boss: Orbit Warden',
  'Violet Clouds',
  'Dual Portals',
  'Nebula Boost',
  'Pink Star Bridge',
  'Space Flyer Gap',
  'Laser Horizon',
  'Crystal Step',
  'Bumper Galaxy',
  'Serpent Approach',
  'Boss: Nebula Serpent',
  'Ring Fragment',
  'Orbital Saws',
  'Violet Conveyor',
  'Switch Comet',
  'Hovering Spires',
  'Ring Ricochet',
  'Turret Outpost',
  'Star Coin Orbit',
  'Inner Ring Gate',
  'Boss: Ring Sentinel',
  'Gravity Flip I',
  'Upside-Down Void',
  'Black Hole Pull',
  'Pipe Starway',
  'Trapdoor Rift',
  'Void Dragon Egg',
  'Crumble Asteroids',
  'Ceiling Nebula',
  'Rift Gauntlet',
  'Boss: Void Dragon Lord',
  'Citadel Dock',
  'Prism Lasers',
  'Starlight Conveyors',
  'Gravity Dual',
  'Spikeball Orbit',
  'Citadel Keyworks',
  'Hyper Dash Rings',
  'Twin Void Dragons',
  'Throne Approach',
  'Finale: Galactic Overlord',
];

function buildSpaceshipDecor(nid: (p: string) => string, baseX: number, baseY: number): LevelElement[] {
  // Stylized docked rocket / spaceship right next to spawn on Level 1
  return [
    { id: nid('ship_pad'), type: 'metal', x: baseX, y: baseY, width: 150, height: 18, color: '#9333ea' },
    { id: nid('ship_thruster_l'), type: 'girder', x: baseX + 18, y: baseY - 26, width: 22, height: 26, color: '#db2777' },
    { id: nid('ship_thruster_r'), type: 'girder', x: baseX + 94, y: baseY - 26, width: 22, height: 26, color: '#db2777' },
    { id: nid('ship_hull'), type: 'metal', x: baseX + 34, y: baseY - 96, width: 66, height: 78, color: '#f472b6' },
    { id: nid('ship_nose'), type: 'platform', x: baseX + 46, y: baseY - 122, width: 42, height: 26, color: '#e879f9' },
    { id: nid('ship_window'), type: 'glassblock', x: baseX + 51, y: baseY - 76, width: 32, height: 32, color: '#38bdf8' },
    { id: nid('ship_label'), type: 'text', x: baseX + 10, y: baseY - 154, width: 140, height: 24, text: 'Spaceship Dock', color: '#f9a8d4', fontSize: 13 },
  ];
}

function buildNewWorldLevelElements(level: number): LevelElement[] {
  const rand = seededRandom(level * 12997 + 4099);
  const chapter = getNewWorldChapterForLevel(level).chapter;
  const isBossLevel = level % 10 === 0;
  const elements: LevelElement[] = [];
  let idCounter = 1;
  const nid = (prefix: string) => `nw_${level}_${prefix}_${idCounter++}`;

  const baseY = 440;
  let cursorX = 40;
  let curY = baseY;
  const clampY = (y: number) => Math.max(220, Math.min(490, y));

  // Start platform + spawn (Level 1 has full docked Spaceship!)
  const startW = level === 1 ? 340 : 240;
  elements.push({ id: nid('start_g'), type: 'grass', x: cursorX, y: curY, width: startW, height: 190 });
  if (level === 1) {
    elements.push(...buildSpaceshipDecor(nid, cursorX + 16, curY));
    elements.push({ id: 'spawn', type: 'spawn', x: cursorX + 178, y: curY - 40, width: 32, height: 32 });
    elements.push({
      id: nid('welcome_txt'),
      type: 'text',
      x: cursorX + 206,
      y: curY - 90,
      width: 120,
      height: 24,
      text: 'New World',
      color: '#f472b6',
      fontSize: 15,
    });
  } else {
    elements.push({ id: 'spawn', type: 'spawn', x: cursorX + 46, y: curY - 40, width: 32, height: 32 });
    elements.push({ id: nid('sign'), type: 'lantern', x: cursorX + 132, y: curY - 42, width: 26, height: 42 });
  }
  cursorX += startW;

  const chunkCount = isBossLevel ? 4 + Math.min(2, Math.floor(chapter / 2)) : 5 + Math.min(4, Math.floor(level / 10));

  type NWMechanic =
    | 'cosmos_gap'
    | 'dash_leap'
    | 'portal_jump'
    | 'cloud_bounce'
    | 'spring_cliff'
    | 'bumper_hop'
    | 'gravity_flip'
    | 'moving_h'
    | 'moving_v'
    | 'bounce_wall'
    | 'laser_gate'
    | 'sawblade_run'
    | 'blackhole_hop'
    | 'switch_bridge'
    | 'key_door'
    | 'turret_dodge'
    | 'conveyor_run'
    | 'dragon_egg'
    | 'spikeball_hill'
    | 'crumble_bridge';

  const poolForChapter = (chap: number): NWMechanic[] => {
    switch (chap) {
      case 1:
        return ['cosmos_gap', 'dash_leap', 'spring_cliff', 'cloud_bounce', 'moving_h'];
      case 2:
        return ['portal_jump', 'dash_leap', 'bumper_hop', 'moving_h', 'laser_gate', 'cloud_bounce'];
      case 3:
        return ['sawblade_run', 'bounce_wall', 'conveyor_run', 'moving_v', 'switch_bridge', 'turret_dodge'];
      case 4:
        return ['gravity_flip', 'blackhole_hop', 'dragon_egg', 'crumble_bridge', 'portal_jump', 'laser_gate'];
      default:
        return [
          'dash_leap',
          'gravity_flip',
          'sawblade_run',
          'laser_gate',
          'key_door',
          'dragon_egg',
          'spikeball_hill',
          'blackhole_hop',
        ];
    }
  };

  const pool = poolForChapter(chapter);
  const checkpointIdx = Math.floor(chunkCount / 2);

  for (let c = 0; c < chunkCount; c++) {
    const mech = c === 0 ? pool[level % pool.length] : pool[Math.floor(rand() * pool.length)];

    if (c === checkpointIdx && !isBossLevel) {
      elements.push({ id: nid('cp_g'), type: 'grass', x: cursorX + 44, y: curY, width: 120, height: 190 });
      elements.push({ id: nid('cp'), type: 'checkpoint', x: cursorX + 88, y: curY - 56, width: 32, height: 56 });
      cursorX += 164;
    }

    if (mech === 'cosmos_gap') {
      const gap = 86 + Math.floor(rand() * 28);
      const nextY = clampY(curY + (rand() > 0.5 ? -36 : 24));
      elements.push({ id: nid('c_coin'), type: 'coin', x: cursorX + gap * 0.5 - 12, y: Math.min(curY, nextY) - 54, width: 24, height: 24 });
      cursorX += gap;
      const landW = 190;
      elements.push({ id: nid('c_land'), type: 'grass', x: cursorX, y: nextY, width: landW, height: 200 });
      elements.push({ id: nid('c_p'), type: 'platform', x: cursorX + 48, y: nextY - 64, width: 88, height: 20 });
      elements.push({ id: nid('c_p_c'), type: 'coin', x: cursorX + 80, y: nextY - 98, width: 24, height: 24 });
      curY = nextY;
      cursorX += landW;
    } else if (mech === 'dash_leap') {
      elements.push({ id: nid('dr_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 120, height: 190 });
      elements.push({ id: nid('dr'), type: 'dashring', x: cursorX + 218, y: curY - 56, width: 42, height: 42, boostDir: 'right' });
      elements.push({ id: nid('dr_c'), type: 'coin', x: cursorX + 308, y: curY - 64, width: 24, height: 24 });
      elements.push({ id: nid('dr_g2'), type: 'grass', x: cursorX + 394, y: curY, width: 160, height: 190 });
      cursorX += 554;
    } else if (mech === 'portal_jump') {
      const ch = c % 2 === 0 ? 'A' : 'B';
      elements.push({ id: nid('po_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 140, height: 190 });
      elements.push({ id: nid('po_in'), type: 'portal', x: cursorX + 132, y: curY - 64, width: 36, height: 64, portalChannel: ch });
      elements.push({ id: nid('po_wall'), type: 'stone', x: cursorX + 210, y: curY - 190, width: 34, height: 220 });
      elements.push({ id: nid('po_g2'), type: 'grass', x: cursorX + 276, y: curY, width: 180, height: 190 });
      elements.push({ id: nid('po_out'), type: 'portal', x: cursorX + 306, y: curY - 64, width: 36, height: 64, portalChannel: ch });
      cursorX += 456;
    } else if (mech === 'cloud_bounce') {
      elements.push({ id: nid('cl1'), type: 'cloudpad', x: cursorX + 64, y: curY - 12, width: 92, height: 26 });
      elements.push({ id: nid('cl2'), type: 'cloudpad', x: cursorX + 214, y: curY - 56, width: 92, height: 26 });
      elements.push({ id: nid('cl_c'), type: 'coin', x: cursorX + 248, y: curY - 102, width: 24, height: 24 });
      elements.push({ id: nid('cl_g'), type: 'grass', x: cursorX + 366, y: curY, width: 160, height: 190 });
      cursorX += 526;
    } else if (mech === 'spring_cliff') {
      elements.push({ id: nid('sp_g'), type: 'stone', x: cursorX + 42, y: curY + 20, width: 120, height: 180 });
      elements.push({ id: nid('spring'), type: 'spring', x: cursorX + 86, y: curY - 12, width: 34, height: 32 });
      const highY = clampY(curY - 135);
      elements.push({ id: nid('sp_c'), type: 'coin', x: cursorX + 150, y: highY - 32, width: 24, height: 24 });
      elements.push({ id: nid('sp_land'), type: 'grass', x: cursorX + 220, y: highY, width: 180, height: 260 });
      curY = highY;
      cursorX += 400;
    } else if (mech === 'bumper_hop') {
      elements.push({ id: nid('bo_g1'), type: 'grass', x: cursorX + 44, y: curY, width: 120, height: 190 });
      elements.push({ id: nid('bo'), type: 'bumperorb', x: cursorX + 224, y: curY - 36, width: 42, height: 42 });
      elements.push({ id: nid('bo_c'), type: 'coin', x: cursorX + 233, y: curY - 98, width: 24, height: 24 });
      elements.push({ id: nid('bo_g2'), type: 'grass', x: cursorX + 324, y: curY, width: 160, height: 190 });
      cursorX += 484;
    } else if (mech === 'gravity_flip') {
      elements.push({ id: nid('gf_g1'), type: 'stone', x: cursorX + 46, y: curY, width: 130, height: 190 });
      elements.push({ id: nid('gf_1'), type: 'gravityflip', x: cursorX + 116, y: curY - 38, width: 38, height: 38, flipDirection: 'up' });
      elements.push({ id: nid('gf_ceil'), type: 'stone', x: cursorX + 100, y: curY - 170, width: 250, height: 32 });
      elements.push({ id: nid('gf_2'), type: 'gravityflip', x: cursorX + 286, y: curY - 138, width: 38, height: 38, flipDirection: 'down' });
      elements.push({ id: nid('gf_g2'), type: 'grass', x: cursorX + 244, y: curY, width: 170, height: 190 });
      cursorX += 414;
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
        moveSpeed: 1.8 + chapter * 0.14,
      });
      elements.push({ id: nid('mh_c'), type: 'coin', x: cursorX + 164, y: curY - 62, width: 24, height: 24 });
      elements.push({ id: nid('mh_g'), type: 'grass', x: cursorX + 324, y: curY, width: 160, height: 190 });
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
    } else if (mech === 'bounce_wall') {
      elements.push({ id: nid('bw_floor'), type: 'grass', x: cursorX + 48, y: curY, width: 180, height: 190 });
      elements.push({ id: nid('bw_wall'), type: 'bouncewall', x: cursorX + 196, y: curY - 110, width: 32, height: 110 });
      const topY = clampY(curY - 82);
      elements.push({ id: nid('bw_land'), type: 'platform', x: cursorX + 64, y: topY, width: 110, height: 22 });
      elements.push({ id: nid('bw_exit'), type: 'grass', x: cursorX + 276, y: topY + 12, width: 160, height: 220 });
      curY = topY + 12;
      cursorX += 436;
    } else if (mech === 'laser_gate') {
      elements.push({ id: nid('lg_g'), type: 'metal', x: cursorX + 48, y: curY, width: 280, height: 190 });
      elements.push({ id: nid('lg_top'), type: 'metal', x: cursorX + 168, y: curY - 150, width: 48, height: 32 });
      elements.push({ id: nid('laser'), type: 'laserbeam', x: cursorX + 174, y: curY - 118, width: 36, height: 118 });
      cursorX += 328;
    } else if (mech === 'sawblade_run') {
      const w = 310;
      elements.push({ id: nid('sb_g'), type: 'stone', x: cursorX + 52, y: curY, width: w, height: 190 });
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
    } else if (mech === 'blackhole_hop') {
      elements.push({ id: nid('bh_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 150, height: 190 });
      elements.push({ id: nid('bh'), type: 'blackhole', x: cursorX + 232, y: curY - 112, width: 44, height: 44, blackHoleRadius: 120, blackHoleStrength: 3.8 });
      elements.push({ id: nid('bh_p'), type: 'platform', x: cursorX + 210, y: curY - 22, width: 96, height: 20 });
      elements.push({ id: nid('bh_g2'), type: 'grass', x: cursorX + 352, y: curY, width: 160, height: 190 });
      cursorX += 512;
    } else if (mech === 'switch_bridge') {
      elements.push({ id: nid('sw_g1'), type: 'grass', x: cursorX + 48, y: curY, width: 150, height: 190 });
      elements.push({ id: nid('sw_btn'), type: 'switchblock', x: cursorX + 124, y: curY - 22, width: 36, height: 22, switchColor: 'red' });
      elements.push({ id: nid('sw_br'), type: 'bridgeblock', x: cursorX + 228, y: curY, width: 140, height: 24, switchColor: 'red', bridgeDefaultOpen: true });
      elements.push({ id: nid('sw_g2'), type: 'grass', x: cursorX + 402, y: curY, width: 160, height: 190 });
      cursorX += 562;
    } else if (mech === 'key_door') {
      elements.push({ id: nid('kd_g1'), type: 'stone', x: cursorX + 46, y: curY, width: 320, height: 190 });
      elements.push({ id: nid('kd_p'), type: 'platform', x: cursorX + 112, y: curY - 72, width: 92, height: 20 });
      elements.push({ id: nid('kd_key'), type: 'key', x: cursorX + 144, y: curY - 110, width: 28, height: 28, keyColor: 'gold' });
      elements.push({ id: nid('kd_roof'), type: 'stone', x: cursorX + 276, y: curY - 180, width: 64, height: 84 });
      elements.push({ id: nid('kd_door'), type: 'lockeddoor', x: cursorX + 292, y: curY - 96, width: 32, height: 96, keyColor: 'gold' });
      cursorX += 366;
    } else if (mech === 'turret_dodge') {
      elements.push({ id: nid('tu_g'), type: 'stone', x: cursorX + 52, y: curY, width: 320, height: 190 });
      elements.push({ id: nid('tu_plat'), type: 'platform', x: cursorX + 124, y: curY - 72, width: 100, height: 20 });
      elements.push({ id: nid('turret'), type: 'turret', x: cursorX + 300, y: curY - 34, width: 32, height: 34, fireIntervalMs: 1850 });
      cursorX += 372;
    } else if (mech === 'conveyor_run') {
      elements.push({ id: nid('conv1'), type: 'conveyor', x: cursorX + 54, y: curY, width: 180, height: 28, boostDir: rand() > 0.45 ? 'right' : 'left' });
      elements.push({ id: nid('conv_c'), type: 'coin', x: cursorX + 132, y: curY - 48, width: 24, height: 24 });
      elements.push({ id: nid('conv_g'), type: 'grass', x: cursorX + 294, y: curY, width: 160, height: 190 });
      cursorX += 454;
    } else if (mech === 'dragon_egg') {
      elements.push({ id: nid('de_g'), type: 'grass', x: cursorX + 48, y: curY, width: 320, height: 190 });
      elements.push({ id: nid('de'), type: 'dragonegg', x: cursorX + 240, y: curY - 44, width: 38, height: 44, dragonHatchSec: 3.4, dragonBreath: 'fire' });
      elements.push({ id: nid('de_p'), type: 'platform', x: cursorX + 128, y: curY - 76, width: 96, height: 20 });
      cursorX += 368;
    } else if (mech === 'spikeball_hill') {
      elements.push({ id: nid('sb_g1'), type: 'stone', x: cursorX + 48, y: curY, width: 320, height: 190 });
      elements.push({ id: nid('spikeball'), type: 'spikeball', x: cursorX + 200, y: curY - 30, width: 30, height: 30, patrolRange: 95 });
      elements.push({ id: nid('sb_plat'), type: 'platform', x: cursorX + 160, y: curY - 76, width: 96, height: 20 });
      cursorX += 368;
    } else {
      // crumble_bridge
      elements.push({ id: nid('cr_1'), type: 'crumble', x: cursorX + 64, y: curY - 8, width: 84, height: 22 });
      elements.push({ id: nid('cr_2'), type: 'crumble', x: cursorX + 204, y: curY - 24, width: 84, height: 22 });
      elements.push({ id: nid('cr_3'), type: 'crumble', x: cursorX + 344, y: curY - 12, width: 84, height: 22 });
      elements.push({ id: nid('cr_g'), type: 'grass', x: cursorX + 488, y: curY, width: 150, height: 190 });
      cursorX += 638;
    }
  }

  // Boss Battle Finale every 10 levels (10, 20, 30, 40, 50)
  if (isBossLevel) {
    const bossIndex = level / 10; // 1..5
    const arenaY = clampY(curY);
    elements.push({ id: nid('boss_cp_g'), type: 'grass', x: cursorX + 40, y: arenaY, width: 120, height: 200 });
    elements.push({ id: nid('boss_cp'), type: 'checkpoint', x: cursorX + 84, y: arenaY - 56, width: 32, height: 56 });
    cursorX += 160;

    const arenaX = cursorX + 44;
    const arenaW = 490;
    elements.push({ id: nid('arena_floor'), type: 'stone', x: arenaX, y: arenaY, width: arenaW, height: 200 });
    elements.push({ id: nid('arena_left_step'), type: 'platform', x: arenaX + 44, y: arenaY - 74, width: 96, height: 20 });
    elements.push({ id: nid('arena_right_step'), type: 'platform', x: arenaX + arenaW - 140, y: arenaY - 74, width: 96, height: 20 });
    if (bossIndex >= 2) {
      elements.push({ id: nid('arena_mid_spring'), type: 'spring', x: arenaX + arenaW * 0.5 - 16, y: arenaY - 32, width: 32, height: 32 });
    }
    elements.push({ id: nid('arena_wall_top'), type: 'stone', x: arenaX + arenaW - 44, y: arenaY - 220, width: 44, height: 124 });
    elements.push({ id: nid('arena_boss_door'), type: 'lockeddoor', x: arenaX + arenaW - 38, y: arenaY - 96, width: 32, height: 96, keyColor: 'treasure' });

    const bossHp = 100 + (bossIndex - 1) * 35; // 100 HP on L10 up to 240 HP on L50
    elements.push({
      id: nid('boss'),
      type: 'boss',
      x: arenaX + arenaW * 0.54,
      y: arenaY - 64,
      width: 64,
      height: 64,
      bossHp,
      hasKey: true,
      chaseSpeed: 2.2 + Math.min(1.4, bossIndex * 0.25),
      fireIntervalMs: Math.max(1250, 2150 - bossIndex * 160),
      patrolRange: 175,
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

const cachedNewWorldLevels: GameMap[] = [];

export function getNewWorldLevels(): GameMap[] {
  if (cachedNewWorldLevels.length === NEWWORLD_TOTAL_LEVELS) {
    return cachedNewWorldLevels;
  }
  cachedNewWorldLevels.length = 0;
  for (let lvl = 1; lvl <= NEWWORLD_TOTAL_LEVELS; lvl++) {
    const chapter = getNewWorldChapterForLevel(lvl);
    const id = `NEWWORLD-${String(lvl).padStart(3, '0')}`;
    const subtitle = NEWWORLD_SUBTITLES[lvl - 1] || `Sector ${lvl}`;
    const isBoss = lvl % 10 === 0;
    cachedNewWorldLevels.push({
      id,
      title: `New World ${lvl}: ${subtitle}`,
      description: isBoss
        ? `Chapter ${chapter.chapter} Boss Battle (${chapter.bossName}) in the Pink & Purple New World.`
        : `${chapter.title} · Stage ${lvl} of 50 in Cubio New World.`,
      authorName: 'Cubio',
      authorId: 'cubio_official',
      verified: true,
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: getDifficultyForLevel(lvl),
      theme: 'New World',
      gameMode: 'classic',
      createdAt: '2026-12-07T00:00:00.000Z',
      elements: buildNewWorldLevelElements(lvl),
    });
  }
  return cachedNewWorldLevels;
}

export function getNewWorldMapByLevel(levelNum: number): GameMap | null {
  if (levelNum < 1 || levelNum > NEWWORLD_TOTAL_LEVELS) return null;
  const levels = getNewWorldLevels();
  return levels[levelNum - 1] || null;
}
