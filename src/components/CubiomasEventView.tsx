import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Coffee,
  Compass,
  Crown,
  Flame,
  Gift,
  Home,
  MessageCircle,
  PawPrint,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { AvatarConfig } from '../types';
import { AvatarHatSvg, AvatarRenderer } from './AvatarRenderer';
import { drawCharacterAvatar } from './GameCanvas';
import { Cubiomas2026Tag } from './OfficialTag';
import { PetVisual } from './PetVisual';
import { CUBIO_DEFAULT_AVATAR, fetchCubioAvatar } from '../services/cubioService';
import {
  claimCubiomas2026Rewards,
  hasCompletedCubiomas2026,
} from '../services/cubiomasService';
import { sounds } from '../services/sound';

interface CubiomasEventViewProps {
  avatar: AvatarConfig;
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onBack: () => void;
}

type EventPhase = 'showcase' | 'playing';
type QuestStage = 'talk_start' | 'active_missions' | 'return_clause' | 'completed';
type FocusedMission = 'presents' | 'lanterns' | 'cocoa';

interface VillageHouse {
  id: string;
  name: string;
  cx: number;
  cy: number;
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  wallColor: string;
  wallShade: string;
  roofColor: string;
  trimColor: string;
  doorColor: string;
  awningStripe?: string;
  delivered: boolean;
}

interface VillagePresent {
  id: string;
  x: number;
  y: number;
  boxColor: string;
  ribbonColor: string;
  collected: boolean;
}

interface VillageLantern {
  id: string;
  label: string;
  x: number;
  y: number;
  lit: boolean;
}

