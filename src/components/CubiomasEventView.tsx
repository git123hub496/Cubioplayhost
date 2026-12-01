import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Crown,
  Gift,
  Home,
  MapPin,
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
type QuestStage = 'talk_start' | 'gather_deliver' | 'return_clause' | 'completed';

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

interface VillageTree {
  id: string;
  x: number;
  y: number;
  scale: number;
  hasLights: boolean;
}

interface VillageLantern {
  id: string;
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

const WORLD_HALF_W = 860;
const WORLD_HALF_H = 680;
// Slightly tilted top-down perspective compression on ground Y axis
const TILT_Y = 0.78;
const CLAUSE_POS = { x: 0, y: -185 };

function createInitialHouses(): VillageHouse[] {
  return [
    {
      id: 'house_pinecrest',
      name: 'Pinecrest Cottage',
      cx: -470,
      cy: -310,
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
      id: 'house_frostbrook',
      name: 'Frostbrook Manor',
      cx: 470,
      cy: -295,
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
      id: 'house_maplehearth',
      name: 'Maple Hearth Cabin',
      cx: -490,
      cy: 270,
      width: 162,
      depth: 104,
      wallHeight: 56,
      roofHeight: 46,
      wallColor: '#b45309',
      wallShade: '#78350f',
      roofColor: '#166534',
      trimColor: '#fde68a',
      doorColor: '#991b1b',
      delivered: false,
    },
    {
      id: 'house_starlight',
      name: 'Starlight Lodge',
      cx: 485,
      cy: 280,
      width: 166,
      depth: 106,
      wallHeight: 58,
      roofHeight: 47,
      wallColor: '#3f6212',
      wallShade: '#365314',
      roofColor: '#be123c',
      trimColor: '#fef9c3',
      doorColor: '#b45309',
      delivered: false,
    },
    {
      id: 'house_hollybell',
      name: 'Hollybell Home',
      cx: 0,
      cy: 455,
      width: 176,
      depth: 108,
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
    { id: 'gift_1', x: -255, y: -390, boxColor: '#ef4444', ribbonColor: '#fde047', collected: false },
    { id: 'gift_2', x: 280, y: -420, boxColor: '#10b981', ribbonColor: '#fef08a', collected: false },
    { id: 'gift_3', x: -640, y: 15, boxColor: '#0284c7', ribbonColor: '#f8fafc', collected: false },
    { id: 'gift_4', x: 645, y: 20, boxColor: '#a855f7', ribbonColor: '#fde047', collected: false },
    { id: 'gift_5', x: -205, y: 425, boxColor: '#f59e0b', ribbonColor: '#dc2626', collected: false },
  ];
}

const VILLAGE_TREES: VillageTree[] = [
  { id: 't_plaza', x: -135, y: -235, scale: 1.35, hasLights: true },
  { id: 't1', x: -720, y: -490, scale: 1.15, hasLights: false },
  { id: 't2', x: -655, y: -415, scale: 0.95, hasLights: true },
  { id: 't3', x: -315, y: -515, scale: 1.1, hasLights: false },
  { id: 't4', x: 20, y: -520, scale: 1.2, hasLights: true },
  { id: 't5', x: 320, y: -510, scale: 1.05, hasLights: false },
  { id: 't6', x: 685, y: -455, scale: 1.2, hasLights: true },
  { id: 't7', x: 735, y: -210, scale: 0.95, hasLights: false },
  { id: 't8', x: -745, y: -150, scale: 1.05, hasLights: false },
  { id: 't9', x: -735, y: 180, scale: 1.15, hasLights: true },
  { id: 't10', x: 745, y: 175, scale: 1.1, hasLights: false },
  { id: 't11', x: -685, y: 495, scale: 1.2, hasLights: true },
  { id: 't12', x: -290, y: 540, scale: 0.95, hasLights: false },
  { id: 't13', x: 280, y: 535, scale: 1.1, hasLights: true },
  { id: 't14', x: 690, y: 485, scale: 1.15, hasLights: false },
  { id: 't15', x: -275, y: 15, scale: 0.9, hasLights: true },
  { id: 't16', x: 255, y: 145, scale: 0.95, hasLights: false },
];

const VILLAGE_LANTERNS: VillageLantern[] = [
  { id: 'l1', x: -115, y: -105 },
  { id: 'l2', x: 115, y: -105 },
  { id: 'l3', x: -335, y: -200 },
  { id: 'l4', x: 335, y: -195 },
  { id: 'l5', x: -345, y: 215 },
  { id: 'l6', x: 345, y: 215 },
  { id: 'l7', x: -115, y: 315 },
  { id: 'l8', x: 115, y: 315 },
];

const SNOW_MOUNDS: VillageSnowMound[] = [
  { x: -180, y: -330, rx: 68, ry: 28 },
  { x: 185, y: -345, rx: 74, ry: 30 },
  { x: -610, y: -115, rx: 60, ry: 24 },
  { x: 615, y: -125, rx: 65, ry: 26 },
  { x: -615, y: 140, rx: 58, ry: 24 },
  { x: 610, y: 155, rx: 64, ry: 26 },
  { x: -195, y: 310, rx: 54, ry: 22 },
  { x: 195, y: 325, rx: 58, ry: 24 },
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

  // Quest & dialogue UI states
  const [questStage, setQuestStage] = useState<QuestStage>('talk_start');
  const [collectedCount, setCollectedCount] = useState(0);
  const [deliveredCount, setDeliveredCount] = useState(0);
  const [carryingCount, setCarryingCount] = useState(0);
  const [dialogueMode, setDialogueMode] = useState<'none' | 'intro' | 'reminder' | 'complete'>('none');
  const [rewardBannerOpen, setRewardBannerOpen] = useState(false);
  const [promptHint, setPromptHint] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [showDpad, setShowDpad] = useState(false);
  const [hatEquippedNotice, setHatEquippedNotice] = useState(false);

  const showcaseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mutable simulation refs so animation frame runs smoothly at 60fps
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
  const questStageRef = useRef<QuestStage>('talk_start');
  const dialogueModeRef = useRef<'none' | 'intro' | 'reminder' | 'complete'>('none');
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
    dialogueModeRef.current = dialogueMode;
  }, [dialogueMode]);

  useEffect(() => {
    questStageRef.current = questStage;
  }, [questStage]);

  // Smooth zoom-out showcase entrance on mount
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

  const spawnBurst = useCallback((x: number, y: number, colorA: string, colorB: string, count = 24) => {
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
  }, []);

  const syncQuestCounts = useCallback(() => {
    const col = presentsRef.current.filter((p) => p.collected).length;
    const del = housesRef.current.filter((h) => h.delivered).length;
    setCollectedCount(col);
    setDeliveredCount(del);
    setCarryingCount(Math.max(0, col - del));
    if (questStageRef.current === 'gather_deliver' && del >= housesRef.current.length) {
      questStageRef.current = 'return_clause';
      setQuestStage('return_clause');
      showToast('All 5 houses delivered! Return to Cubio Clause.');
    }
  }, [showToast]);

  const finishQuestAndGrantRewards = useCallback(async () => {
    questStageRef.current = 'completed';
    setQuestStage('completed');
    setDialogueMode('complete');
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
    setDialogueMode('none');
    setRewardBannerOpen(false);
    setCollectedCount(0);
    setDeliveredCount(0);
    setCarryingCount(0);
    setPromptHint(null);
  }, []);

  // Interaction triggered by E, Space, or HUD button
  const triggerNearbyInteraction = useCallback(() => {
    const p = playerRef.current;
    const distClause = Math.hypot(p.x - CLAUSE_POS.x, p.y - CLAUSE_POS.y);

    if (dialogueModeRef.current !== 'none') {
      if (dialogueModeRef.current === 'intro') {
        sounds.playClick();
        setDialogueMode('none');
        if (questStageRef.current === 'talk_start') {
          questStageRef.current = 'gather_deliver';
          setQuestStage('gather_deliver');
          showToast('Quest started: Gather 5 presents and deliver them to the 5 houses!');
        }
      } else if (dialogueModeRef.current === 'reminder') {
        sounds.playClick();
        setDialogueMode('none');
      } else if (dialogueModeRef.current === 'complete') {
        sounds.playClick();
        setDialogueMode('none');
      }
      return;
    }

    if (distClause <= 105) {
      sounds.playClick();
      if (questStageRef.current === 'talk_start') {
        setDialogueMode('intro');
      } else if (questStageRef.current === 'gather_deliver') {
        setDialogueMode('reminder');
      } else if (questStageRef.current === 'return_clause') {
        void finishQuestAndGrantRewards();
      } else {
        setDialogueMode('complete');
        setRewardBannerOpen(true);
      }
      return;
    }

    // Check house doorstep delivery manually as well
    if (questStageRef.current === 'gather_deliver') {
      const col = presentsRef.current.filter((pr) => pr.collected).length;
      const del = housesRef.current.filter((h) => h.delivered).length;
      const carrying = col - del;
      if (carrying > 0) {
        for (const h of housesRef.current) {
          if (h.delivered) continue;
          const doorX = h.cx;
          const doorY = h.cy + h.depth / 2 + 24;
          if (Math.hypot(p.x - doorX, p.y - doorY) <= 64) {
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
  }, [finishQuestAndGrantRewards, showToast, spawnBurst, syncQuestCounts]);

  // Showcase ambient snowfall backdrop
  useEffect(() => {
    if (phase !== 'showcase') return;
    const canvas = showcaseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const flakes: SnowParticle[] = Array.from({ length: 85 }, () => ({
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

      // Soft aurora winter sheen
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.36, Math.max(w, h) * 0.52);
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

  // Keyboard listeners for 2.5D village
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
      if (k === 'escape') {
        if (dialogueModeRef.current !== 'none') {
          setDialogueMode('none');
        }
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

    const snowParticles: SnowParticle[] = Array.from({ length: 130 }, () => ({
      x: (Math.random() - 0.5) * 2000,
      y: (Math.random() - 0.5) * 1600,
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

      // Houses solid footprints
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

      // Trees & Clause trunk colliders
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

      // Pond gentle ice collision or allow skating! Allowing skating over frozen pond feels magical!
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
      ctx.ellipse(cx, cy, rx, ry * TILT_Y, 0, 0, Math.PI * 2);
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
      // Soft snow curb border
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = widthPx + 10;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1] * TILT_Y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1] * TILT_Y);
      }
      ctx.stroke();
      // Frosted cobblestone track
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = widthPx;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = widthPx - 14;
      ctx.stroke();
      ctx.restore();
    };

    const drawHouse = (h: VillageHouse, timeSec: number, canDeliverHere: boolean) => {
      const gx = h.cx;
      const gy = h.cy * TILT_Y;
      const halfW = h.width / 2;
      const halfScreenD = (h.depth * TILT_Y) / 2;

      // Ground shadow
      drawTiltedOval(h.cx + 12, h.cy + 14, halfW + 16, h.depth / 2 + 12, 'rgba(15, 23, 42, 0.25)');

      // Front visible facade (2.5D tilted wall rising upward from ground front line)
      const wallTopY = gy + halfScreenD - h.wallHeight;
      const wallBotY = gy + halfScreenD;

      // Side bevel shadow for 2.5D depth
      ctx.fillStyle = h.wallShade;
      ctx.fillRect(gx - halfW, gy - halfScreenD - h.wallHeight + 10, h.width, h.depth * TILT_Y + h.wallHeight - 10);

      // Front facade face
      ctx.fillStyle = h.wallColor;
      ctx.beginPath();
      ctx.roundRect(gx - halfW, wallTopY, h.width, h.wallHeight, [4, 4, 6, 6]);
      ctx.fill();
      ctx.strokeStyle = h.trimColor;
      ctx.lineWidth = 2;
      ctx.stroke();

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
      // Brass doorknob & wreath
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(gx + 6, wallBotY - 16, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = h.delivered ? '#fde047' : '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, wallBotY - 22, 6, 0, Math.PI * 2);
      ctx.stroke();

      // Warm glowing hearth windows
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
        // Window mullions
        ctx.beginPath();
        ctx.moveTo(wx + 13, wy);
        ctx.lineTo(wx + 13, wy + 20);
        ctx.moveTo(wx, wy + 10);
        ctx.lineTo(wx + 26, wy + 10);
        ctx.stroke();
      }

      // Chimney (top right of roof)
      const chimX = gx + halfW * 0.45;
      const chimY = gy - halfScreenD - h.wallHeight - h.roofHeight * 0.4;
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(chimX - 9, chimY - 18, 18, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(chimX - 11, chimY - 21, 22, 6, 3);
      ctx.fill();

      // 2.5D Pitched Overhanging Winter Roof
      const roofBaseFrontY = wallTopY + 6;
      const roofBaseBackY = gy - halfScreenD - h.wallHeight + 6;
      const ridgeY = (roofBaseFrontY + roofBaseBackY) / 2 - h.roofHeight;
      const overhang = 14;

      // Back slope (dark/frosted)
      ctx.fillStyle = h.roofColor;
      ctx.beginPath();
      ctx.moveTo(gx - halfW - overhang, roofBaseFrontY);
      ctx.lineTo(gx - halfW * 0.72, ridgeY);
      ctx.lineTo(gx + halfW * 0.72, ridgeY);
      ctx.lineTo(gx + halfW + overhang, roofBaseFrontY);
      ctx.closePath();
      ctx.fill();

      // Thick blanket of snow covering the sloped roof
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gx - halfW - overhang, roofBaseFrontY);
      ctx.quadraticCurveTo(gx - halfW * 0.9, ridgeY + 6, gx - halfW * 0.72, ridgeY - 3);
      ctx.lineTo(gx + halfW * 0.72, ridgeY - 3);
      ctx.quadraticCurveTo(gx + halfW * 0.9, ridgeY + 6, gx + halfW + overhang, roofBaseFrontY);
      // Scalloped eaves
      for (let i = 6; i >= 0; i--) {
        const sx = gx - halfW - overhang + ((h.width + overhang * 2) * i) / 6;
        ctx.quadraticCurveTo(sx + 8, roofBaseFrontY + 8, sx, roofBaseFrontY + (i % 2 === 0 ? 3 : 0));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // House nameplate pill
      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      const label = h.delivered ? `${h.name} (Delivered)` : h.name;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = h.delivered ? 'rgba(16, 185, 129, 0.78)' : 'rgba(15, 23, 42, 0.68)';
      ctx.strokeStyle = h.delivered ? 'rgba(167, 243, 208, 0.9)' : 'rgba(255, 255, 255, 0.45)';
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

      // Delivery Doorstep Beacon
      const doorWorldY = h.cy + h.depth / 2 + 24;
      const doorScreenY = doorWorldY * TILT_Y;
      if (!h.delivered && questStageRef.current === 'gather_deliver') {
        const pulse = 1 + Math.sin(timeSec * 4.5) * 0.14;
        ctx.save();
        ctx.strokeStyle = canDeliverHere ? 'rgba(250, 204, 21, 0.95)' : 'rgba(56, 189, 248, 0.65)';
        ctx.fillStyle = canDeliverHere ? 'rgba(250, 204, 21, 0.24)' : 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(gx, doorScreenY, 28 * pulse, 20 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawPineTree = (t: VillageTree, timeSec: number) => {
      const gx = t.x;
      const gy = t.y * TILT_Y;
      const s = t.scale;

      drawTiltedOval(t.x + 6, t.y + 4, 26 * s, 18 * s, 'rgba(15, 23, 42, 0.24)');

      // Trunk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 6 * s, gy - 16 * s, 12 * s, 18 * s);

      // Layered pine boughs + snow caps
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

        // Frosted snow tip
        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.moveTo(gx, gy + tier.yOff - tier.h);
        ctx.lineTo(gx + tier.w * 0.56, gy + tier.yOff - tier.h * 0.44);
        ctx.quadraticCurveTo(gx, gy + tier.yOff - tier.h * 0.34, gx - tier.w * 0.56, gy + tier.yOff - tier.h * 0.44);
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
      // Warm amber snow halo
      const glow = ctx.createRadialGradient(gx, gy - 8, 4, gx, gy, 72);
      glow.addColorStop(0, `rgba(253, 224, 71, ${0.28 + Math.sin(timeSec * 4 + gx) * 0.04})`);
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 72, 54, 0, 0, Math.PI * 2);
      ctx.fill();

      drawTiltedOval(l.x, l.y, 8, 6, 'rgba(15, 23, 42, 0.3)');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx - 2.5, gy - 44, 5, 44);
      ctx.fillStyle = '#fef08a';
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

      // Beacon ring on snow
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(gx, pr.y * TILT_Y, 22, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Wrapped box
      ctx.fillStyle = pr.boxColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx - 13, gy - 24, 26, 22, 4);
      ctx.fill();
      ctx.stroke();

      // Ribbon cross
      ctx.fillStyle = pr.ribbonColor;
      ctx.fillRect(gx - 3, gy - 24, 6, 22);
      ctx.fillRect(gx - 13, gy - 15, 26, 5);
      // Bow loops
      ctx.beginPath();
      ctx.ellipse(gx - 5, gy - 26, 5, 3, -0.3, 0, Math.PI * 2);
      ctx.ellipse(gx + 5, gy - 26, 5, 3, 0.3, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawCubioClause = (timeSec: number) => {
      const gx = CLAUSE_POS.x;
      const gy = CLAUSE_POS.y * TILT_Y;
      const bounce = Math.sin(timeSec * 2.5) * 1.8;

      drawTiltedOval(CLAUSE_POS.x, CLAUSE_POS.y + 4, 25, 16, 'rgba(15, 23, 42, 0.3)');

      const clauseAvatar: AvatarConfig = {
        ...cubioAvatarRef.current,
        hat: 'santa',
        name: 'Cubio Clause',
      };
      drawCharacterAvatar(
        ctx,
        gx - 20,
        gy - 40 + bounce,
        40,
        40,
        playerRef.current.x < CLAUSE_POS.x ? 'left' : 'right',
        1,
        1,
        clauseAvatar,
        undefined,
        false,
        1,
        true
      );

      // Red festive coat trim & fluffy white Santa beard overlay
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(gx - 19, gy - 12 + bounce, 38, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(gx - 19, gy - 14 + bounce, 38, 4, 2);
      ctx.fill();
      // White beard puff
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx - 7, gy - 10 + bounce, 6.5, 0, Math.PI * 2);
      ctx.arc(gx, gy - 8 + bounce, 7.5, 0, Math.PI * 2);
      ctx.arc(gx + 7, gy - 10 + bounce, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Quest status exclamation / check badge floating above Cubio Clause
      const stage = questStageRef.current;
      let markerText = '';
      let markerColor = '#facc15';
      if (stage === 'talk_start') markerText = '!';
      else if (stage === 'return_clause') {
        markerText = '?';
        markerColor = '#4ade80';
      }
      if (markerText) {
        const my = gy - 68 + Math.sin(timeSec * 4) * 4;
        ctx.fillStyle = markerColor;
        ctx.beginPath();
        ctx.arc(gx, my, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(markerText, gx, my + 0.5);
      }

      // Floating nameplate
      ctx.save();
      ctx.font = 'bold 12px sans-serif';
      const label = 'Cubio Clause';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.78)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(gx - tw / 2 - 10, gy - 88, tw + 20, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, gx, gy - 78);
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      const timeSec = now / 1000;
      last = now;

      const p = playerRef.current;
      const dialogueOpen = dialogueModeRef.current !== 'none';

      // 1. Player Movement (Keyboard + D-pad + Click-to-walk)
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

      const speed = 235;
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
          if (footprintsRef.current.length > 48) footprintsRef.current.shift();
        }
      } else {
        p.walkPhase = 0;
      }

      // 2. Chimney smoke puffs
      if (now - lastSmokeSpawnRef.current > 240) {
        lastSmokeSpawnRef.current = now;
        for (const h of housesRef.current) {
          if (Math.random() < 0.65) {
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
              alpha: 0.55,
              vy: -22 - Math.random() * 14,
              vx: 7 + Math.random() * 9,
            });
          }
        }
        if (smokeRef.current.length > 60) smokeRef.current.splice(0, smokeRef.current.length - 60);
      }
      for (const s of smokeRef.current) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += dt * 5;
        s.alpha -= dt * 0.24;
      }
      smokeRef.current = smokeRef.current.filter((s) => s.alpha > 0.02);

      // 3. Auto-collect presents & auto-deliver on touch when quest active
      if (questStageRef.current === 'gather_deliver') {
        let changed = false;
        for (const pr of presentsRef.current) {
          if (pr.collected) continue;
          if (Math.hypot(p.x - pr.x, p.y - pr.y) <= 38) {
            pr.collected = true;
            changed = true;
            sounds.playCoin();
            spawnBurst(pr.x, pr.y, pr.boxColor, pr.ribbonColor, 20);
            showToast('Collected a winter present!');
          }
        }
        if (changed) syncQuestCounts();

        const col = presentsRef.current.filter((pr) => pr.collected).length;
        const del = housesRef.current.filter((h) => h.delivered).length;
        if (col > del) {
          for (const h of housesRef.current) {
            if (h.delivered) continue;
            const doorX = h.cx;
            const doorY = h.cy + h.depth / 2 + 24;
            if (Math.hypot(p.x - doorX, p.y - doorY) <= 44) {
              h.delivered = true;
              sounds.playCheckpoint();
              spawnBurst(doorX, doorY - 12, '#fde047', '#38bdf8', 26);
              showToast(`Delivered present to ${h.name}!`);
              syncQuestCounts();
              break;
            }
          }
        }
      }

      // 4. Contextual interaction prompt hint
      const distClause = Math.hypot(p.x - CLAUSE_POS.x, p.y - CLAUSE_POS.y);
      let hint: string | null = null;
      if (dialogueModeRef.current === 'none') {
        if (distClause <= 105) {
          hint =
            questStageRef.current === 'return_clause'
              ? 'Press E / Space to turn in quest to Cubio Clause'
              : 'Press E / Space to talk to Cubio Clause';
        } else if (questStageRef.current === 'gather_deliver') {
          const col = presentsRef.current.filter((pr) => pr.collected).length;
          const del = housesRef.current.filter((h) => h.delivered).length;
          if (col > del) {
            for (const h of housesRef.current) {
              if (!h.delivered) {
                const doorX = h.cx;
                const doorY = h.cy + h.depth / 2 + 24;
                if (Math.hypot(p.x - doorX, p.y - doorY) <= 64) {
                  hint = `Press E or walk onto porch to deliver to ${h.name}`;
                  break;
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

      // Smooth camera follow
      cameraRef.current.x += (p.x - cameraRef.current.x) * Math.min(1, dt * 7);
      cameraRef.current.y += (p.y - cameraRef.current.y) * Math.min(1, dt * 7);

      // 6. Render 2.5D Tilted Top-Down Scene
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Crisp winter sky-edge backdrop outside village borders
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

      // Frosted village pathways (North Square hub -> all 5 cottages)
      drawTiltedOval(0, -85, 195, 145, '#cbd5e1', '#94a3b8', 3);
      drawTiltedOval(0, -85, 172, 124, '#e2e8f0');
      drawSnowyPath(
        [
          [-145, -145],
          [-470, -185],
        ],
        46
      );
      drawSnowyPath(
        [
          [145, -145],
          [470, -175],
        ],
        46
      );
      drawSnowyPath(
        [
          [-155, 25],
          [-490, 395],
        ],
        46
      );
      drawSnowyPath(
        [
          [155, 25],
          [485, 405],
        ],
        46
      );
      drawSnowyPath(
        [
          [0, 55],
          [0, 565],
        ],
        48
      );
      drawSnowyPath(
        [
          [-490, -185],
          [-490, 395],
        ],
        36
      );
      drawSnowyPath(
        [
          [470, -175],
          [485, 405],
        ],
        36
      );

      // Frozen Skating Pond (East Plaza)
      drawTiltedOval(275, -15, 92, 62, '#bae6fd', '#f8fafc', 5);
      drawTiltedOval(265, -22, 62, 34, 'rgba(255, 255, 255, 0.35)');

      // Soft Snowdrift Mounds
      for (const m of SNOW_MOUNDS) {
        drawTiltedOval(m.x, m.y, m.rx, m.ry, '#f8fafc', '#bae6fd', 1.8);
      }

      // Footprints in snow
      for (const fp of footprintsRef.current) {
        ctx.fillStyle = `rgba(148, 163, 184, ${fp.alpha})`;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y * TILT_Y, 4.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Y-Sorted Renderables for crisp 2.5D tilted top-down occlusion
      const renderables: { zY: number; draw: () => void }[] = [];

      const colTotal = presentsRef.current.filter((pr) => pr.collected).length;
      const delTotal = housesRef.current.filter((h) => h.delivered).length;
      const hasGiftToDeliver = colTotal > delTotal;

      for (const h of housesRef.current) {
        renderables.push({
          zY: h.cy + h.depth / 2,
          draw: () => drawHouse(h, timeSec, hasGiftToDeliver),
        });
      }

      for (const t of VILLAGE_TREES) {
        renderables.push({
          zY: t.y,
          draw: () => drawPineTree(t, timeSec),
        });
      }

      for (const l of VILLAGE_LANTERNS) {
        renderables.push({
          zY: l.y,
          draw: () => drawLantern(l, timeSec),
        });
      }

      if (questStageRef.current === 'gather_deliver') {
        for (const pr of presentsRef.current) {
          if (pr.collected) continue;
          renderables.push({
            zY: pr.y,
            draw: () => drawPresent(pr, timeSec),
          });
        }
      }

      renderables.push({
        zY: CLAUSE_POS.y,
        draw: () => drawCubioClause(timeSec),
      });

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

      // Chimney smoke
      for (const s of smokeRef.current) {
        ctx.fillStyle = `rgba(241, 245, 249, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Target click marker
      if (p.targetX !== null && p.targetY !== null) {
        const ringScale = 0.75 + Math.sin(timeSec * 6) * 0.2;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.targetX, p.targetY * TILT_Y, 16 * ringScale, 11 * ringScale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Celebration bursts
      for (const b of burstsRef.current) {
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        ctx.fillStyle = b.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(b.x, b.y * TILT_Y - b.z, b.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Ambient falling village snow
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

      // Screen-space directional guide arrow toward nearest active objective
      let guideTarget: { x: number; y: number; label: string; color: string } | null = null;
      if (questStageRef.current === 'talk_start' || questStageRef.current === 'return_clause') {
        guideTarget = {
          x: CLAUSE_POS.x,
          y: CLAUSE_POS.y,
          label: 'Cubio Clause',
          color: '#ef4444',
        };
      } else if (questStageRef.current === 'gather_deliver') {
        const col = presentsRef.current.filter((pr) => pr.collected).length;
        const del = housesRef.current.filter((h) => h.delivered).length;
        if (col > del) {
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
              label: bestH.name,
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
          if (bestP) {
            guideTarget = {
              x: bestP.x,
              y: bestP.y,
              label: 'Present',
              color: '#38bdf8',
            };
          }
        }
      }

      if (guideTarget) {
        const sx = camScreenX + guideTarget.x;
        const sy = camScreenY + guideTarget.y * TILT_Y;
        const margin = 82;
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
    if (dialogueMode !== 'none') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const worldX = sx - (vw / 2 - cameraRef.current.x);
    const worldY = (sy - (vh / 2 - cameraRef.current.y * TILT_Y + 24)) / TILT_Y;

    // Clicking near Cubio Clause when already close triggers dialogue right away
    if (Math.hypot(worldX - CLAUSE_POS.x, worldY - CLAUSE_POS.y) <= 65) {
      if (Math.hypot(playerRef.current.x - CLAUSE_POS.x, playerRef.current.y - CLAUSE_POS.y) <= 135) {
        triggerNearbyInteraction();
        return;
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
    if (questStage === 'gather_deliver') {
      return `Gather & deliver presents (${deliveredCount}/5 houses, carrying ${carryingCount})`;
    }
    if (questStage === 'return_clause') return 'All presents delivered — Return to Cubio Clause';
    return 'Cubiomas 2026 Completed! Explore the village freely';
  }, [carryingCount, deliveredCount, questStage]);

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

        {/* Zoom-out container: starts zoomed in around avatar, settles into full event showcase */}
        <div
          className={`relative z-10 w-full max-w-4xl rounded-3xl backdrop-blur-2xl bg-white/12 border border-white/35 shadow-2xl p-6 sm:p-10 mt-10 transition-all duration-700 ease-out ${
            showcaseReady ? 'scale-100 opacity-100' : 'scale-125 opacity-0'
          }`}
        >
          <div className="flex flex-col items-center text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl backdrop-blur-xl bg-sky-400/20 border border-sky-200/45 text-sky-100 text-xs font-black tracking-wider uppercase">
              <Snowflake className="w-3.5 h-3.5 text-sky-200" />
              <span>Winter Village Event</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-sm">
                Cubiomas 2026
              </h1>
              <p className="text-sm sm:text-base text-sky-100/85 max-w-xl mx-auto">
                Step into Snowfall Village, talk to Cubio Clause, gather scattered holiday presents, and deliver them to every frosted cottage.
              </p>
            </div>

            {/* Zoomed-out Player Avatar Showcase Pedestal */}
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

            {/* Play Action Button */}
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
              <span>{alreadyCompletedBefore ? 'Play Cubiomas Again' : 'Play Cubiomas'}</span>
            </button>

            {/* Exclusive Rewards Preview */}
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
                    <div className="text-[11px] text-sky-100/80 truncate">Cubiomas 2026 Cap</div>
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

      {/* Top Glass HUD */}
      <div className="fixed top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setPhase('showcase');
            }}
            className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-slate-900/45 hover:bg-slate-900/65 border border-white/35 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-slate-900/45 border border-white/35 shadow-lg flex items-center gap-2.5">
            <Snowflake className="w-4 h-4 text-sky-300 shrink-0" />
            <div>
              <div className="text-xs font-black text-white">Cubiomas 2026 Village</div>
              <div className="text-[11px] text-sky-100/85">{objectiveLabel}</div>
            </div>
          </div>
        </div>

        {/* Present & Delivery Counters + Controls Toggle */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-slate-900/45 border border-white/35 shadow-lg flex items-center gap-3 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-sky-200">
              <Gift className="w-3.5 h-3.5 text-amber-300" />
              <span>Carrying: {carryingCount}</span>
            </span>
            <span className="text-white/30">|</span>
            <span className="flex items-center gap-1.5 text-emerald-200">
              <MapPin className="w-3.5 h-3.5 text-emerald-300" />
              <span>Houses: {deliveredCount}/5</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowDpad((v) => !v)}
            className={`px-3 py-2 rounded-2xl backdrop-blur-2xl border text-xs font-bold shadow-lg transition cursor-pointer ${
              showDpad
                ? 'bg-sky-500/45 border-sky-200/70 text-white'
                : 'bg-slate-900/45 hover:bg-slate-900/65 border-white/35 text-white'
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
            title="Restart Village Quest"
            className="p-2 rounded-2xl backdrop-blur-2xl bg-slate-900/45 hover:bg-slate-900/65 border border-white/35 text-white shadow-lg transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Controls Tip */}
      <div className="fixed bottom-3 left-3 z-20 px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-900/40 border border-white/25 text-[11px] font-semibold text-sky-100/85 pointer-events-none hidden sm:block">
        Move with WASD / Arrows or click anywhere in the village. Press E or Space near Cubio Clause.
      </div>

      {/* Toast Feedback */}
      {toastText && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl backdrop-blur-2xl bg-sky-500/35 border border-white/55 text-white text-xs font-black shadow-xl pointer-events-none">
          {toastText}
        </div>
      )}

      {/* Contextual Interact Button */}
      {promptHint && dialogueMode === 'none' && (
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

      {/* Cubio Clause Blurred Glass Dialogue Overlay */}
      {dialogueMode !== 'none' && !rewardBannerOpen && (
        <div className="fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
          <div className="w-full max-w-xl rounded-3xl backdrop-blur-2xl bg-slate-900/65 border border-white/45 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/25 border border-rose-300/45 shrink-0">
                <AvatarRenderer
                  avatar={{ ...cubioAvatar, hat: 'santa', name: 'Cubio Clause' }}
                  size={52}
                  hideSkin
                />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-white">Cubio Clause</span>
                  <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-rose-500/30 border border-rose-300/50 text-[10px] font-black text-rose-100 uppercase tracking-wider">
                    Cubiomas 2026
                  </span>
                </div>

                {dialogueMode === 'intro' && (
                  <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                    Ho-ho-cube, {avatar.name || 'friend'}! A winter gust scattered 5 wrapped presents around Snowfall Village. Gather the 5 presents from the paths and deliver one to each of the 5 glowing winter houses, then come back to me for your Cubiomas 2026 rewards!
                  </p>
                )}

                {dialogueMode === 'reminder' && (
                  <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                    You have found {collectedCount}/5 presents and delivered {deliveredCount}/5 so far. Follow the guide arrow on your screen to find any remaining presents and deliver one to each glowing cottage porch!
                  </p>
                )}

                {dialogueMode === 'complete' && (
                  <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                    Splendid work! Every hearth in the village is glowing warm tonight. Please accept the Frostbell Reindeer pet, your Cubiomas 2026 Hat, and the Cubiomas 2026 tag for your profile avatar!
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={triggerNearbyInteraction}
                className="px-5 py-2 rounded-2xl backdrop-blur-xl bg-rose-500/80 hover:bg-rose-400/90 border border-white/55 text-white text-xs font-black shadow-lg transition cursor-pointer"
              >
                {dialogueMode === 'intro'
                  ? 'Accept Task'
                  : dialogueMode === 'reminder'
                  ? 'Back to Village'
                  : 'View Rewards'}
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
                <span>Cubiomas 2026 Complete</span>
              </div>
              <h2 className="text-2xl font-black tracking-tight">
                Your Winter Rewards Are Unlocked
              </h2>
              <p className="text-xs text-sky-100/85">
                All three Cubiomas 2026 exclusives have been saved to your account.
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
                    <div className="text-xs font-black text-white">Cubiomas 2026 Hat</div>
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
                    <div className="text-xs font-black text-white">Cubiomas 2026 Avatar Tag</div>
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