interface VillageCocoaPickup {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

interface VillageHelperNpc {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  hat: AvatarConfig['hat'];
  color: string;
  coatColor: string;
  receivedCocoa: boolean;
  greeting: string;
}

interface VillageTree {
  id: string;
  x: number;
  y: number;
  scale: number;
  hasLights: boolean;
}

interface VillageSnowman {
  x: number;
  y: number;
  scarfColor: string;
  hatColor: string;
}

interface VillageCandyCane {
  x: number;
  y: number;
}

interface VillageStall {
  x: number;
  y: number;
  title: string;
  awningA: string;
  awningB: string;
}

interface VillageFirePit {
  x: number;
  y: number;
}

interface VillageBench {
  x: number;
  y: number;
}

interface VillageSnowMound {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

interface SnowParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FootprintDot {
  x: number;
  y: number;
  alpha: number;
}

interface SmokePuff {
  x: number;
  y: number;
  r: number;
  alpha: number;
  vy: number;
  vx: number;
}

const WORLD_HALF_W = 1120;
const WORLD_HALF_H = 860;
// Slightly tilted top-down perspective compression on ground Y axis
const TILT_Y = 0.78;
const CLAUSE_POS = { x: 0, y: -195 };

function getBrookCenterY(x: number): number {
  return 165 + Math.sin(x * 0.0045) * 28;
}

function createInitialHouses(): VillageHouse[] {
  return [
    {
      id: 'house_pinecrest',
      name: 'Pinecrest Cottage',
      cx: -510,
      cy: -355,
      width: 158,
      depth: 102,
      wallHeight: 56,
      roofHeight: 46,
      wallColor: '#c2855a',
      wallShade: '#9a623c',
      roofColor: '#991b1b',
      trimColor: '#fef3c7',
      doorColor: '#15803d',
      delivered: false,
    },
    {
      id: 'house_workshop',
      name: 'North Toy Workshop',
      cx: -25,
      cy: -515,
      width: 194,
      depth: 112,
      wallHeight: 62,
      roofHeight: 50,
      wallColor: '#dc2626',
      wallShade: '#991b1b',
      roofColor: '#166534',
      trimColor: '#fef08a',
      doorColor: '#b45309',
      awningStripe: '#f8fafc',
      delivered: false,
    },
    {
      id: 'house_frostbrook',
      name: 'Frostbrook Manor',
      cx: 515,
      cy: -345,
      width: 170,
      depth: 108,
      wallHeight: 60,
      roofHeight: 48,
      wallColor: '#64748b',
      wallShade: '#475569',
      roofColor: '#0369a1',
      trimColor: '#e0f2fe',
      doorColor: '#b91c1c',
      delivered: false,
    },
    {
      id: 'house_bakery',
      name: 'Gingerbread Bakery',
      cx: -735,
      cy: -25,
      width: 168,
      depth: 106,
      wallHeight: 58,
      roofHeight: 48,
      wallColor: '#b45309',
      wallShade: '#78350f',
      roofColor: '#e11d48',
      trimColor: '#fef9c3',
      doorColor: '#7c2d12',
      awningStripe: '#fb7185',
      delivered: false,
    },
    {
      id: 'house_peppermint',
      name: 'Peppermint Villa',
      cx: 735,
      cy: -15,
      width: 166,
      depth: 104,
      wallHeight: 58,
      roofHeight: 47,
      wallColor: '#f1f5f9',
      wallShade: '#cbd5e1',
      roofColor: '#be123c',
      trimColor: '#fda4af',
      doorColor: '#15803d',
      awningStripe: '#ef4444',
      delivered: false,
    },
    {
      id: 'house_maplehearth',
      name: 'Maple Hearth Cabin',
      cx: -555,
      cy: 385,
      width: 162,
      depth: 104,
      wallHeight: 56,
      roofHeight: 46,
      wallColor: '#a16207',
      wallShade: '#713f12',
      roofColor: '#166534',
      trimColor: '#fde68a',
      doorColor: '#991b1b',
      delivered: false,
    },
    {
      id: 'house_starlight',
      name: 'Starlight Lodge',
      cx: 555,
      cy: 390,
      width: 166,
      depth: 106,
      wallHeight: 58,
      roofHeight: 47,
      wallColor: '#3f6212',
      wallShade: '#365314',
      roofColor: '#0f766e',
      trimColor: '#fef9c3',
      doorColor: '#b45309',
      delivered: false,
    },
    {
      id: 'house_aurora',
      name: 'Aurora Overlook',
      cx: -235,
      cy: 585,
      width: 164,
      depth: 102,
      wallHeight: 58,
      roofHeight: 46,
      wallColor: '#475569',
      wallShade: '#334155',
      roofColor: '#0284c7',
      trimColor: '#bae6fd',
      doorColor: '#d97706',
      delivered: false,
    },
    {
      id: 'house_hollybell',
      name: 'Hollybell Home',
      cx: 240,
      cy: 585,
      width: 170,
      depth: 104,
      wallHeight: 60,
      roofHeight: 48,
      wallColor: '#e2e8f0',
      wallShade: '#cbd5e1',
      roofColor: '#b91c1c',
      trimColor: '#fef08a',
      doorColor: '#16a34a',
      delivered: false,
    },
  ];
}

function createInitialPresents(): VillagePresent[] {
  return [
    { id: 'gift_1', x: -315, y: -445, boxColor: '#ef4444', ribbonColor: '#fde047', collected: false },
    { id: 'gift_2', x: 255, y: -485, boxColor: '#10b981', ribbonColor: '#fef08a', collected: false },
    { id: 'gift_3', x: -890, y: -180, boxColor: '#0284c7', ribbonColor: '#f8fafc', collected: false },
    { id: 'gift_4', x: 905, y: -155, boxColor: '#a855f7', ribbonColor: '#fde047', collected: false },
    { id: 'gift_5', x: -790, y: 270, boxColor: '#f59e0b', ribbonColor: '#dc2626', collected: false },
    { id: 'gift_6', x: 865, y: 280, boxColor: '#ec4899', ribbonColor: '#fef08a', collected: false },
    { id: 'gift_7', x: -410, y: 615, boxColor: '#06b6d4', ribbonColor: '#f8fafc', collected: false },
    { id: 'gift_8', x: 430, y: 625, boxColor: '#84cc16', ribbonColor: '#ffffff', collected: false },
    { id: 'gift_9', x: 0, y: 425, boxColor: '#e11d48', ribbonColor: '#fde047', collected: false },
  ];
}

function createInitialLanterns(): VillageLantern[] {
  return [
    { id: 'l1', label: 'Square West Lamp', x: -135, y: -110, lit: false },
    { id: 'l2', label: 'Square East Lamp', x: 135, y: -110, lit: false },
    { id: 'l3', label: 'Workshop Path Lamp', x: -245, y: -335, lit: false },
    { id: 'l4', label: 'Manor Path Lamp', x: 295, y: -315, lit: false },
    { id: 'l5', label: 'West Bridge Lamp', x: -335, y: 115, lit: false },
    { id: 'l6', label: 'East Bridge Lamp', x: 335, y: 115, lit: false },
    { id: 'l7', label: 'Bakery Plaza Lamp', x: -515, y: 75, lit: false },
    { id: 'l8', label: 'South Square Lamp', x: 0, y: 365, lit: false },
  ];
}

function createInitialCocoa(): VillageCocoaPickup[] {
  return [
    { id: 'cocoa_1', x: -315, y: 12, collected: false },
    { id: 'cocoa_2', x: -610, y: 85, collected: false },
    { id: 'cocoa_3', x: 475, y: -120, collected: false },
    { id: 'cocoa_4', x: 185, y: 315, collected: false },
  ];
}

function createInitialNpcs(): VillageHelperNpc[] {
  return [
    {
      id: 'npc_clause',
      name: 'Cubio Clause',
      role: 'Village Mayor',
      x: CLAUSE_POS.x,
      y: CLAUSE_POS.y,
      hat: 'santa',
      color: '#ff902b',
      coatColor: '#dc2626',
      receivedCocoa: false,
      greeting:
        'Snowfall Village grew bigger this year! Keep warming lanterns lit, deliver presents to all 9 houses, and share warm cocoa with our helpers.',
    },
    {
      id: 'npc_pip',
      name: 'Elf Pip',
      role: 'Toy Tinkerer',
      x: 205,
      y: -355,
      hat: 'elf',
      color: '#34d399',
      coatColor: '#15803d',
      receivedCocoa: false,
      greeting:
        'We built the North Toy Workshop and the new Peppermint Villa out east! If you spot a warm cocoa mug near the stalls, I could sure use one.',
    },
    {
      id: 'npc_frost',
      name: 'Baker Frost',
      role: 'Bakery Host',
      x: -380,
      y: -35,
      hat: 'chefhat',
      color: '#38bdf8',
      coatColor: '#e11d48',
      receivedCocoa: false,
      greeting:
        'Fresh spiced cocoa mugs are cooling along the village stalls and frozen pond! Deliver a warm mug to each helper and drop a gift on Gingerbread Bakery porch.',
    },
    {
      id: 'npc_mallow',
      name: 'Keeper Mallow',
      role: 'Lantern Tender',
      x: 0,
      y: 255,
      hat: 'winterbeanie',
      color: '#a78bfa',
      coatColor: '#0369a1',
      receivedCocoa: false,
      greeting:
        'The blizzard blew out all 8 street lanterns across North Square and the bridges. Walk up beside each frosty post to relight the village!',
    },
  ];
}

const VILLAGE_TREES: VillageTree[] = [
  { id: 't_plaza_l', x: -165, y: -255, scale: 1.4, hasLights: true },
  { id: 't_plaza_r', x: 165, y: -255, scale: 1.35, hasLights: true },
  { id: 't1', x: -940, y: -640, scale: 1.2, hasLights: false },
  { id: 't2', x: -780, y: -560, scale: 1.0, hasLights: true },
  { id: 't3', x: -345, y: -650, scale: 1.15, hasLights: false },
  { id: 't4', x: 255, y: -645, scale: 1.25, hasLights: true },
  { id: 't5', x: 760, y: -575, scale: 1.1, hasLights: false },
  { id: 't6', x: 960, y: -490, scale: 1.2, hasLights: true },
  { id: 't7', x: 970, y: -195, scale: 1.0, hasLights: false },
  { id: 't8', x: -975, y: -225, scale: 1.05, hasLights: false },
  { id: 't9', x: -965, y: 235, scale: 1.2, hasLights: true },
  { id: 't10', x: 965, y: 245, scale: 1.15, hasLights: false },
  { id: 't11', x: -890, y: 620, scale: 1.25, hasLights: true },
  { id: 't12', x: -495, y: 690, scale: 1.0, hasLights: false },
  { id: 't13', x: 0, y: 715, scale: 1.3, hasLights: true },
  { id: 't14', x: 510, y: 690, scale: 1.05, hasLights: false },
  { id: 't15', x: 895, y: 625, scale: 1.2, hasLights: true },
  { id: 't16', x: -535, y: 45, scale: 0.95, hasLights: true },
  { id: 't17', x: 525, y: 60, scale: 0.95, hasLights: false },
  { id: 't18', x: -120, y: 405, scale: 0.9, hasLights: true },
  { id: 't19', x: 120, y: 405, scale: 0.9, hasLights: true },
  { id: 't20', x: -755, y: -375, scale: 1.05, hasLights: false },
  { id: 't21', x: 775, y: -365, scale: 1.05, hasLights: true },
];

const VILLAGE_SNOWMEN: VillageSnowman[] = [
  { x: -115, y: -155, scarfColor: '#ef4444', hatColor: '#1e293b' },
  { x: 118, y: -155, scarfColor: '#0284c7', hatColor: '#991b1b' },
  { x: -645, y: -110, scarfColor: '#16a34a', hatColor: '#1e293b' },
  { x: 645, y: -105, scarfColor: '#f59e0b', hatColor: '#0369a1' },
  { x: -375, y: 485, scarfColor: '#ec4899', hatColor: '#1e293b' },
  { x: 380, y: 490, scarfColor: '#06b6d4', hatColor: '#7c2d12' },
];

const VILLAGE_CANDY_CANES: VillageCandyCane[] = [
  { x: -140, y: -360 },
  { x: 110, y: -360 },
  { x: -575, y: 10 },
  { x: 585, y: 10 },
  { x: -325, y: 205 },
  { x: -205, y: 205 },
  { x: 205, y: 205 },
  { x: 325, y: 205 },
  { x: -155, y: 545 },
  { x: 155, y: 545 },
];

const VILLAGE_STALLS: VillageStall[] = [
  { x: -315, y: -55, title: 'Warm Cocoa Stall', awningA: '#dc2626', awningB: '#f8fafc' },
  { x: 235, y: -425, title: 'Toy Packing Booth', awningA: '#16a34a', awningB: '#fef08a' },
  { x: -295, y: 315, title: 'Spiced Cider Cart', awningA: '#0284c7', awningB: '#f8fafc' },
];

const VILLAGE_FIREPITS: VillageFirePit[] = [
  { x: -165, y: 295 },
  { x: 165, y: 295 },
];

const VILLAGE_BENCHES: VillageBench[] = [
  { x: 0, y: -15 },
  { x: 245, y: -15 },
  { x: -460, y: 270 },
  { x: 460, y: 270 },
];

const SNOW_MOUNDS: VillageSnowMound[] = [
  { x: -255, y: -545, rx: 75, ry: 30 },
  { x: 245, y: -545, rx: 72, ry: 28 },
  { x: -835, y: -155, rx: 64, ry: 26 },
  { x: 845, y: -145, rx: 68, ry: 26 },
  { x: -790, y: 325, rx: 62, ry: 25 },
  { x: 810, y: 335, rx: 64, ry: 25 },
  { x: -420, y: 660, rx: 65, ry: 26 },
  { x: 420, y: 660, rx: 65, ry: 26 },
];

export const CubiomasEventView: React.FC<CubiomasEventViewProps> = ({
  avatar,
  onUpdateAvatar,
  onBack,
}) => {
  const [phase, setPhase] = useState<EventPhase>('showcase');
  const [showcaseReady, setShowcaseReady] = useState(false);
  const [cubioAvatar, setCubioAvatar] = useState<AvatarConfig>(CUBIO_DEFAULT_AVATAR);
  const [alreadyCompletedBefore, setAlreadyCompletedBefore] = useState<boolean>(() =>
    hasCompletedCubiomas2026()
  );

  // Missions & Dialogue UI states
  const [questStage, setQuestStage] = useState<QuestStage>('talk_start');
  const [focusedMission, setFocusedMission] = useState<FocusedMission>('presents');
  const [collectedCount, setCollectedCount] = useState(0);
  const [deliveredCount, setDeliveredCount] = useState(0);
  const [carryingCount, setCarryingCount] = useState(0);
  const [lanternsLitCount, setLanternsLitCount] = useState(0);
  const [cocoaCollectedCount, setCocoaCollectedCount] = useState(0);
  const [cocoaDeliveredCount, setCocoaDeliveredCount] = useState(0);
  const [carryingCocoaCount, setCarryingCocoaCount] = useState(0);

  const [dialogueSpeaker, setDialogueSpeaker] = useState<{
    name: string;
    role: string;
    hat: AvatarConfig['hat'];
    color: string;
    body: string;
    kind: 'clause_intro' | 'clause_progress' | 'clause_complete' | 'helper_chat';
  } | null>(null);

  const [rewardBannerOpen, setRewardBannerOpen] = useState(false);
  const [promptHint, setPromptHint] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [showDpad, setShowDpad] = useState(false);
  const [hatEquippedNotice, setHatEquippedNotice] = useState(false);

  const showcaseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Simulation refs for 60fps loop
  const playerRef = useRef({
    x: 0,
    y: -60,
    vx: 0,
    vy: 0,
    facing: 'right' as 'left' | 'right',
    walkPhase: 0,
    targetX: null as number | null,
    targetY: null as number | null,
  });
  const housesRef = useRef<VillageHouse[]>(createInitialHouses());
  const presentsRef = useRef<VillagePresent[]>(createInitialPresents());
  const lanternsRef = useRef<VillageLantern[]>(createInitialLanterns());
  const cocoaRef = useRef<VillageCocoaPickup[]>(createInitialCocoa());
  const npcsRef = useRef<VillageHelperNpc[]>(createInitialNpcs());

  const questStageRef = useRef<QuestStage>('talk_start');
  const focusedMissionRef = useRef<FocusedMission>('presents');
  const dialogueOpenRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const dpadDirRef = useRef({ dx: 0, dy: 0 });
  const cameraRef = useRef({ x: 0, y: -60 });
  const burstsRef = useRef<BurstParticle[]>([]);
  const footprintsRef = useRef<FootprintDot[]>([]);
  const smokeRef = useRef<SmokePuff[]>([]);
  const lastStepSpawnRef = useRef(0);
  const lastSmokeSpawnRef = useRef(0);
  const cubioAvatarRef = useRef<AvatarConfig>(CUBIO_DEFAULT_AVATAR);

  useEffect(() => {
    cubioAvatarRef.current = cubioAvatar;
  }, [cubioAvatar]);

  useEffect(() => {
    dialogueOpenRef.current = Boolean(dialogueSpeaker);
  }, [dialogueSpeaker]);

  useEffect(() => {
    questStageRef.current = questStage;
  }, [questStage]);

  useEffect(() => {
    focusedMissionRef.current = focusedMission;
  }, [focusedMission]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setShowcaseReady(true);
    });
    fetchCubioAvatar().then((av) => setCubioAvatar(av)).catch(() => {});
    return () => cancelAnimationFrame(id);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
  }, []);

  useEffect(() => {
    if (!toastText) return;
    const t = setTimeout(() => setToastText(null), 3200);
    return () => clearTimeout(t);
  }, [toastText]);

  const spawnBurst = useCallback(
    (x: number, y: number, colorA: string, colorB: string, count = 24) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 45 + Math.random() * 145;
        burstsRef.current.push({
          x,
          y,
          z: 14 + Math.random() * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65,
          vz: 70 + Math.random() * 130,
          color: i % 2 === 0 ? colorA : colorB,
          size: 3 + Math.random() * 3.5,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.55,
        });
      }
    },
    []
  );

  const syncQuestCounts = useCallback(() => {
    const pCol = presentsRef.current.filter((p) => p.collected).length;
    const pDel = housesRef.current.filter((h) => h.delivered).length;
    const lLit = lanternsRef.current.filter((l) => l.lit).length;
    const cCol = cocoaRef.current.filter((c) => c.collected).length;
    const cDel = npcsRef.current.filter((n) => n.receivedCocoa).length;

    setCollectedCount(pCol);
    setDeliveredCount(pDel);
    setCarryingCount(Math.max(0, pCol - pDel));
    setLanternsLitCount(lLit);
    setCocoaCollectedCount(cCol);
    setCocoaDeliveredCount(cDel);
    setCarryingCocoaCount(Math.max(0, cCol - cDel));

    // Automatically advance focused compass target if current mission wraps up
    if (
      focusedMissionRef.current === 'presents' &&
      pDel >= housesRef.current.length
    ) {
      if (lLit < lanternsRef.current.length) setFocusedMission('lanterns');
      else if (cDel < npcsRef.current.length) setFocusedMission('cocoa');
    } else if (
      focusedMissionRef.current === 'lanterns' &&
      lLit >= lanternsRef.current.length
    ) {
      if (pDel < housesRef.current.length) setFocusedMission('presents');
      else if (cDel < npcsRef.current.length) setFocusedMission('cocoa');
    } else if (
      focusedMissionRef.current === 'cocoa' &&
      cDel >= npcsRef.current.length
    ) {
      if (pDel < housesRef.current.length) setFocusedMission('presents');
      else if (lLit < lanternsRef.current.length) setFocusedMission('lanterns');
    }

    if (
      questStageRef.current === 'active_missions' &&
      pDel >= housesRef.current.length &&
      lLit >= lanternsRef.current.length &&
      cDel >= npcsRef.current.length
    ) {
      questStageRef.current = 'return_clause';
      setQuestStage('return_clause');
      showToast('All 3 village missions finished! Return to Cubio Clause.');
    }
  }, [showToast]);

  const finishQuestAndGrantRewards = useCallback(async () => {
    questStageRef.current = 'completed';
    setQuestStage('completed');
    setDialogueSpeaker({
      name: 'Cubio Clause',
      role: 'Village Mayor',
      hat: 'santa',
      color: cubioAvatarRef.current.color,
      body:
        'Splendid work! All 9 houses have gifts, every lantern shines warm, and our helpers are cozy with spiced cocoa. Accept your Cubiofest 2026 rewards!',
      kind: 'clause_complete',
    });
    sounds.playVictory();
    spawnBurst(CLAUSE_POS.x, CLAUSE_POS.y, '#fde047', '#38bdf8', 42);
    spawnBurst(playerRef.current.x, playerRef.current.y, '#f43f5e', '#ffffff', 28);
    await claimCubiomas2026Rewards();
    setAlreadyCompletedBefore(true);
    setRewardBannerOpen(true);
  }, [spawnBurst]);

  const resetVillageQuest = useCallback(() => {
    housesRef.current = createInitialHouses();
    presentsRef.current = createInitialPresents();
    lanternsRef.current = createInitialLanterns();
    cocoaRef.current = createInitialCocoa();
    npcsRef.current = createInitialNpcs();
    playerRef.current = {
      x: 0,
      y: -60,
      vx: 0,
      vy: 0,
      facing: 'right',
      walkPhase: 0,
      targetX: null,
      targetY: null,
    };
    cameraRef.current = { x: 0, y: -60 };
    burstsRef.current = [];
    footprintsRef.current = [];
    questStageRef.current = 'talk_start';
    setQuestStage('talk_start');
    setFocusedMission('presents');
    setDialogueSpeaker(null);
    setRewardBannerOpen(false);
    setCollectedCount(0);
    setDeliveredCount(0);
    setCarryingCount(0);
    setLanternsLitCount(0);
    setCocoaCollectedCount(0);
    setCocoaDeliveredCount(0);
    setCarryingCocoaCount(0);
    setPromptHint(null);
  }, []);

  const triggerNearbyInteraction = useCallback(() => {
    const p = playerRef.current;

    if (dialogueSpeaker) {
      sounds.playClick();
      if (dialogueSpeaker.kind === 'clause_intro') {
        setDialogueSpeaker(null);
        if (questStageRef.current === 'talk_start') {
          questStageRef.current = 'active_missions';
          setQuestStage('active_missions');
          showToast('3 Village Missions started! Check your Missions panel.');
        }
      } else {
        setDialogueSpeaker(null);
      }
      return;
    }

    // Check nearby NPCs (Cubio Clause & 3 helpers)
    let nearestNpc: VillageHelperNpc | null = null;
    let nearestNpcDist = Infinity;
    for (const npc of npcsRef.current) {
      const d = Math.hypot(p.x - npc.x, p.y - npc.y);
      if (d <= 105 && d < nearestNpcDist) {
        nearestNpc = npc;
        nearestNpcDist = d;
      }
    }

    if (nearestNpc) {
      sounds.playClick();
      // Deliver warm cocoa first if missions are active and carrying cocoa
      if (questStageRef.current === 'active_missions' && !nearestNpc.receivedCocoa) {
        const cCol = cocoaRef.current.filter((c) => c.collected).length;
        const cDel = npcsRef.current.filter((n) => n.receivedCocoa).length;
        if (cCol > cDel) {
          nearestNpc.receivedCocoa = true;
          sounds.playCheckpoint();
          spawnBurst(nearestNpc.x, nearestNpc.y - 12, '#f59e0b', '#fef3c7', 22);
          showToast(`Delivered warm cocoa to ${nearestNpc.name}!`);
          syncQuestCounts();
        }
      }

      if (nearestNpc.id === 'npc_clause') {
        if (questStageRef.current === 'talk_start') {
          setDialogueSpeaker({
            name: 'Cubio Clause',
            role: 'Village Mayor',
            hat: 'santa',
            color: cubioAvatarRef.current.color,
            body: `Ho-ho-cube, ${
              avatar.name || 'friend'
            }! Snowfall Village has expanded to 9 houses and needs help across 3 festive missions: (1) gather & deliver 9 presents to all 9 houses, (2) relight the 8 blown-out street lanterns, and (3) serve 4 warm cocoa mugs to me, Elf Pip, Baker Frost, and Keeper Mallow!`,
            kind: 'clause_intro',
          });
        } else if (questStageRef.current === 'active_missions') {
          const pDel = housesRef.current.filter((h) => h.delivered).length;
          const lLit = lanternsRef.current.filter((l) => l.lit).length;
          const cDel = npcsRef.current.filter((n) => n.receivedCocoa).length;
          setDialogueSpeaker({
            name: 'Cubio Clause',
            role: 'Village Mayor',
            hat: 'santa',
            color: cubioAvatarRef.current.color,
            body: `Progress check: ${pDel}/9 houses delivered, ${lLit}/8 lanterns lit, and ${cDel}/4 warm cocoa mugs served. Click any mission in your top tracker to point the compass arrow straight to it!`,
            kind: 'clause_progress',
          });
        } else if (questStageRef.current === 'return_clause') {
          void finishQuestAndGrantRewards();
        } else {
          setDialogueSpeaker({
            name: 'Cubio Clause',
            role: 'Village Mayor',
            hat: 'santa',
            color: cubioAvatarRef.current.color,
            body:
              'Snowfall Village sparkles bright thanks to you! Enjoy exploring the houses, snowmen, and skating pond.',
            kind: 'clause_complete',
          });
          setRewardBannerOpen(true);
        }
        return;
      }

      setDialogueSpeaker({
        name: nearestNpc.name,
        role: nearestNpc.role,
        hat: nearestNpc.hat,
        color: nearestNpc.color,
        body: nearestNpc.greeting,
        kind: 'helper_chat',
      });
      return;
    }

    // Manual lantern lighting or porch delivery
    if (questStageRef.current === 'active_missions') {
      for (const l of lanternsRef.current) {
        if (!l.lit && Math.hypot(p.x - l.x, p.y - l.y) <= 72) {
          l.lit = true;
          sounds.playCheckpoint();
          spawnBurst(l.x, l.y - 24, '#fde047', '#fb923c', 22);
          showToast(`Lit ${l.label}!`);
          syncQuestCounts();
          return;
        }
      }

      const pCol = presentsRef.current.filter((pr) => pr.collected).length;
      const pDel = housesRef.current.filter((h) => h.delivered).length;
      if (pCol > pDel) {
        for (const h of housesRef.current) {
          if (h.delivered) continue;
          const doorX = h.cx;
          const doorY = h.cy + h.depth / 2 + 24;
          if (Math.hypot(p.x - doorX, p.y - doorY) <= 68) {
            h.delivered = true;
            sounds.playCheckpoint();
            spawnBurst(doorX, doorY - 12, '#fde047', '#f43f5e', 26);
            showToast(`Delivered present to ${h.name}!`);
            syncQuestCounts();
            return;
          }
        }
      }
    }
  }, [
    avatar.name,
    dialogueSpeaker,
    finishQuestAndGrantRewards,
    showToast,
    spawnBurst,
    syncQuestCounts,
  ]);

  // Showcase ambient snowfall backdrop
  useEffect(() => {
    if (phase !== 'showcase') return;
    const canvas = showcaseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const flakes: SnowParticle[] = Array.from({ length: 90 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.2 + Math.random() * 2.8,
      vy: 26 + Math.random() * 44,
      vx: -12 + Math.random() * 24,
      alpha: 0.3 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let last = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#09152b');
      bg.addColorStop(0.55, '#102a4c');
      bg.addColorStop(1, '#1a3a5e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const rad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.36,
        20,
        w * 0.5,
        h * 0.36,
        Math.max(w, h) * 0.52
      );
      rad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      rad.addColorStop(0.55, 'rgba(14, 165, 233, 0.08)');
      rad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(now / 1000 + f.phase) * 14) * dt;
        if (f.y > h + 8) {
          f.y = -8;
          f.x = Math.random() * w;
        }
        if (f.x < -10) f.x = w + 10;
        if (f.x > w + 10) f.x = -10;
        ctx.fillStyle = `rgba(240, 249, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [phase]);

  // Keyboard listeners
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)
      ) {
        keysRef.current.add(k);
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
      }
      if (k === 'e' || k === ' ') {
        e.preventDefault();
        triggerNearbyInteraction();
      }
      if (k === 'escape' && dialogueOpenRef.current) {
        setDialogueSpeaker(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysRef.current.clear();
    };
  }, [phase, triggerNearbyInteraction]);

  // Main 2.5D Slightly-Tilted Top-Down Winter Village Canvas Simulation & Renderer
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = gameCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const snowParticles: SnowParticle[] = Array.from({ length: 165 }, () => ({
      x: (Math.random() - 0.5) * WORLD_HALF_W * 2.2,
      y: (Math.random() - 0.5) * WORLD_HALF_H * 2.2,
      r: 1.4 + Math.random() * 2.6,
      vy: 36 + Math.random() * 48,
      vx: -14 + Math.random() * 28,
      alpha: 0.4 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let last = performance.now();

    const resolveCollisions = (nx: number, ny: number): { x: number; y: number } => {
      let x = Math.max(-WORLD_HALF_W + 28, Math.min(WORLD_HALF_W - 28, nx));
      let y = Math.max(-WORLD_HALF_H + 34, Math.min(WORLD_HALF_H - 26, ny));
      const pRadius = 18;

      for (const h of housesRef.current) {
        const halfW = h.width / 2 + pRadius;
        const halfD = h.depth / 2 + 12;
        if (Math.abs(x - h.cx) < halfW && Math.abs(y - h.cy) < halfD) {
          const overlapLeft = halfW - (h.cx - x);
          const overlapRight = halfW - (x - h.cx);
          const overlapTop = halfD - (h.cy - y);
          const overlapBot = halfD - (y - h.cy);
          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBot);
          if (minOverlap === overlapTop) y = h.cy - halfD;
          else if (minOverlap === overlapBot) y = h.cy + halfD;
          else if (minOverlap === overlapLeft) x = h.cx - halfW;
          else x = h.cx + halfW;
        }
      }

      for (const s of VILLAGE_STALLS) {
        const halfW = 46;
        const halfD = 26;
        if (Math.abs(x - s.x) < halfW && Math.abs(y - s.y) < halfD) {
          const overlapTop = halfD - (s.y - y);
          const overlapBot = halfD - (y - s.y);
          const overlapLeft = halfW - (s.x - x);
          const overlapRight = halfW - (x - s.x);
          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBot);
          if (minOverlap === overlapTop) y = s.y - halfD;
          else if (minOverlap === overlapBot) y = s.y + halfD;
          else if (minOverlap === overlapLeft) x = s.x - halfW;
          else x = s.x + halfW;
        }
      }

      for (const t of VILLAGE_TREES) {
        const dx = x - t.x;
        const dy = y - t.y;
        const minDist = 20 * t.scale;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < minDist) {
          x = t.x + (dx / d) * minDist;
          y = t.y + (dy / d) * minDist;
        }
      }

      for (const sm of VILLAGE_SNOWMEN) {
        const dx = x - sm.x;
        const dy = y - sm.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 24) {
          x = sm.x + (dx / d) * 24;
          y = sm.y + (dy / d) * 24;
        }
      }

      for (const fp of VILLAGE_FIREPITS) {
        const dx = x - fp.x;
        const dy = y - fp.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 28) {
          x = fp.x + (dx / d) * 28;
          y = fp.y + (dy / d) * 28;
        }
      }

      return { x, y };
    };

    const drawTiltedOval = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      fill: string,
      stroke?: string,
      strokeW = 2
    ) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy * TILT_Y, rx, ry * TILT_Y, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeW;
        ctx.stroke();
      }
    };

    const drawSnowyPath = (points: [number, number][], widthPx: number) => {
      if (points.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = widthPx + 10;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1] * TILT_Y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1] * TILT_Y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = widthPx;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = widthPx - 14;
      ctx.stroke();
      ctx.restore();
    };

    const drawWinterBrookAndBridges = (timeSec: number) => {
      // Frosted snow banks + blue icy brook curving across the village
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const traceBrook = () => {
        ctx.beginPath();
        for (let bx = -WORLD_HALF_W + 20; bx <= WORLD_HALF_W - 20; bx += 40) {
          const by = getBrookCenterY(bx) * TILT_Y;
          if (bx === -WORLD_HALF_W + 20) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        }
      };

      traceBrook();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 64;
      ctx.stroke();

      traceBrook();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 44;
      ctx.stroke();

      traceBrook();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 18;
      ctx.setLineDash([28, 36]);
      ctx.lineDashOffset = -timeSec * 22;
      ctx.stroke();
      ctx.setLineDash([]);

      // Two Arched Wooden Bridges at x = -265 and x = 265
      for (const bx of [-265, 265]) {
        const by = getBrookCenterY(bx) * TILT_Y;
        // Shadow on ice
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.roundRect(bx - 42, by - 26, 84, 58, 8);
        ctx.fill();

        // Timber deck planks
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx - 38, by - 32, 76, 64, 6);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.6;
        for (let py = by - 22; py <= by + 24; py += 11) {
          ctx.beginPath();
          ctx.moveTo(bx - 36, py);
          ctx.lineTo(bx + 36, py);
          ctx.stroke();
        }

        // Side wooden guardrails with snow caps
        for (const railX of [bx - 38, bx + 32]) {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(railX, by - 36, 6, 70);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(railX - 1, by - 37, 8, 5);
          ctx.fillRect(railX - 1, by + 29, 8, 5);
        }
      }
      ctx.restore();
    };

    const drawHouse = (h: VillageHouse, timeSec: number, canDeliverHere: boolean) => {
      const gx = h.cx;
      const gy = h.cy * TILT_Y;
      const halfW = h.width / 2;
      const halfScreenD = (h.depth * TILT_Y) / 2;

      drawTiltedOval(h.cx + 12, h.cy + 14, halfW + 16, h.depth / 2 + 12, 'rgba(15, 23, 42, 0.25)');

      const wallTopY = gy + halfScreenD - h.wallHeight;
      const wallBotY = gy + halfScreenD;

      ctx.fillStyle = h.wallShade;
      ctx.fillRect(
        gx - halfW,
        gy - halfScreenD - h.wallHeight + 10,
        h.width,
        h.depth * TILT_Y + h.wallHeight - 10
      );

      ctx.fillStyle = h.wallColor;
      ctx.beginPath();
      ctx.roundRect(gx - halfW, wallTopY, h.width, h.wallHeight, [4, 4, 6, 6]);
      ctx.fill();
      ctx.strokeStyle = h.trimColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Optional bakery/workshop striped front awning
      if (h.awningStripe) {
        const awY = wallTopY + 10;
        const stripes = 6;
        const sw = (h.width - 12) / stripes;
        for (let i = 0; i < stripes; i++) {
          ctx.fillStyle = i % 2 === 0 ? h.awningStripe : h.roofColor;
          ctx.fillRect(gx - halfW + 6 + i * sw, awY, sw + 0.5, 9);
        }
      }

      // Doorway
      const doorW = 26;
      const doorH = 34;
      ctx.fillStyle = h.doorColor;
      ctx.beginPath();
      ctx.roundRect(gx - doorW / 2, wallBotY - doorH, doorW, doorH, [5, 5, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = h.trimColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(gx + 6, wallBotY - 16, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = h.delivered ? '#fde047' : '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, wallBotY - 22, 6, 0, Math.PI * 2);
      ctx.stroke();

      // Warm glowing windows
      const glowAlpha = 0.78 + Math.sin(timeSec * 3 + gx) * 0.14;
      for (const wxOffset of [-halfW * 0.56, halfW * 0.56]) {
        const wx = gx + wxOffset - 13;
        const wy = wallBotY - 37;
        ctx.fillStyle = `rgba(253, 224, 71, ${glowAlpha})`;
        ctx.beginPath();
        ctx.roundRect(wx, wy, 26, 20, 4);
        ctx.fill();
        ctx.strokeStyle = h.trimColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(wx + 13, wy);
        ctx.lineTo(wx + 13, wy + 20);
        ctx.moveTo(wx, wy + 10);
        ctx.lineTo(wx + 26, wy + 10);
        ctx.stroke();
      }

      // Mailbox beside front right corner
      const mbX = gx + halfW + 14;
      const mbY = wallBotY + 2;
      ctx.fillStyle = '#475569';
      ctx.fillRect(mbX - 2, mbY - 16, 4, 18);
      ctx.fillStyle = h.delivered ? '#10b981' : '#dc2626';
      ctx.beginPath();
      ctx.roundRect(mbX - 6, mbY - 24, 12, 9, 3);
      ctx.fill();

      // Chimney
      const chimX = gx + halfW * 0.45;
      const chimY = gy - halfScreenD - h.wallHeight - h.roofHeight * 0.4;
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(chimX - 9, chimY - 18, 18, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(chimX - 11, chimY - 21, 22, 6, 3);
      ctx.fill();

      // 2.5D Pitched Roof
      const roofBaseFrontY = wallTopY + 6;
      const roofBaseBackY = gy - halfScreenD - h.wallHeight + 6;
      const ridgeY = (roofBaseFrontY + roofBaseBackY) / 2 - h.roofHeight;
      const overhang = 14;

      ctx.fillStyle = h.roofColor;
      ctx.beginPath();
      ctx.moveTo(gx - halfW - overhang, roofBaseFrontY);
      ctx.lineTo(gx - halfW * 0.72, ridgeY);
      ctx.lineTo(gx + halfW * 0.72, ridgeY);
      ctx.lineTo(gx + halfW + overhang, roofBaseFrontY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gx - halfW - overhang, roofBaseFrontY);
      ctx.quadraticCurveTo(gx - halfW * 0.9, ridgeY + 6, gx - halfW * 0.72, ridgeY - 3);
      ctx.lineTo(gx + halfW * 0.72, ridgeY - 3);
      ctx.quadraticCurveTo(gx + halfW * 0.9, ridgeY + 6, gx + halfW + overhang, roofBaseFrontY);
      for (let i = 6; i >= 0; i--) {
        const sx = gx - halfW - overhang + ((h.width + overhang * 2) * i) / 6;
        ctx.quadraticCurveTo(
          sx + 8,
          roofBaseFrontY + 8,
          sx,
          roofBaseFrontY + (i % 2 === 0 ? 3 : 0)
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nameplate
      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      const label = h.delivered ? `${h.name} (Delivered)` : h.name;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = h.delivered ? 'rgba(16, 185, 129, 0.78)' : 'rgba(15, 23, 42, 0.68)';
      ctx.strokeStyle = h.delivered
        ? 'rgba(167, 243, 208, 0.9)'
        : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(gx - tw / 2 - 10, ridgeY - 28, tw + 20, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, gx, ridgeY - 18);
      ctx.restore();

      const doorWorldY = h.cy + h.depth / 2 + 24;
      const doorScreenY = doorWorldY * TILT_Y;
      if (!h.delivered && questStageRef.current === 'active_missions') {
        const pulse = 1 + Math.sin(timeSec * 4.5) * 0.14;
        ctx.save();
        ctx.strokeStyle = canDeliverHere
          ? 'rgba(250, 204, 21, 0.95)'
          : 'rgba(56, 189, 248, 0.65)';
        ctx.fillStyle = canDeliverHere
          ? 'rgba(250, 204, 21, 0.24)'
          : 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(gx, doorScreenY, 28 * pulse, 20 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawStall = (st: VillageStall) => {
      const gx = st.x;
      const gy = st.y * TILT_Y;
      drawTiltedOval(st.x, st.y + 4, 46, 22, 'rgba(15, 23, 42, 0.26)');

      // Wooden counter base
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(gx - 38, gy - 20, 76, 24, 4);
      ctx.fill();
      ctx.stroke();

      // Side poles
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 36, gy - 54, 5, 36);
      ctx.fillRect(gx + 31, gy - 54, 5, 36);

      // Striped festive roof canopy
      const stripes = 6;
      const sw = 84 / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? st.awningA : st.awningB;
        ctx.fillRect(gx - 42 + i * sw, gy - 66, sw + 0.5, 16);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(gx - 44, gy - 70, 88, 6, 3);
      ctx.fill();

      ctx.save();
      ctx.font = 'bold 10px sans-serif';
      const tw = ctx.measureText(st.title).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.beginPath();
      ctx.roundRect(gx - tw / 2 - 8, gy - 90, tw + 16, 17, 6);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.title, gx, gy - 81.5);
      ctx.restore();
    };

    const drawSnowman = (sm: VillageSnowman) => {
      const gx = sm.x;
      const gy = sm.y * TILT_Y;
      drawTiltedOval(sm.x + 4, sm.y + 3, 20, 13, 'rgba(15, 23, 42, 0.24)');

      // Bottom & middle snowball
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gx, gy - 10, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, gy - 27, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Scarf
      ctx.fillStyle = sm.scarfColor;
      ctx.beginPath();
      ctx.roundRect(gx - 10, gy - 36, 20, 5, 2.5);
      ctx.fill();
      ctx.fillRect(gx + 3, gy - 34, 4.5, 12);

      // Head
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, gy - 41, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Charcoal eyes + carrot nose
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(gx - 3, gy - 43, 1.4, 0, Math.PI * 2);
      ctx.arc(gx + 3, gy - 43, 1.4, 0, Math.PI * 2);
      ctx.arc(gx, gy - 28, 1.5, 0, Math.PI * 2);
      ctx.arc(gx, gy - 22, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(gx, gy - 40);
      ctx.lineTo(gx + 8, gy - 39);
      ctx.lineTo(gx, gy - 38);
      ctx.closePath();
      ctx.fill();

      // Top Hat
      ctx.fillStyle = sm.hatColor;
      ctx.fillRect(gx - 10, gy - 49, 20, 3);
      ctx.fillRect(gx - 6, gy - 58, 12, 10);
    };

    const drawCandyCane = (cc: VillageCandyCane) => {
      const gx = cc.x;
      const gy = cc.y * TILT_Y;
      drawTiltedOval(cc.x, cc.y + 2, 7, 5, 'rgba(15, 23, 42, 0.22)');
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy - 30);
      ctx.arc(gx + 6, gy - 30, 6, Math.PI, 0, false);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    };

    const drawFirePit = (fp: VillageFirePit, timeSec: number) => {
      const gx = fp.x;
      const gy = fp.y * TILT_Y;
      // Warm orange ground glow
      const glow = ctx.createRadialGradient(gx, gy - 6, 4, gx, gy, 68);
      glow.addColorStop(0, `rgba(251, 146, 60, ${0.34 + Math.sin(timeSec * 6 + gx) * 0.06})`);
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 68, 50, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone ring
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8;
        ctx.fillStyle = i % 2 === 0 ? '#64748b' : '#475569';
        ctx.beginPath();
        ctx.arc(gx + Math.cos(ang) * 18, gy + Math.sin(ang) * 11, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Logs
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 10, gy - 4, 20, 5);
      ctx.fillRect(gx - 3, gy - 8, 6, 12);

      // Flickering Flame
      const fH = 19 + Math.sin(timeSec * 9 + gx) * 3;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(gx - 9, gy - 2);
      ctx.quadraticCurveTo(gx, gy - fH - 8, gx + 9, gy - 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(gx - 4.5, gy - 2);
      ctx.quadraticCurveTo(gx, gy - fH * 0.72, gx + 4.5, gy - 2);
      ctx.closePath();
      ctx.fill();
    };

    const drawBench = (b: VillageBench) => {
      const gx = b.x;
      const gy = b.y * TILT_Y;
      drawTiltedOval(b.x, b.y + 3, 28, 12, 'rgba(15, 23, 42, 0.22)');
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 22, gy - 8, 4, 10);
      ctx.fillRect(gx + 18, gy - 8, 4, 10);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(gx - 26, gy - 12, 52, 6);
      ctx.fillRect(gx - 26, gy - 21, 52, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx - 26, gy - 23, 52, 2.5);
    };

    const drawSleigh = (sx: number, sy: number) => {
      const gx = sx;
      const gy = sy * TILT_Y;
      drawTiltedOval(sx + 6, sy + 5, 42, 20, 'rgba(15, 23, 42, 0.28)');
      // Runners
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx - 34, gy + 2);
      ctx.lineTo(gx + 30, gy + 2);
      ctx.quadraticCurveTo(gx + 44, gy - 2, gx + 40, gy - 12);
      ctx.stroke();

      // Red sleigh body
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx - 32, gy - 4);
      ctx.lineTo(gx + 28, gy - 4);
      ctx.lineTo(gx + 34, gy - 24);
      ctx.lineTo(gx - 22, gy - 22);
      ctx.lineTo(gx - 34, gy - 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gift sack in sleigh
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.arc(gx - 10, gy - 22, 13, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawPineTree = (t: VillageTree, timeSec: number) => {
      const gx = t.x;
      const gy = t.y * TILT_Y;
      const s = t.scale;

      drawTiltedOval(t.x + 6, t.y + 4, 26 * s, 18 * s, 'rgba(15, 23, 42, 0.24)');

      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 6 * s, gy - 16 * s, 12 * s, 18 * s);

      const tiers = [
        { yOff: -12 * s, w: 34 * s, h: 30 * s, c: '#14532d' },
        { yOff: -32 * s, w: 28 * s, h: 28 * s, c: '#166534' },
        { yOff: -50 * s, w: 21 * s, h: 25 * s, c: '#15803d' },
      ];
      for (const tier of tiers) {
        ctx.fillStyle = tier.c;
        ctx.beginPath();
        ctx.moveTo(gx, gy + tier.yOff - tier.h);
        ctx.lineTo(gx + tier.w, gy + tier.yOff);
        ctx.quadraticCurveTo(gx, gy + tier.yOff + 7 * s, gx - tier.w, gy + tier.yOff);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.moveTo(gx, gy + tier.yOff - tier.h);
        ctx.lineTo(gx + tier.w * 0.56, gy + tier.yOff - tier.h * 0.44);
        ctx.quadraticCurveTo(
          gx,
          gy + tier.yOff - tier.h * 0.34,
          gx - tier.w * 0.56,
          gy + tier.yOff - tier.h * 0.44
        );
        ctx.closePath();
        ctx.fill();
      }

      if (t.hasLights) {
        const starGlow = 0.75 + Math.sin(timeSec * 3.5 + t.x) * 0.25;
        ctx.fillStyle = `rgba(250, 204, 21, ${starGlow})`;
        ctx.beginPath();
        ctx.arc(gx, gy - 77 * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        const dots = [
          { dx: -12 * s, dy: -22 * s, c: '#ef4444' },
          { dx: 11 * s, dy: -26 * s, c: '#38bdf8' },
          { dx: -7 * s, dy: -42 * s, c: '#fde047' },
          { dx: 8 * s, dy: -46 * s, c: '#f43f5e' },
        ];
        for (const d of dots) {
          ctx.fillStyle = d.c;
          ctx.beginPath();
          ctx.arc(gx + d.dx, gy + d.dy, 2.6 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const drawLantern = (l: VillageLantern, timeSec: number) => {
      const gx = l.x;
      const gy = l.y * TILT_Y;

      if (l.lit) {
        const glow = ctx.createRadialGradient(gx, gy - 8, 4, gx, gy, 76);
        glow.addColorStop(0, `rgba(253, 224, 71, ${0.34 + Math.sin(timeSec * 4 + gx) * 0.05})`);
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 76, 56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (questStageRef.current === 'active_missions') {
        const pulse = 1 + Math.sin(timeSec * 4 + gx) * 0.14;
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
        ctx.fillStyle = 'rgba(251, 146, 60, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 24 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      drawTiltedOval(l.x, l.y, 8, 6, 'rgba(15, 23, 42, 0.3)');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx - 2.5, gy - 44, 5, 44);
      ctx.fillStyle = l.lit ? '#fef08a' : '#64748b';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(gx - 7, gy - 56, 14, 15, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(gx - 9, gy - 55);
      ctx.lineTo(gx, gy - 63);
      ctx.lineTo(gx + 9, gy - 55);
      ctx.closePath();
      ctx.fill();
    };

    const drawPresent = (pr: VillagePresent, timeSec: number) => {
      const gx = pr.x;
      const bob = Math.sin(timeSec * 3.8 + pr.x * 0.03) * 4;
      const gy = pr.y * TILT_Y - bob;

      drawTiltedOval(pr.x, pr.y + 4, 18, 12, 'rgba(15, 23, 42, 0.25)');
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(gx, pr.y * TILT_Y, 22, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = pr.boxColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx - 13, gy - 24, 26, 22, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pr.ribbonColor;
      ctx.fillRect(gx - 3, gy - 24, 6, 22);
      ctx.fillRect(gx - 13, gy - 15, 26, 5);
      ctx.beginPath();
      ctx.ellipse(gx - 5, gy - 26, 5, 3, -0.3, 0, Math.PI * 2);
      ctx.ellipse(gx + 5, gy - 26, 5, 3, 0.3, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawCocoaMug = (c: VillageCocoaPickup, timeSec: number) => {
      const gx = c.x;
      const bob = Math.sin(timeSec * 4 + c.x * 0.04) * 3.5;
      const gy = c.y * TILT_Y - bob;

      drawTiltedOval(c.x, c.y + 4, 15, 10, 'rgba(15, 23, 42, 0.24)');
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(gx, c.y * TILT_Y, 20, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Mug body
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx - 10, gy - 22, 20, 18, 4);
      ctx.fill();
      ctx.stroke();
      // Handle
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(gx + 11, gy - 13, 4.5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      // Marshmallow whip
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(gx - 3, gy - 23, 3.5, 0, Math.PI * 2);
      ctx.arc(gx + 3, gy - 23, 3.5, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawHelperNpc = (npc: VillageHelperNpc, timeSec: number, carryingCocoa: boolean) => {
      const gx = npc.x;
      const gy = npc.y * TILT_Y;
      const isClause = npc.id === 'npc_clause';
      const bounce = Math.sin(timeSec * 2.5 + gx * 0.01) * 1.8;

      drawTiltedOval(npc.x, npc.y + 4, isClause ? 25 : 21, isClause ? 16 : 13, 'rgba(15, 23, 42, 0.3)');

      const npcAvatar: AvatarConfig = {
        ...(isClause ? cubioAvatarRef.current : CUBIO_DEFAULT_AVATAR),
        color: isClause ? cubioAvatarRef.current.color : npc.color,
        hat: npc.hat,
        name: npc.name,
      };
      const sz = isClause ? 40 : 35;
      drawCharacterAvatar(
        ctx,
        gx - sz / 2,
        gy - sz + bounce,
        sz,
        sz,
        playerRef.current.x < npc.x ? 'left' : 'right',
        1,
        1,
        npcAvatar,
        undefined,
        false,
        1,
        true
      );

      // Festive coat trim
      ctx.save();
      ctx.fillStyle = npc.coatColor;
      ctx.beginPath();
      ctx.roundRect(gx - sz / 2 + 1, gy - 11 + bounce, sz - 2, 11, 4);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(gx - sz / 2 + 1, gy - 13 + bounce, sz - 2, 3.5, 2);
      ctx.fill();

      if (isClause) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx - 7, gy - 10 + bounce, 6.5, 0, Math.PI * 2);
        ctx.arc(gx, gy - 8 + bounce, 7.5, 0, Math.PI * 2);
        ctx.arc(gx + 7, gy - 10 + bounce, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Mission marker badge above NPC
      let markerText = '';
      let markerColor = '#facc15';
      if (isClause && questStageRef.current === 'talk_start') {
        markerText = '!';
      } else if (isClause && questStageRef.current === 'return_clause') {
        markerText = '?';
        markerColor = '#4ade80';
      } else if (
        questStageRef.current === 'active_missions' &&
        !npc.receivedCocoa &&
        carryingCocoa
      ) {
        markerText = 'C';
        markerColor = '#fb923c';
      }

      if (markerText) {
        const my = gy - 66 + Math.sin(timeSec * 4) * 4;
        ctx.fillStyle = markerColor;
        ctx.beginPath();
        ctx.arc(gx, my, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(markerText, gx, my + 0.5);
      }

      // Floating Nameplate
      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      const label = npc.receivedCocoa ? `${npc.name} (Warm)` : npc.name;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = isClause
        ? 'rgba(220, 38, 38, 0.78)'
        : npc.receivedCocoa
        ? 'rgba(16, 185, 129, 0.78)'
        : 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(gx - tw / 2 - 9, gy - 86, tw + 18, 19, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, gx, gy - 76.5);
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      const timeSec = now / 1000;
      last = now;

      const p = playerRef.current;
      const dialogueOpen = dialogueOpenRef.current;

      // 1. Player Movement
      let moveX = dpadDirRef.current.dx;
      let moveY = dpadDirRef.current.dy;
      const keys = keysRef.current;
      if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
      if (keys.has('s') || keys.has('arrowdown')) moveY += 1;
      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
      if (keys.has('d') || keys.has('arrowright')) moveX += 1;

      if (!dialogueOpen && moveX === 0 && moveY === 0 && p.targetX !== null && p.targetY !== null) {
        const tdx = p.targetX - p.x;
        const tdy = p.targetY - p.y;
        const dist = Math.hypot(tdx, tdy);
        if (dist <= 10) {
          p.targetX = null;
          p.targetY = null;
        } else {
          moveX = tdx / dist;
          moveY = tdy / dist;
        }
      }

      const speed = 250;
      const mag = Math.hypot(moveX, moveY);
      let isMovingNow = false;
      if (!dialogueOpen && mag > 0.05) {
        isMovingNow = true;
        const nx = p.x + (moveX / mag) * speed * dt;
        const ny = p.y + (moveY / mag) * (speed / TILT_Y) * 0.92 * dt;
        const resolved = resolveCollisions(nx, ny);
        p.x = resolved.x;
        p.y = resolved.y;
        if (Math.abs(moveX) > 0.08) {
          p.facing = moveX < 0 ? 'left' : 'right';
        }
        p.walkPhase += dt * 11;
        if (now - lastStepSpawnRef.current > 140) {
          lastStepSpawnRef.current = now;
          footprintsRef.current.push({ x: p.x, y: p.y + 4, alpha: 0.45 });
          if (footprintsRef.current.length > 56) footprintsRef.current.shift();
        }
      } else {
        p.walkPhase = 0;
      }

      // 2. Chimney smoke puffs
      if (now - lastSmokeSpawnRef.current > 240) {
        lastSmokeSpawnRef.current = now;
        for (const h of housesRef.current) {
          if (Math.random() < 0.55) {
            const chimX = h.cx + (h.width / 2) * 0.45;
            const chimY =
              h.cy * TILT_Y -
              (h.depth * TILT_Y) / 2 -
              h.wallHeight -
              h.roofHeight * 0.4 -
              22;
            smokeRef.current.push({
              x: chimX + (Math.random() - 0.5) * 4,
              y: chimY,
              r: 5 + Math.random() * 4,
              alpha: 0.52,
              vy: -22 - Math.random() * 14,
              vx: 7 + Math.random() * 9,
            });
          }
        }
        if (smokeRef.current.length > 85) smokeRef.current.splice(0, smokeRef.current.length - 85);
      }
      for (const s of smokeRef.current) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += dt * 5;
        s.alpha -= dt * 0.24;
      }
      smokeRef.current = smokeRef.current.filter((s) => s.alpha > 0.02);

      // 3. Auto-collect presents, cocoa mugs, light lanterns & deliver gifts/cocoa on close approach
      if (questStageRef.current === 'active_missions') {
        let changed = false;

        for (const pr of presentsRef.current) {
          if (!pr.collected && Math.hypot(p.x - pr.x, p.y - pr.y) <= 38) {
            pr.collected = true;
            changed = true;
            sounds.playCoin();
            spawnBurst(pr.x, pr.y, pr.boxColor, pr.ribbonColor, 20);
            showToast('Picked up a holiday present!');
          }
        }

        for (const c of cocoaRef.current) {
          if (!c.collected && Math.hypot(p.x - c.x, p.y - c.y) <= 38) {
            c.collected = true;
            changed = true;
            sounds.playCoin();
            spawnBurst(c.x, c.y, '#fb923c', '#fef3c7', 18);
            showToast('Picked up a warm cocoa mug!');
          }
        }

        for (const l of lanternsRef.current) {
          if (!l.lit && Math.hypot(p.x - l.x, p.y - l.y) <= 44) {
            l.lit = true;
            changed = true;
            sounds.playCheckpoint();
            spawnBurst(l.x, l.y - 24, '#fde047', '#fb923c', 22);
            showToast(`Relit ${l.label}!`);
          }
        }

        const pCol = presentsRef.current.filter((pr) => pr.collected).length;
        const pDel = housesRef.current.filter((h) => h.delivered).length;
        if (pCol > pDel) {
          for (const h of housesRef.current) {
            if (h.delivered) continue;
            const doorX = h.cx;
            const doorY = h.cy + h.depth / 2 + 24;
            if (Math.hypot(p.x - doorX, p.y - doorY) <= 46) {
              h.delivered = true;
              changed = true;
              sounds.playCheckpoint();
              spawnBurst(doorX, doorY - 12, '#fde047', '#38bdf8', 26);
              showToast(`Delivered present to ${h.name}!`);
              break;
            }
          }
        }

        const cCol = cocoaRef.current.filter((c) => c.collected).length;
        const cDel = npcsRef.current.filter((n) => n.receivedCocoa).length;
        if (cCol > cDel) {
          for (const npc of npcsRef.current) {
            if (npc.receivedCocoa) continue;
            if (Math.hypot(p.x - npc.x, p.y - npc.y) <= 46) {
              npc.receivedCocoa = true;
              changed = true;
              sounds.playCheckpoint();
              spawnBurst(npc.x, npc.y - 12, '#f97316', '#fef08a', 22);
              showToast(`Served warm cocoa to ${npc.name}!`);
              break;
            }
          }
        }

        if (changed) syncQuestCounts();
      }

      // 4. Contextual interaction prompt hint
      let hint: string | null = null;
      if (!dialogueOpenRef.current) {
        let bestNpc: VillageHelperNpc | null = null;
        let bestNpcDist = Infinity;
        for (const npc of npcsRef.current) {
          const d = Math.hypot(p.x - npc.x, p.y - npc.y);
          if (d <= 105 && d < bestNpcDist) {
            bestNpc = npc;
            bestNpcDist = d;
          }
        }
        if (bestNpc) {
          if (bestNpc.id === 'npc_clause' && questStageRef.current === 'return_clause') {
            hint = 'Press E / Space to turn in all missions to Cubio Clause';
          } else {
            hint = `Press E / Space to talk to ${bestNpc.name}`;
          }
        } else if (questStageRef.current === 'active_missions') {
          for (const l of lanternsRef.current) {
            if (!l.lit && Math.hypot(p.x - l.x, p.y - l.y) <= 72) {
              hint = `Press E or walk closer to relight ${l.label}`;
              break;
            }
          }
          if (!hint) {
            const pCol = presentsRef.current.filter((pr) => pr.collected).length;
            const pDel = housesRef.current.filter((h) => h.delivered).length;
            if (pCol > pDel) {
              for (const h of housesRef.current) {
                if (!h.delivered) {
                  const doorX = h.cx;
                  const doorY = h.cy + h.depth / 2 + 24;
                  if (Math.hypot(p.x - doorX, p.y - doorY) <= 68) {
                    hint = `Press E or step onto porch to deliver to ${h.name}`;
                    break;
                  }
                }
              }
            }
          }
        }
      }
      setPromptHint((prev) => (prev === hint ? prev : hint));

      // 5. Update particles & footprints
      for (const fp of footprintsRef.current) {
        fp.alpha = Math.max(0, fp.alpha - dt * 0.14);
      }
      footprintsRef.current = footprintsRef.current.filter((fp) => fp.alpha > 0.02);

      for (const b of burstsRef.current) {
        b.life += dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z = Math.max(0, b.z + b.vz * dt);
        b.vz -= 260 * dt;
      }
      burstsRef.current = burstsRef.current.filter((b) => b.life < b.maxLife);

      cameraRef.current.x += (p.x - cameraRef.current.x) * Math.min(1, dt * 7);
      cameraRef.current.y += (p.y - cameraRef.current.y) * Math.min(1, dt * 7);

      // 6. Render 2.5D Tilted Top-Down Scene
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const outerGrad = ctx.createLinearGradient(0, 0, 0, vh);
      outerGrad.addColorStop(0, '#0b1930');
      outerGrad.addColorStop(1, '#163154');
      ctx.fillStyle = outerGrad;
      ctx.fillRect(0, 0, vw, vh);

      ctx.save();
      const camScreenX = vw / 2 - cameraRef.current.x;
      const camScreenY = vh / 2 - cameraRef.current.y * TILT_Y + 24;
      ctx.translate(camScreenX, camScreenY);

      // Village Snow Ground Plane
      const snowGrad = ctx.createLinearGradient(0, -WORLD_HALF_H * TILT_Y, 0, WORLD_HALF_H * TILT_Y);
      snowGrad.addColorStop(0, '#dbeafe');
      snowGrad.addColorStop(0.5, '#eff6ff');
      snowGrad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = snowGrad;
      ctx.beginPath();
      ctx.roundRect(
        -WORLD_HALF_W,
        -WORLD_HALF_H * TILT_Y,
        WORLD_HALF_W * 2,
        WORLD_HALF_H * 2 * TILT_Y,
        46
      );
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 6;
      ctx.stroke();

      // North Square Plaza & Cobble Paths connecting all 9 houses
      drawTiltedOval(0, -85, 205, 148, '#cbd5e1', '#94a3b8', 3);
      drawTiltedOval(0, -85, 182, 128, '#e2e8f0');

      // North path to Workshop
      drawSnowyPath(
        [
          [-20, -210],
          [-25, -425],
        ],
        46
      );
      // North West & North East house avenues
      drawSnowyPath(
        [
          [-145, -145],
          [-510, -235],
        ],
        44
      );
      drawSnowyPath(
        [
          [145, -145],
          [515, -225],
        ],
        44
      );
      // Bakery & Peppermint East-West Boulevard
      drawSnowyPath(
        [
          [-735, 95],
          [-175, -45],
        ],
        42
      );
      drawSnowyPath(
        [
          [175, -45],
          [735, 95],
        ],
        42
      );
      // Outer loops North to South
      drawSnowyPath(
        [
          [-510, -235],
          [-735, 95],
          [-555, 505],
        ],
        36
      );
      drawSnowyPath(
        [
          [515, -225],
          [735, 95],
          [555, 510],
        ],
        36
      );
      // Bridge lanes & South Plaza
      drawSnowyPath(
        [
          [-160, -5],
          [-265, 95],
          [-265, 255],
          [-235, 695],
        ],
        42
      );
      drawSnowyPath(
        [
          [160, -5],
          [265, 95],
          [265, 255],
          [240, 695],
        ],
        42
      );
      drawSnowyPath(
        [
          [-555, 505],
          [-235, 695],
          [240, 695],
          [555, 510],
        ],
        38
      );
      drawSnowyPath(
        [
          [-265, 265],
          [0, 265],
          [265, 265],
        ],
        40
      );

      // Winter Brook + Bridges
      drawWinterBrookAndBridges(timeSec);

      // Frozen Skating Pond (East Plaza)
      drawTiltedOval(315, -75, 98, 64, '#bae6fd', '#f8fafc', 5);
      drawTiltedOval(302, -82, 64, 34, 'rgba(255, 255, 255, 0.38)');

      // Soft Snowdrift Mounds
      for (const m of SNOW_MOUNDS) {
        drawTiltedOval(m.x, m.y, m.rx, m.ry, '#f8fafc', '#bae6fd', 1.8);
      }

      // Footprints
      for (const fp of footprintsRef.current) {
        ctx.fillStyle = `rgba(148, 163, 184, ${fp.alpha})`;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y * TILT_Y, 4.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Y-Sorted Renderables
      const renderables: { zY: number; draw: () => void }[] = [];
      const pColTotal = presentsRef.current.filter((pr) => pr.collected).length;
      const pDelTotal = housesRef.current.filter((h) => h.delivered).length;
      const hasGiftToDeliver = pColTotal > pDelTotal;

      const cColTotal = cocoaRef.current.filter((c) => c.collected).length;
      const cDelTotal = npcsRef.current.filter((n) => n.receivedCocoa).length;
      const carryingCocoa = cColTotal > cDelTotal;

      for (const h of housesRef.current) {
        renderables.push({
          zY: h.cy + h.depth / 2,
          draw: () => drawHouse(h, timeSec, hasGiftToDeliver),
        });
      }

      for (const st of VILLAGE_STALLS) {
        renderables.push({ zY: st.y, draw: () => drawStall(st) });
      }

      renderables.push({ zY: -185, draw: () => drawSleigh(-82, -185) });

      for (const sm of VILLAGE_SNOWMEN) {
        renderables.push({ zY: sm.y, draw: () => drawSnowman(sm) });
      }

      for (const cc of VILLAGE_CANDY_CANES) {
        renderables.push({ zY: cc.y, draw: () => drawCandyCane(cc) });
      }

      for (const fp of VILLAGE_FIREPITS) {
        renderables.push({ zY: fp.y, draw: () => drawFirePit(fp, timeSec) });
      }

      for (const b of VILLAGE_BENCHES) {
        renderables.push({ zY: b.y, draw: () => drawBench(b) });
      }

      for (const t of VILLAGE_TREES) {
        renderables.push({ zY: t.y, draw: () => drawPineTree(t, timeSec) });
      }

      for (const l of lanternsRef.current) {
        renderables.push({ zY: l.y, draw: () => drawLantern(l, timeSec) });
      }

      if (questStageRef.current === 'active_missions') {
        for (const pr of presentsRef.current) {
          if (!pr.collected) {
            renderables.push({ zY: pr.y, draw: () => drawPresent(pr, timeSec) });
          }
        }
        for (const c of cocoaRef.current) {
          if (!c.collected) {
            renderables.push({ zY: c.y, draw: () => drawCocoaMug(c, timeSec) });
          }
        }
      }

      for (const npc of npcsRef.current) {
        renderables.push({
          zY: npc.y,
          draw: () => drawHelperNpc(npc, timeSec, carryingCocoa),
        });
      }

      renderables.push({
        zY: p.y,
        draw: () => {
          const gx = p.x;
          const gy = p.y * TILT_Y;
          const bounce = isMovingNow ? Math.abs(Math.sin(p.walkPhase)) * 5 : 0;
          const sqX = isMovingNow ? 1 + Math.sin(p.walkPhase * 2) * 0.06 : 1;
          const sqY = isMovingNow ? 1 - Math.sin(p.walkPhase * 2) * 0.06 : 1;
          drawTiltedOval(p.x, p.y + 4, 21, 13, 'rgba(15, 23, 42, 0.3)');
          drawCharacterAvatar(
            ctx,
            gx - 18,
            gy - 36 - bounce,
            36,
            36,
            p.facing,
            sqX,
            sqY,
            avatar,
            undefined,
            false,
            1,
            false
          );
        },
      });

      renderables.sort((a, b) => a.zY - b.zY);
      for (const item of renderables) {
        item.draw();
      }

      for (const s of smokeRef.current) {
        ctx.fillStyle = `rgba(241, 245, 249, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.targetX !== null && p.targetY !== null) {
        const ringScale = 0.75 + Math.sin(timeSec * 6) * 0.2;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          p.targetX,
          p.targetY * TILT_Y,
          16 * ringScale,
          11 * ringScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      for (const b of burstsRef.current) {
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        ctx.fillStyle = b.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(b.x, b.y * TILT_Y - b.z, b.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      for (const sf of snowParticles) {
        sf.y += sf.vy * dt;
        sf.x += (sf.vx + Math.sin(timeSec + sf.phase) * 16) * dt;
        if (sf.y > WORLD_HALF_H) sf.y = -WORLD_HALF_H;
        if (sf.x > WORLD_HALF_W) sf.x = -WORLD_HALF_W;
        if (sf.x < -WORLD_HALF_W) sf.x = WORLD_HALF_W;
        ctx.fillStyle = `rgba(255, 255, 255, ${sf.alpha})`;
        ctx.beginPath();
        ctx.arc(sf.x, sf.y * TILT_Y, sf.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Screen-space directional guide arrow based on focused mission or Cubio Clause
      let guideTarget: { x: number; y: number; color: string } | null = null;
      if (questStageRef.current === 'talk_start' || questStageRef.current === 'return_clause') {
        guideTarget = { x: CLAUSE_POS.x, y: CLAUSE_POS.y, color: '#ef4444' };
      } else if (questStageRef.current === 'active_missions') {
        const focus = focusedMissionRef.current;
        if (focus === 'presents') {
          const pCol = presentsRef.current.filter((pr) => pr.collected).length;
          const pDel = housesRef.current.filter((h) => h.delivered).length;
          if (pCol > pDel) {
            let bestH: VillageHouse | null = null;
            let bestD = Infinity;
            for (const h of housesRef.current) {
              if (h.delivered) continue;
              const d = Math.hypot(h.cx - p.x, h.cy + h.depth / 2 + 24 - p.y);
              if (d < bestD) {
                bestD = d;
                bestH = h;
              }
            }
            if (bestH) {
              guideTarget = {
                x: bestH.cx,
                y: bestH.cy + bestH.depth / 2 + 24,
                color: '#facc15',
              };
            }
          } else {
            let bestP: VillagePresent | null = null;
            let bestD = Infinity;
            for (const pr of presentsRef.current) {
              if (pr.collected) continue;
              const d = Math.hypot(pr.x - p.x, pr.y - p.y);
              if (d < bestD) {
                bestD = d;
                bestP = pr;
              }
            }
            if (bestP) guideTarget = { x: bestP.x, y: bestP.y, color: '#38bdf8' };
          }
        } else if (focus === 'lanterns') {
          let bestL: VillageLantern | null = null;
          let bestD = Infinity;
          for (const l of lanternsRef.current) {
            if (l.lit) continue;
            const d = Math.hypot(l.x - p.x, l.y - p.y);
            if (d < bestD) {
              bestD = d;
              bestL = l;
            }
          }
          if (bestL) guideTarget = { x: bestL.x, y: bestL.y, color: '#fb923c' };
        } else if (focus === 'cocoa') {
          const cCol = cocoaRef.current.filter((c) => c.collected).length;
          const cDel = npcsRef.current.filter((n) => n.receivedCocoa).length;
          if (cCol > cDel) {
            let bestN: VillageHelperNpc | null = null;
            let bestD = Infinity;
            for (const n of npcsRef.current) {
              if (n.receivedCocoa) continue;
              const d = Math.hypot(n.x - p.x, n.y - p.y);
              if (d < bestD) {
                bestD = d;
                bestN = n;
              }
            }
            if (bestN) guideTarget = { x: bestN.x, y: bestN.y, color: '#f97316' };
          } else {
            let bestC: VillageCocoaPickup | null = null;
            let bestD = Infinity;
            for (const c of cocoaRef.current) {
              if (c.collected) continue;
              const d = Math.hypot(c.x - p.x, c.y - p.y);
              if (d < bestD) {
                bestD = d;
                bestC = c;
              }
            }
            if (bestC) guideTarget = { x: bestC.x, y: bestC.y, color: '#fb7185' };
          }
        }
      }

      if (guideTarget) {
        const sx = camScreenX + guideTarget.x;
        const sy = camScreenY + guideTarget.y * TILT_Y;
        const margin = 86;
        if (sx < margin || sx > vw - margin || sy < margin || sy > vh - margin) {
          const ang = Math.atan2(sy - vh / 2, sx - vw / 2);
          const rx = vw / 2 - margin;
          const ry = vh / 2 - margin;
          const scale = Math.min(
            Math.abs(rx / (Math.cos(ang) || 0.0001)),
            Math.abs(ry / (Math.sin(ang) || 0.0001))
          );
          const ix = vw / 2 + Math.cos(ang) * scale;
          const iy = vh / 2 + Math.sin(ang) * scale;

          ctx.save();
          ctx.translate(ix, iy);
          ctx.rotate(ang);
          ctx.fillStyle = guideTarget.color;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-9, -8);
          ctx.lineTo(-5, 0);
          ctx.lineTo(-9, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [avatar, phase, showToast, spawnBurst, syncQuestCounts]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dialogueSpeaker) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const worldX = sx - (vw / 2 - cameraRef.current.x);
    const worldY = (sy - (vh / 2 - cameraRef.current.y * TILT_Y + 24)) / TILT_Y;

    for (const npc of npcsRef.current) {
      if (Math.hypot(worldX - npc.x, worldY - npc.y) <= 65) {
        if (Math.hypot(playerRef.current.x - npc.x, playerRef.current.y - npc.y) <= 135) {
          triggerNearbyInteraction();
          return;
        }
      }
    }

    playerRef.current.targetX = Math.max(-WORLD_HALF_W + 30, Math.min(WORLD_HALF_W - 30, worldX));
    playerRef.current.targetY = Math.max(-WORLD_HALF_H + 35, Math.min(WORLD_HALF_H - 30, worldY));
  };

  const handleEquipCubiomasHat = () => {
    sounds.playClick();
    onUpdateAvatar({ ...avatar, hat: 'cubiomas2026', customHatImg: undefined });
    setHatEquippedNotice(true);
  };

  const objectiveLabel = useMemo(() => {
    if (questStage === 'talk_start') return 'Talk to Cubio Clause in North Square';
    if (questStage === 'active_missions') {
      return 'Complete all 3 missions around Snowfall Village';
    }
    if (questStage === 'return_clause') {
      return 'All 3 missions complete — Return to Cubio Clause';
    }
    return 'Cubiomas 2026 Completed! Explore the village freely';
  }, [questStage]);

  // ================= STAGE 1: ZOOM-OUT AVATAR SHOWCASE + PLAY =================
  if (phase === 'showcase') {
    return (
      <div className="relative h-full min-h-screen w-full overflow-y-auto overflow-x-hidden flex flex-col items-center justify-center p-4 sm:p-8 text-white">
        <canvas ref={showcaseCanvasRef} className="fixed inset-0 pointer-events-none z-0" />

        <div className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between max-w-5xl mx-auto">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onBack();
            }}
            className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-white/15 hover:bg-white/25 border border-white/35 text-white text-xs font-bold flex items-center gap-2 shadow-lg transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {alreadyCompletedBefore && (
            <div className="px-3.5 py-1.5 rounded-2xl backdrop-blur-2xl bg-emerald-500/20 border border-emerald-300/45 text-emerald-100 text-xs font-bold flex items-center gap-1.5 shadow-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
              <span>Rewards Claimed</span>
            </div>
          )}
        </div>

        <div
          className={`relative z-10 w-full max-w-4xl rounded-3xl backdrop-blur-2xl bg-white/12 border border-white/35 shadow-2xl p-6 sm:p-10 mt-10 transition-all duration-700 ease-out ${
            showcaseReady ? 'scale-100 opacity-100' : 'scale-125 opacity-0'
          }`}
        >
          <div className="flex flex-col items-center text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl backdrop-blur-xl bg-sky-400/20 border border-sky-200/45 text-sky-100 text-xs font-black tracking-wider uppercase">
              <Snowflake className="w-3.5 h-3.5 text-sky-200" />
              <span>Expanded Winter Village</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-sm">
                Cubiofest 2026
              </h1>
              <p className="text-sm sm:text-base text-sky-100/85 max-w-xl mx-auto">
                Explore 9 cozy houses, wooden bridges, cocoa stalls, snowmen, and friendly villagers while completing 3 festive missions for Cubio Clause.
              </p>
            </div>

            <div className="relative py-4 px-8 rounded-3xl backdrop-blur-2xl bg-white/15 border border-white/40 shadow-xl flex flex-col items-center gap-3">
              <div className="relative">
                <div className="absolute -inset-6 rounded-full bg-sky-300/25 blur-2xl pointer-events-none" />
                <AvatarRenderer avatar={avatar} size={110} isMoving />
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-center">
                <span className="text-sm font-black text-white">{avatar.name || 'Player'}</span>
                {alreadyCompletedBefore && <Cubiomas2026Tag size="sm" />}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                resetVillageQuest();
                setPhase('playing');
              }}
              className="px-9 py-4 rounded-2xl backdrop-blur-2xl bg-gradient-to-r from-rose-500/85 via-red-500/85 to-amber-500/85 hover:from-rose-400/95 hover:to-amber-400/95 border border-white/60 text-white text-base font-black flex items-center gap-3 shadow-2xl transition transform hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{alreadyCompletedBefore ? 'Play Cubiofest Again' : 'Play Cubiofest'}</span>
            </button>

            <div className="w-full pt-2">
              <div className="text-[11px] font-black uppercase tracking-widest text-sky-100/75 mb-3">
                Exclusive Event Rewards
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/30 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl backdrop-blur-md bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <PetVisual petId="cubiomas_spirit" size={44} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white flex items-center gap-1">
                      <PawPrint className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span>Special Pet</span>
                    </div>
                    <div className="text-[11px] text-sky-100/80 truncate">Frostbell Reindeer</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/30 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl backdrop-blur-md bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <AvatarHatSvg hat="cubiomas2026" className="w-10 h-7" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Special Hat</span>
                    </div>
                    <div className="text-[11px] text-sky-100/80 truncate">Cubiofest 2026 Cap</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/30 flex items-center gap-3">
                  <div className="px-2 py-2 rounded-xl backdrop-blur-md bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <Cubiomas2026Tag size="xs" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <span>Profile Avatar Tag</span>
                    </div>
                    <div className="text-[11px] text-sky-100/80">Shown only on your profile</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= STAGE 2: 2.5D SLIGHTLY-TILTED TOP-DOWN WINTER VILLAGE =================
  return (
    <div className="relative w-screen h-screen overflow-hidden select-none bg-[#0b1930] text-white">
      <canvas
        ref={gameCanvasRef}
        onClick={handleCanvasClick}
        className="w-full h-full block cursor-crosshair"
      />

      {/* Top Glass HUD + Multi-Mission Tracker */}
      <div className="fixed top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-3 pointer-events-none">
        <div className="flex flex-col gap-2 pointer-events-auto max-w-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setPhase('showcase');
              }}
              className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-orange-600/80 hover:bg-orange-500/90 border border-orange-300/50 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-slate-900/45 border border-white/35 shadow-lg flex items-center gap-2.5">
              <Snowflake className="w-4 h-4 text-sky-300 shrink-0" />
              <div>
                <div className="text-xs font-black text-white">Cubiofest 2026 Village</div>
                <div className="text-[11px] text-sky-100/85">{objectiveLabel}</div>
              </div>
            </div>
          </div>

          {questStage !== 'talk_start' && (
            <div className="p-2.5 rounded-2xl backdrop-blur-2xl bg-slate-900/45 border border-white/35 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-200">
                  Village Missions (Click to Track)
                </span>
                <Compass className="w-3.5 h-3.5 text-sky-300" />
              </div>

              <button
                type="button"
                onClick={() => setFocusedMission('presents')}
                className={`w-full px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold flex items-center justify-between gap-2 border transition cursor-pointer ${
                  focusedMission === 'presents'
                    ? 'bg-sky-500/35 border-sky-200/70 text-white'
                    : 'bg-white/5 hover:bg-white/15 border-white/15 text-sky-100'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>1. Deliver Presents (Bag: {carryingCount})</span>
                </span>
                <span className={deliveredCount >= 9 ? 'text-emerald-300 font-black' : ''}>
                  {deliveredCount}/9
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFocusedMission('lanterns')}
                className={`w-full px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold flex items-center justify-between gap-2 border transition cursor-pointer ${
                  focusedMission === 'lanterns'
                    ? 'bg-amber-500/35 border-amber-200/70 text-white'
                    : 'bg-white/5 hover:bg-white/15 border-white/15 text-sky-100'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Flame className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                  <span>2. Relight Village Lanterns</span>
                </span>
                <span className={lanternsLitCount >= 8 ? 'text-emerald-300 font-black' : ''}>
                  {lanternsLitCount}/8
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFocusedMission('cocoa')}
                className={`w-full px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold flex items-center justify-between gap-2 border transition cursor-pointer ${
                  focusedMission === 'cocoa'
                    ? 'bg-rose-500/35 border-rose-200/70 text-white'
                    : 'bg-white/5 hover:bg-white/15 border-white/15 text-sky-100'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Coffee className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  <span>3. Serve Warm Cocoa (Mug: {carryingCocoaCount})</span>
                </span>
                <span className={cocoaDeliveredCount >= 4 ? 'text-emerald-300 font-black' : ''}>
                  {cocoaDeliveredCount}/4
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Controls Toggle & Quick Reset */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-slate-900/45 border border-white/35 shadow-lg hidden md:flex items-center gap-3 text-xs font-bold">
            <span>Found Gifts: {collectedCount}/9</span>
            <span className="text-white/30">|</span>
            <span>Cocoa Mugs: {cocoaCollectedCount}/4</span>
          </div>

          <button
            type="button"
            onClick={() => setShowDpad((v) => !v)}
            className={`px-3 py-2 rounded-2xl backdrop-blur-2xl border text-xs font-bold shadow-lg transition cursor-pointer ${
              showDpad
                ? 'bg-sky-500/45 border-sky-200/70 text-white'
                : 'bg-orange-600/75 hover:bg-orange-500/85 border-orange-300/50 text-white'
            }`}
          >
            Move Pad
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              resetVillageQuest();
            }}
            title="Restart Village Missions"
            className="p-2 rounded-2xl backdrop-blur-2xl bg-orange-600/75 hover:bg-orange-500/85 border border-orange-300/50 text-white shadow-lg transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Controls Tip */}
      <div className="fixed bottom-3 left-3 z-20 px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-900/40 border border-white/25 text-[11px] font-semibold text-sky-100/85 pointer-events-none hidden sm:block">
        WASD / Arrows or click anywhere to walk. Press E or Space to talk to villagers and light lanterns.
      </div>

      {/* Toast Feedback */}
      {toastText && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl backdrop-blur-2xl bg-sky-500/35 border border-white/55 text-white text-xs font-black shadow-xl pointer-events-none">
          {toastText}
        </div>
      )}

      {/* Contextual Interact Button */}
      {promptHint && !dialogueSpeaker && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[25]">
          <button
            type="button"
            onClick={triggerNearbyInteraction}
            className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-rose-500/75 hover:bg-rose-500/90 border border-white/60 text-white text-xs font-black flex items-center gap-2 shadow-2xl transition cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{promptHint}</span>
          </button>
        </div>
      )}

      {/* Optional On-Screen Blurred Glass D-Pad */}
      {showDpad && (
        <div className="fixed bottom-5 right-5 z-[25] p-2 rounded-3xl backdrop-blur-2xl bg-slate-900/40 border border-white/35 grid grid-cols-3 gap-1.5 shadow-xl">
          <div />
          <button
            type="button"
            onPointerDown={() => (dpadDirRef.current = { dx: 0, dy: -1 })}
            onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            className="w-10 h-10 rounded-xl backdrop-blur-md bg-white/20 active:bg-white/40 border border-white/35 flex items-center justify-center cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (dpadDirRef.current = { dx: -1, dy: 0 })}
            onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            className="w-10 h-10 rounded-xl backdrop-blur-md bg-white/20 active:bg-white/40 border border-white/35 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={triggerNearbyInteraction}
            className="w-10 h-10 rounded-xl backdrop-blur-md bg-amber-500/45 active:bg-amber-400/70 border border-white/45 text-[10px] font-black flex items-center justify-center cursor-pointer"
          >
            Act
          </button>
          <button
            type="button"
            onPointerDown={() => (dpadDirRef.current = { dx: 1, dy: 0 })}
            onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            className="w-10 h-10 rounded-xl backdrop-blur-md bg-white/20 active:bg-white/40 border border-white/35 flex items-center justify-center cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (dpadDirRef.current = { dx: 0, dy: 1 })}
            onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
            className="w-10 h-10 rounded-xl backdrop-blur-md bg-white/20 active:bg-white/40 border border-white/35 flex items-center justify-center cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <div />
        </div>
      )}

      {/* Blurred Glass Dialogue Overlay (Cubio Clause & Village Helpers) */}
      {dialogueSpeaker && !rewardBannerOpen && (
        <div className="fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
          <div className="w-full max-w-xl rounded-3xl backdrop-blur-2xl bg-slate-900/65 border border-white/45 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/25 border border-rose-300/45 shrink-0">
                <AvatarRenderer
                  avatar={{
                    ...cubioAvatar,
                    color: dialogueSpeaker.color,
                    hat: dialogueSpeaker.hat,
                    name: dialogueSpeaker.name,
                  }}
                  size={52}
                  hideSkin
                />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black text-white">{dialogueSpeaker.name}</span>
                  <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-rose-500/30 border border-rose-300/50 text-[10px] font-black text-rose-100 uppercase tracking-wider">
                    {dialogueSpeaker.role}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                  {dialogueSpeaker.body}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={triggerNearbyInteraction}
                className="px-5 py-2 rounded-2xl backdrop-blur-xl bg-rose-500/80 hover:bg-rose-400/90 border border-white/55 text-white text-xs font-black shadow-lg transition cursor-pointer"
              >
                {dialogueSpeaker.kind === 'clause_intro'
                  ? 'Accept 3 Missions'
                  : dialogueSpeaker.kind === 'clause_complete'
                  ? 'View Rewards'
                  : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quest Completion Reward Modal (Blurred Glass) */}
      {rewardBannerOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/45">
          <div className="w-full max-w-lg rounded-3xl backdrop-blur-2xl bg-white/15 border border-white/45 p-6 sm:p-7 shadow-2xl space-y-5 text-white">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-2xl backdrop-blur-xl bg-emerald-500/25 border border-emerald-300/50 text-emerald-100 text-xs font-black">
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Cubiofest 2026 Complete</span>
              </div>
              <h2 className="text-2xl font-black tracking-tight">
                Your Cubiofest Rewards Are Unlocked
              </h2>
              <p className="text-xs text-sky-100/85">
                All three Cubiofest 2026 exclusives have been saved to your account.
              </p>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/12 border border-white/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl backdrop-blur-md bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <PetVisual petId="cubiomas_spirit" size={44} />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white">Frostbell Reindeer</div>
                    <div className="text-[11px] text-sky-100/80">
                      Mythic special pet added to your Pet Storage
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-sky-500/30 border border-sky-200/45 text-[10px] font-black text-sky-100">
                  Pet Unlocked
                </span>
              </div>

              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/12 border border-white/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl backdrop-blur-md bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <AvatarHatSvg hat="cubiomas2026" className="w-10 h-7" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white">Cubiofest 2026 Hat</div>
                    <div className="text-[11px] text-sky-100/80">
                      Unlocked in your Avatar Customizer
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEquipCubiomasHat}
                  className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-amber-500/75 hover:bg-amber-400/90 border border-white/55 text-[11px] font-black text-white transition cursor-pointer shrink-0"
                >
                  {hatEquippedNotice || avatar.hat === 'cubiomas2026' ? 'Equipped' : 'Equip Hat'}
                </button>
              </div>

              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/12 border border-white/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl backdrop-blur-md bg-white/15 border border-white/30 flex flex-col items-center gap-1 shrink-0">
                    <AvatarRenderer
                      avatar={hatEquippedNotice ? { ...avatar, hat: 'cubiomas2026' } : avatar}
                      size={36}
                    />
                    <Cubiomas2026Tag size="xs" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white">Cubiofest 2026 Avatar Tag</div>
                    <div className="text-[11px] text-sky-100/80">
                      Displayed on your avatar only when viewing your own profile
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setRewardBannerOpen(false);
                }}
                className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/40 text-xs font-bold text-white transition cursor-pointer"
              >
                Keep Exploring Village
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onBack();
                }}
                className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-400/90 border border-white/55 text-xs font-black text-white flex items-center gap-1.5 shadow-lg transition cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Return Home</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
