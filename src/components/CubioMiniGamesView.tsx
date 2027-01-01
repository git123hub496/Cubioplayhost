import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Timer,
  Infinity as InfinityIcon,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { AvatarConfig } from '../types';
import { drawCharacterAvatar } from './GameCanvas';
import { AvatarRenderer } from './AvatarRenderer';
import { SquareSoccerBallIcon } from './SquareSoccerBallIcon';
import { sounds } from '../services/sound';
import {
  SoccerLeaderboardEntry,
  fetchSoccerGlobalLeaderboard,
  getSoccerPlayerIdentity,
  submitSoccerScoreToLeaderboard,
} from '../services/miniGameLeaderboardService';
import {
  evaluateAndUnlockAchievements,
  markAchievementFlag,
} from '../services/achievementsService';

interface CubioMiniGamesViewProps {
  avatar: AvatarConfig;
  onBack: () => void;
}

interface MiniGameStats {
  bestScore: number;
  totalSaves: number;
  bestStreak: number;
  gamesPlayed: number;
}

const STATS_STORAGE_KEY = 'cubio_minigame_soccer_stats_v1';
const MATCH_DURATION_SEC = 120; // 2:00 match timer

function loadStats(): MiniGameStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestScore: Number(parsed.bestScore) || 0,
        totalSaves: Number(parsed.totalSaves) || 0,
        bestStreak: Number(parsed.bestStreak) || 0,
        gamesPlayed: Number(parsed.gamesPlayed) || 0,
      };
    }
  } catch {}
  return {
    bestScore: 0,
    totalSaves: 0,
    bestStreak: 0,
    gamesPlayed: 0,
  };
}

function saveStats(stats: MiniGameStats) {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}

function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

// Random themed Cubio characters that take turns kicking the square soccer ball straight at you
const KICKER_ROSTER: AvatarConfig[] = [
  { name: 'Batman', color: '#1f2937', eyeStyle: 'angry', hat: 'bat', trail: 'none' },
  { name: 'Cubio', color: '#fb923c', eyeStyle: 'happy', hat: 'none', trail: 'none' },
  { name: 'Zubio', color: '#a855f7', eyeStyle: 'happy', hat: 'none', trail: 'none' },
  { name: 'Ninja', color: '#374151', eyeStyle: 'angry', hat: 'ninja', trail: 'none' },
  { name: 'Wizard', color: '#3b82f6', eyeStyle: 'starry', hat: 'wizard', trail: 'none' },
  { name: 'Viking', color: '#ef4444', eyeStyle: 'angry', hat: 'viking', trail: 'none' },
  { name: 'Astronaut', color: '#ffffff', eyeStyle: 'gamer', hat: 'astronaut', trail: 'none' },
  { name: 'King Cubio', color: '#facc15', eyeStyle: 'monocle', hat: 'crown', trail: 'none' },
  { name: 'Cat Cubio', color: '#fda4af', eyeStyle: 'cat', hat: 'catears', trail: 'none' },
  { name: 'Party Cubio', color: '#4ade80', eyeStyle: 'kawaii', hat: 'party', trail: 'none' },
  { name: 'Shades Pro', color: '#38bdf8', eyeStyle: 'shades', hat: 'cap', trail: 'none' },
  { name: 'Cyber Bot', color: '#2dd4bf', eyeStyle: 'robot', hat: 'headphones', trail: 'none' },
];

type GamePhase = 'countdown' | 'playing' | 'gameover';
type EndReason = 'timeup' | 'lives';

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  subText: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SquareParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
}

interface GameSimState {
  phase: GamePhase;
  endReason: EndReason;
  countdownTimer: number;
  lastBeepNum: number;
  timeRemaining: number; // 120 -> 0 seconds

  score: number;
  lives: number;
  saves: number;
  goalsAllowed: number;
  streak: number;
  bestRunStreak: number;
  round: number;

  // Player (Goalie) positioned across the wide front-facing goal
  playerX: number; // left edge in virtual 960x540
  playerY: number; // top edge
  playerW: number;
  playerH: number;
  playerVx: number;
  playerVy: number;
  playerOnGround: boolean;
  playerFacing: 'left' | 'right';
  playerSquashX: number;
  playerSquashY: number;
  saveFlashTimer: number;
  hurtFlashTimer: number;

  // Kicker Cubio straight ahead down the pitch
  kickerIndex: number;
  kickerOffsetX: number; // slight lateral shift (-150..150) for varied shot angles
  kickerPhase: 'idle' | 'windup' | 'kick' | 'recover';
  kickerTimer: number;
  kickerKickSwing: number; // 0..1 kick animation
  kickerSquashX: number;
  kickerSquashY: number;

  // Incoming 3D-perspective Square Soccer Ball (z = 0 at kicker, z = 1 at goal plane)
  ballActive: boolean;
  ballResult: 'flying' | 'saved' | 'goal';
  ballZ: number;
  ballStartX: number;
  ballStartY: number;
  ballTargetX: number;
  ballTargetY: number;
  ballCurveX: number; // horizontal curve mid-flight
  ballArcY: number; // vertical arc lift
  ballFlightDuration: number;
  ballFlightElapsed: number;
  ballX: number;
  ballY: number;
  ballSize: number;
  ballAngle: number;
  ballSpin: number;
  ballVxAfter: number;
  ballVyAfter: number;
  ballVzAfter: number;
  ballShotTag: 'CORNER' | 'TOP' | 'LOW' | 'CENTER';
  ballTrail: Array<{ x: number; y: number; size: number; angle: number; alpha: number }>;

  // Juice & Net impact
  shakeTimer: number;
  shakeIntensity: number;
  netRippleTimer: number;
  netRippleX: number;
  netRippleY: number;
  popups: FloatingPopup[];
  particles: SquareParticle[];
  nextShotDelay: number;
}

const VIRTUAL_W = 960;
const VIRTUAL_H = 540;
const CENTER_X = VIRTUAL_W / 2;
const HORIZON_Y = 178; // Top of the green pitch far downfield
const KICKER_GROUND_Y = 232; // Far penalty spot where kicker stands
const GOAL_GROUND_Y = 474; // Goal line right in front of the player
const GOAL_LEFT_X = 76;
const GOAL_RIGHT_X = VIRTUAL_W - 76;
const GOAL_TOP_Y = 92;
const GOAL_WIDTH = GOAL_RIGHT_X - GOAL_LEFT_X;
const MAX_LIVES = 3;

function pickRandomKickerIndex(prevIndex: number): number {
  if (KICKER_ROSTER.length <= 1) return 0;
  let next = Math.floor(Math.random() * KICKER_ROSTER.length);
  if (next === prevIndex) {
    next =
      (next + 1 + Math.floor(Math.random() * (KICKER_ROSTER.length - 1))) %
      KICKER_ROSTER.length;
  }
  return next;
}

function createInitialSim(): GameSimState {
  const pw = 66;
  const ph = 66;
  return {
    phase: 'countdown',
    endReason: 'timeup',
    countdownTimer: 3.55,
    lastBeepNum: 4,
    timeRemaining: MATCH_DURATION_SEC,

    score: 0,
    lives: MAX_LIVES,
    saves: 0,
    goalsAllowed: 0,
    streak: 0,
    bestRunStreak: 0,
    round: 1,

    playerX: CENTER_X - pw / 2,
    playerY: GOAL_GROUND_Y - ph,
    playerW: pw,
    playerH: ph,
    playerVx: 0,
    playerVy: 0,
    playerOnGround: true,
    playerFacing: 'right',
    playerSquashX: 1,
    playerSquashY: 1,
    saveFlashTimer: 0,
    hurtFlashTimer: 0,

    kickerIndex: pickRandomKickerIndex(-1),
    kickerOffsetX: 0,
    kickerPhase: 'idle',
    kickerTimer: 0.35,
    kickerKickSwing: 0,
    kickerSquashX: 1,
    kickerSquashY: 1,

    ballActive: false,
    ballResult: 'flying',
    ballZ: 0,
    ballStartX: CENTER_X,
    ballStartY: KICKER_GROUND_Y - 12,
    ballTargetX: CENTER_X,
    ballTargetY: GOAL_GROUND_Y - 60,
    ballCurveX: 0,
    ballArcY: 95,
    ballFlightDuration: 1.05,
    ballFlightElapsed: 0,
    ballX: CENTER_X,
    ballY: KICKER_GROUND_Y - 12,
    ballSize: 20,
    ballAngle: 0,
    ballSpin: 0,
    ballVxAfter: 0,
    ballVyAfter: 0,
    ballVzAfter: 0,
    ballShotTag: 'CENTER',
    ballTrail: [],

    shakeTimer: 0,
    shakeIntensity: 0,
    netRippleTimer: 0,
    netRippleX: CENTER_X,
    netRippleY: 300,
    popups: [],
    particles: [],
    nextShotDelay: 0.45,
  };
}

function drawRoundedSquareSoccerBall(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angle: number,
  alpha = 1
) {
  const half = size / 2;
  const r = size * 0.21;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Main rounded square body
  ctx.fillStyle = '#fffaf3';
  ctx.strokeStyle = '#291002';
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.beginPath();
  ctx.roundRect(-half, -half, size, size, r);
  ctx.fill();
  ctx.stroke();

  // Clip interior patches
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-half, -half, size, size, r);
  ctx.clip();

  // Corner dark patches
  const patch = size * 0.26;
  ctx.fillStyle = '#291002';
  ctx.fillRect(-half, -half, patch * 0.78, patch * 0.78);
  ctx.fillRect(half - patch * 0.78, -half, patch * 0.78, patch * 0.78);
  ctx.fillRect(-half, half - patch * 0.78, patch * 0.78, patch * 0.78);
  ctx.fillRect(half - patch * 0.78, half - patch * 0.78, patch * 0.78, patch * 0.78);

  // Flat bottom shadow strip
  ctx.fillStyle = '#e5dccf';
  ctx.fillRect(-half, half - size * 0.14, size, size * 0.14);

  // Seam lines
  ctx.strokeStyle = '#291002';
  ctx.lineWidth = Math.max(1.4, size * 0.055);
  ctx.beginPath();
  ctx.moveTo(0, -half + size * 0.08);
  ctx.lineTo(0, -size * 0.14);
  ctx.moveTo(-size * 0.19, -size * 0.05);
  ctx.lineTo(-half + size * 0.13, -half + size * 0.13);
  ctx.moveTo(size * 0.19, -size * 0.05);
  ctx.lineTo(half - size * 0.13, -half + size * 0.13);
  ctx.moveTo(-size * 0.14, size * 0.17);
  ctx.lineTo(-half + size * 0.13, half - size * 0.13);
  ctx.moveTo(size * 0.14, size * 0.17);
  ctx.lineTo(half - size * 0.13, half - size * 0.13);
  ctx.stroke();

  // Center pentagon
  ctx.fillStyle = '#291002';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const pr = size * 0.23;
    const px = Math.cos(a) * pr;
    const py = Math.sin(a) * pr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Flat orange highlight gleam
  ctx.fillStyle = '#ff9429';
  ctx.beginPath();
  ctx.roundRect(-size * 0.22, -half + size * 0.11, size * 0.18, size * 0.065, 3);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

export const CubioMiniGamesView: React.FC<CubioMiniGamesViewProps> = ({
  avatar,
  onBack,
}) => {
  const [screen, setScreen] = useState<'hub' | 'soccer'>('hub');
  const [stats, setStats] = useState<MiniGameStats>(() => loadStats());
  const [muted, setMuted] = useState<boolean>(() => sounds.getMuted());
  const [leaderboard, setLeaderboard] = useState<SoccerLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false);
  const [leaderboardNotice, setLeaderboardNotice] = useState<string>('');

  const myIdentity = getSoccerPlayerIdentity(avatar);

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const entries = await fetchSoccerGlobalLeaderboard(25);
      setLeaderboard(entries);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    if (screen === 'hub') {
      void loadLeaderboard();
    }
  }, [screen, loadLeaderboard]);

  const [hud, setHud] = useState({
    phase: 'countdown' as GamePhase,
    endReason: 'timeup' as EndReason,
    timeRemaining: MATCH_DURATION_SEC,
    score: 0,
    lives: MAX_LIVES,
    saves: 0,
    goalsAllowed: 0,
    streak: 0,
    bestRunStreak: 0,
    kickerName: KICKER_ROSTER[0].name,
    isNewBest: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<GameSimState>(createInitialSim());
  const keysRef = useRef<{
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
    upJustPressed: boolean;
  }>({
    left: false,
    right: false,
    up: false,
    down: false,
    upJustPressed: false,
  });
  const avatarRef = useRef<AvatarConfig>(avatar);
  avatarRef.current = avatar;

  const startSoccerGame = useCallback(() => {
    sounds.unlock();
    sounds.playClick();
    const initial = createInitialSim();
    simRef.current = initial;
    keysRef.current = {
      left: false,
      right: false,
      up: false,
      down: false,
      upJustPressed: false,
    };
    setLeaderboardNotice('');
    setHud({
      phase: 'countdown',
      endReason: 'timeup',
      timeRemaining: MATCH_DURATION_SEC,
      score: 0,
      lives: MAX_LIVES,
      saves: 0,
      goalsAllowed: 0,
      streak: 0,
      bestRunStreak: 0,
      kickerName: KICKER_ROSTER[initial.kickerIndex].name,
      isNewBest: false,
    });
    setScreen('soccer');
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = sounds.toggleMute();
    setMuted(next);
  }, []);

  const spawnParticles = useCallback(
    (sim: GameSimState, x: number, y: number, color: string, count: number, speed = 260) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * speed;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          size: 6 + Math.random() * 7,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 10,
        });
      }
    },
    []
  );

  // Keyboard controls
  useEffect(() => {
    if (screen !== 'soccer') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (code === 'Escape') {
        sounds.playClick();
        setScreen('hub');
        return;
      }
      if (key === 'r' && simRef.current.phase === 'gameover') {
        startSoccerGame();
        return;
      }
      if (key === 'a' || code === 'ArrowLeft') {
        keysRef.current.left = true;
      }
      if (key === 'd' || code === 'ArrowRight') {
        keysRef.current.right = true;
      }
      if (key === 's' || code === 'ArrowDown') {
        keysRef.current.down = true;
      }
      if (key === 'w' || code === 'ArrowUp' || code === 'Space') {
        if (!keysRef.current.up) {
          keysRef.current.upJustPressed = true;
        }
        keysRef.current.up = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();
      if (key === 'a' || code === 'ArrowLeft') keysRef.current.left = false;
      if (key === 'd' || code === 'ArrowRight') keysRef.current.right = false;
      if (key === 's' || code === 'ArrowDown') keysRef.current.down = false;
      if (key === 'w' || code === 'ArrowUp' || code === 'Space') keysRef.current.up = false;
    };

    const handleBlur = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      keysRef.current.up = false;
      keysRef.current.down = false;
      keysRef.current.upJustPressed = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [screen, startSoccerGame]);

  // Main front-view 3D perspective game loop
  useEffect(() => {
    if (screen !== 'soccer') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastDisplayedSec = MATCH_DURATION_SEC;

    const finishMatch = (sim: GameSimState, reason: EndReason) => {
      sim.phase = 'gameover';
      sim.endReason = reason;
      const prevStats = loadStats();
      const isNewBest = sim.score > prevStats.bestScore;
      const nextStats: MiniGameStats = {
        bestScore: Math.max(prevStats.bestScore, sim.score),
        totalSaves: prevStats.totalSaves + sim.saves,
        bestStreak: Math.max(prevStats.bestStreak, sim.bestRunStreak),
        gamesPlayed: prevStats.gamesPlayed + 1,
      };
      saveStats(nextStats);
      setStats(nextStats);
      markAchievementFlag('played_soccer', false);
      void evaluateAndUnlockAchievements({ includeCloud: false });
      if (reason === 'timeup') {
        sounds.playVictory();
      }
      setHud({
        phase: 'gameover',
        endReason: reason,
        timeRemaining: Math.max(0, sim.timeRemaining),
        score: sim.score,
        lives: sim.lives,
        saves: sim.saves,
        goalsAllowed: sim.goalsAllowed,
        streak: sim.streak,
        bestRunStreak: sim.bestRunStreak,
        kickerName: KICKER_ROSTER[sim.kickerIndex].name,
        isNewBest,
      });

      if (sim.score > 0 || sim.saves > 0) {
        setLeaderboardNotice('Saving to Global Leaderboard...');
        void submitSoccerScoreToLeaderboard({
          score: sim.score,
          saves: sim.saves,
          bestStreak: sim.bestRunStreak,
          gamesPlayed: nextStats.gamesPlayed,
          avatar: avatarRef.current,
        }).then((res) => {
          if (res.newCloudBest) {
            setLeaderboardNotice('New global personal best saved!');
          } else if (res.saved) {
            setLeaderboardNotice('Global Leaderboard stats updated!');
          } else {
            setLeaderboardNotice('Match complete! Beat your best to climb higher.');
          }
          void loadLeaderboard();
        });
      }
    };

    const syncCanvasResolution = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(VIRTUAL_W * dpr);
      const targetH = Math.round(VIRTUAL_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const launchShot = (sim: GameSimState) => {
      const startX = CENTER_X + sim.kickerOffsetX;
      const startY = KICKER_GROUND_Y - 12;

      // Pick target anywhere across the entire wide goal frame
      const marginX = 56;
      const targetX = GOAL_LEFT_X + marginX + Math.random() * (GOAL_WIDTH - marginX * 2);

      const heightRoll = Math.random();
      let targetY: number;
      let tag: 'CORNER' | 'TOP' | 'LOW' | 'CENTER';
      let arcY: number;

      const distFromCenter = Math.abs(targetX - CENTER_X);
      if (heightRoll < 0.34) {
        // Low skimming drive
        targetY = GOAL_GROUND_Y - 34 - Math.random() * 48;
        arcY = 38 + Math.random() * 28;
        tag = distFromCenter > 240 ? 'CORNER' : 'LOW';
      } else if (heightRoll < 0.7) {
        // Chest/mid-height strike
        targetY = GOAL_GROUND_Y - 110 - Math.random() * 75;
        arcY = 78 + Math.random() * 42;
        tag = distFromCenter > 240 ? 'CORNER' : 'CENTER';
      } else {
        // High dipping shot toward the upper bar / top corners
        targetY = GOAL_TOP_Y + 46 + Math.random() * 80;
        arcY = 128 + Math.random() * 48;
        tag = distFromCenter > 220 ? 'CORNER' : 'TOP';
      }

      const speedScale = Math.min(1.5, 1 + (sim.round - 1) * 0.032);
      sim.ballActive = true;
      sim.ballResult = 'flying';
      sim.ballZ = 0;
      sim.ballFlightElapsed = 0;
      sim.ballFlightDuration = (tag === 'LOW' ? 0.96 : tag === 'TOP' ? 1.18 : 1.06) / speedScale;
      sim.ballStartX = startX;
      sim.ballStartY = startY;
      sim.ballTargetX = targetX;
      sim.ballTargetY = targetY;
      sim.ballCurveX = (Math.random() - 0.5) * 90;
      sim.ballArcY = arcY;
      sim.ballX = startX;
      sim.ballY = startY;
      sim.ballSize = 18;
      sim.ballAngle = 0;
      sim.ballSpin = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 7) * speedScale;
      sim.ballShotTag = tag;
      sim.ballTrail = [];

      sim.kickerSquashX = 0.78;
      sim.kickerSquashY = 1.24;
      sim.kickerKickSwing = 1;
      sim.shakeTimer = 0.08;
      sim.shakeIntensity = 3.5;

      sounds.playBounceWall();
      spawnParticles(sim, startX, startY, '#fffaf3', 6, 120);
      spawnParticles(sim, startX, startY, '#ff9429', 4, 100);
    };

    const drawScene = (sim: GameSimState, nowSec: number) => {
      syncCanvasResolution();
      ctx.save();

      if (sim.shakeTimer > 0) {
        const sx = (Math.random() - 0.5) * sim.shakeIntensity * 2;
        const sy = (Math.random() - 0.5) * sim.shakeIntensity * 2;
        ctx.translate(sx, sy);
      }

      // 1. Flat sky backdrop (pure light orange sky, zero gradients)
      ctx.fillStyle = '#ffe6cc';
      ctx.fillRect(0, 0, VIRTUAL_W, HORIZON_Y + 4);

      // Flat sun disc
      ctx.fillStyle = '#ff9429';
      ctx.beginPath();
      ctx.arc(815, 68, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc285';
      ctx.beginPath();
      ctx.arc(815, 68, 22, 0, Math.PI * 2);
      ctx.fill();

      // Flat drifting clouds
      const cloudDrift = (nowSec * 12) % (VIRTUAL_W + 240);
      const drawCloud = (baseX: number, y: number, scale: number) => {
        const cx = ((baseX + cloudDrift) % (VIRTUAL_W + 240)) - 120;
        ctx.fillStyle = '#fffaf3';
        ctx.beginPath();
        ctx.roundRect(cx, y, 96 * scale, 22 * scale, 11 * scale);
        ctx.roundRect(cx + 16 * scale, y - 12 * scale, 48 * scale, 22 * scale, 11 * scale);
        ctx.fill();
      };
      drawCloud(80, 48, 0.9);
      drawCloud(420, 62, 0.78);
      drawCloud(720, 38, 1.0);

      // Flat stadium stands across horizon
      ctx.fillStyle = '#f7c592';
      ctx.fillRect(0, HORIZON_Y - 46, VIRTUAL_W, 46);
      ctx.fillStyle = '#e89d58';
      ctx.fillRect(0, HORIZON_Y - 28, VIRTUAL_W, 28);

      // Perimeter Cubio boards
      ctx.fillStyle = '#cc5c00';
      ctx.fillRect(0, HORIZON_Y - 18, VIRTUAL_W, 22);
      ctx.fillStyle = '#291002';
      ctx.fillRect(0, HORIZON_Y - 20, VIRTUAL_W, 3);
      ctx.fillRect(0, HORIZON_Y + 3, VIRTUAL_W, 3);
      for (let bx = 24; bx < VIRTUAL_W; bx += 160) {
        ctx.fillStyle = '#ff9429';
        ctx.fillRect(bx, HORIZON_Y - 14, 128, 14);
        ctx.fillStyle = '#291002';
        ctx.font = '900 9px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CUBIO CUP', bx + 64, HORIZON_Y - 6.5);
      }

      // 2. Full Front-Facing Perspective Grass Pitch (flat horizontal depth bands, zero gradients)
      const bandCount = 9;
      for (let i = 0; i < bandCount; i++) {
        const t0 = Math.pow(i / bandCount, 1.45);
        const t1 = Math.pow((i + 1) / bandCount, 1.45);
        const y0 = HORIZON_Y + 6 + t0 * (VIRTUAL_H - HORIZON_Y - 6);
        const y1 = HORIZON_Y + 6 + t1 * (VIRTUAL_H - HORIZON_Y - 6);
        ctx.fillStyle = i % 2 === 0 ? '#3a9139' : '#48a846';
        ctx.fillRect(0, y0, VIRTUAL_W, y1 - y0 + 1);
      }

      // Perspective white pitch lines converging toward horizon center
      ctx.strokeStyle = 'rgba(255, 250, 243, 0.8)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      // Left & right touchlines angling inward
      ctx.moveTo(0, VIRTUAL_H);
      ctx.lineTo(295, HORIZON_Y + 6);
      ctx.moveTo(VIRTUAL_W, VIRTUAL_H);
      ctx.lineTo(VIRTUAL_W - 295, HORIZON_Y + 6);
      // Penalty box trapezoid around kicker
      ctx.moveTo(140, GOAL_GROUND_Y);
      ctx.lineTo(290, 265);
      ctx.lineTo(VIRTUAL_W - 290, 265);
      ctx.lineTo(VIRTUAL_W - 140, GOAL_GROUND_Y);
      // Goal line straight across the front
      ctx.moveTo(0, GOAL_GROUND_Y);
      ctx.lineTo(VIRTUAL_W, GOAL_GROUND_Y);
      ctx.stroke();

      // Penalty spot where kicker shoots from
      ctx.fillStyle = '#fffaf3';
      ctx.beginPath();
      ctx.ellipse(CENTER_X + sim.kickerOffsetX, KICKER_GROUND_Y + 4, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Kicker Cubio far straight ahead facing straight at the goal
      const kickerAvatar = KICKER_ROSTER[sim.kickerIndex] || KICKER_ROSTER[0];
      const kW = 48;
      const kH = 48;
      const kCenterX = CENTER_X + sim.kickerOffsetX;
      const kX = kCenterX - kW / 2;
      const kY = KICKER_GROUND_Y - kH;

      // Kicker ground shadow
      ctx.fillStyle = 'rgba(41, 16, 2, 0.28)';
      ctx.beginPath();
      ctx.ellipse(kCenterX, KICKER_GROUND_Y + 2, 24, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw kicker avatar
      drawCharacterAvatar(
        ctx,
        kX,
        kY,
        kW,
        kH,
        sim.kickerOffsetX > 0 ? 'left' : 'right',
        sim.kickerSquashX,
        sim.kickerSquashY,
        kickerAvatar,
        undefined,
        false,
        1,
        false,
        false
      );

      // Kicker kicking foot thrusting forward
      if (sim.kickerPhase === 'windup' || sim.kickerKickSwing > 0.05) {
        const footSize = sim.kickerPhase === 'windup' ? 11 : 16;
        const footOffsetY = sim.kickerPhase === 'windup' ? -4 : 6 * sim.kickerKickSwing;
        ctx.fillStyle = '#ff9429';
        ctx.strokeStyle = '#291002';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(
          kCenterX - footSize / 2 + 8,
          KICKER_GROUND_Y - 10 + footOffsetY,
          footSize,
          footSize * 0.72,
          4
        );
        ctx.fill();
        ctx.stroke();
      }

      // Kicker name + KICKING badge overhead
      ctx.fillStyle = '#291002';
      ctx.beginPath();
      ctx.roundRect(kCenterX - 52, kY - 26, 104, 20, 7);
      ctx.fill();
      ctx.fillStyle = sim.kickerPhase === 'windup' || sim.kickerPhase === 'kick' ? '#ff9429' : '#fff4e6';
      ctx.font = '900 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const badgeLabel =
        sim.kickerPhase === 'windup'
          ? 'WINDING UP'
          : sim.kickerPhase === 'kick'
            ? 'KICKING!'
            : kickerAvatar.name.toUpperCase();
      ctx.fillText(badgeLabel, kCenterX, kY - 15.5);

      // 4. Subtle Target Ring on the Goal Plane so player sees incoming shot direction
      if (sim.ballActive && sim.ballResult === 'flying' && sim.ballZ < 0.96) {
        const progress = sim.ballZ;
        const ringR = 54 - progress * 24;
        ctx.save();
        ctx.strokeStyle = sim.ballShotTag === 'CORNER' || sim.ballShotTag === 'TOP' ? '#ff9429' : '#fffaf3';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.globalAlpha = sim.round <= 10 ? 0.55 + progress * 0.35 : 0.32 + progress * 0.3;
        ctx.beginPath();
        ctx.arc(sim.ballTargetX, sim.ballTargetY, Math.max(20, ringR), 0, Math.PI * 2);
        ctx.stroke();
        // Tiny crosshair center
        ctx.setLineDash([]);
        ctx.fillStyle = sim.ballShotTag === 'CORNER' ? '#ff9429' : '#fffaf3';
        ctx.beginPath();
        ctx.arc(sim.ballTargetX, sim.ballTargetY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Draw ball behind goalie if ballZ < 0.88 (approaching downfield)
      const drawBallWithShadow = () => {
        // Motion trail behind flying ball
        for (let i = 0; i < sim.ballTrail.length; i++) {
          const t = sim.ballTrail[i];
          drawRoundedSquareSoccerBall(ctx, t.x, t.y, t.size, t.angle, t.alpha * 0.25);
        }

        // Ground shadow follows depth interpolation along pitch
        const shadowY =
          sim.ballActive
            ? KICKER_GROUND_Y + Math.min(1, Math.max(0, sim.ballZ)) * (GOAL_GROUND_Y - KICKER_GROUND_Y)
            : KICKER_GROUND_Y + 2;
        const shadowW = sim.ballSize * 0.55;
        const heightGap = Math.max(0, shadowY - sim.ballY);
        const sScale = Math.max(0.35, 1 - heightGap / 380);
        ctx.fillStyle = 'rgba(41, 16, 2, 0.3)';
        ctx.beginPath();
        ctx.ellipse(sim.ballX, shadowY, shadowW * sScale, Math.max(3, shadowW * 0.25 * sScale), 0, 0, Math.PI * 2);
        ctx.fill();

        drawRoundedSquareSoccerBall(ctx, sim.ballX, sim.ballY, sim.ballSize, sim.ballAngle, 1);
      };

      const ballInFrontOfGoalie = sim.ballActive && sim.ballZ >= 0.88 && sim.ballResult !== 'goal';
      if (!ballInFrontOfGoalie) {
        drawBallWithShadow();
      }

      // 6. Your Cubio Avatar (Goalie) standing inside the wide goal frame
      const goalieGroundShadowScale = Math.max(
        0.4,
        1 - Math.max(0, GOAL_GROUND_Y - (sim.playerY + sim.playerH)) / 280
      );
      ctx.fillStyle = 'rgba(41, 16, 2, 0.32)';
      ctx.beginPath();
      ctx.ellipse(
        sim.playerX + sim.playerW / 2,
        GOAL_GROUND_Y + 4,
        sim.playerW * 0.56 * goalieGroundShadowScale,
        8 * goalieGroundShadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      drawCharacterAvatar(
        ctx,
        sim.playerX,
        sim.playerY,
        sim.playerW,
        sim.playerH,
        sim.playerFacing,
        sim.playerSquashX,
        sim.playerSquashY,
        avatarRef.current,
        undefined,
        false,
        1,
        false,
        false
      );

      // Save flash ring around goalie
      if (sim.saveFlashTimer > 0) {
        const ringSize = sim.playerW + (0.28 - sim.saveFlashTimer) * 140;
        ctx.save();
        ctx.strokeStyle = '#ff9429';
        ctx.lineWidth = 6;
        ctx.globalAlpha = Math.max(0, sim.saveFlashTimer / 0.28);
        ctx.beginPath();
        ctx.roundRect(
          sim.playerX + sim.playerW / 2 - ringSize / 2,
          sim.playerY + sim.playerH / 2 - ringSize / 2,
          ringSize,
          ringSize,
          18
        );
        ctx.stroke();
        ctx.restore();
      }

      // "GOALIE" crisp label beneath your character
      ctx.fillStyle = '#291002';
      ctx.beginPath();
      ctx.roundRect(sim.playerX + sim.playerW / 2 - 38, GOAL_GROUND_Y + 14, 76, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#ffc285';
      ctx.font = '900 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOALIE', sim.playerX + sim.playerW / 2, GOAL_GROUND_Y + 25.5);

      if (ballInFrontOfGoalie) {
        drawBallWithShadow();
      }

      // 7. Big Front-Facing Goal Frame & Subtle Translucent Netting framing the whole view
      // Subtle top/side net strips so the goal feels like you're inside/right on the goal line
      const netAlpha = sim.netRippleTimer > 0 ? 0.22 : 0.1;
      ctx.strokeStyle = `rgba(255, 250, 243, ${netAlpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let gx = GOAL_LEFT_X + 44; gx < GOAL_RIGHT_X; gx += 44) {
        ctx.moveTo(gx, GOAL_TOP_Y);
        ctx.lineTo(gx, GOAL_GROUND_Y);
      }
      for (let gy = GOAL_TOP_Y + 42; gy < GOAL_GROUND_Y; gy += 42) {
        ctx.moveTo(GOAL_LEFT_X, gy);
        ctx.lineTo(GOAL_RIGHT_X, gy);
      }
      ctx.stroke();

      // Goal net ripple ring if a goal sneaks past
      if (sim.netRippleTimer > 0) {
        const rr = (1 - sim.netRippleTimer / 0.55) * 140;
        ctx.save();
        ctx.strokeStyle = '#fffaf3';
        ctx.lineWidth = 4;
        ctx.globalAlpha = Math.max(0, (sim.netRippleTimer / 0.55) * 0.9);
        ctx.beginPath();
        ctx.arc(sim.netRippleX, sim.netRippleY, 16 + rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Outer white goal posts and crossbar (bold dark outline for crisp readability)
      ctx.strokeStyle = '#291002';
      ctx.lineWidth = 24;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(GOAL_LEFT_X, GOAL_GROUND_Y + 8);
      ctx.lineTo(GOAL_LEFT_X, GOAL_TOP_Y);
      ctx.lineTo(GOAL_RIGHT_X, GOAL_TOP_Y);
      ctx.lineTo(GOAL_RIGHT_X, GOAL_GROUND_Y + 8);
      ctx.stroke();

      ctx.strokeStyle = '#fffaf3';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(GOAL_LEFT_X, GOAL_GROUND_Y + 8);
      ctx.lineTo(GOAL_LEFT_X, GOAL_TOP_Y);
      ctx.lineTo(GOAL_RIGHT_X, GOAL_TOP_Y);
      ctx.lineTo(GOAL_RIGHT_X, GOAL_GROUND_Y + 8);
      ctx.stroke();

      // Orange corner caps on the goal crossbar
      for (const cornerX of [GOAL_LEFT_X, GOAL_RIGHT_X]) {
        ctx.fillStyle = '#ff9429';
        ctx.strokeStyle = '#291002';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cornerX, GOAL_TOP_Y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Red hurt flash overlay when goal conceded
      if (sim.hurtFlashTimer > 0) {
        ctx.save();
        ctx.fillStyle = '#dc2626';
        ctx.globalAlpha = (sim.hurtFlashTimer / 0.35) * 0.25;
        ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
        ctx.restore();
      }

      // 8. Flat Square Particles
      for (const p of sim.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#291002';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }

      // 9. Floating Save/Goal Popups
      for (const pop of sim.popups) {
        const alpha = Math.min(1, (pop.life / pop.maxLife) * 2.2);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#291002';
        ctx.beginPath();
        ctx.roundRect(pop.x - 92, pop.y - 24, 184, 48, 12);
        ctx.fill();
        ctx.strokeStyle = pop.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = pop.color;
        ctx.font = '900 17px system-ui, -apple-system, sans-serif';
        ctx.fillText(pop.text, pop.x, pop.y - 5);
        ctx.fillStyle = '#fffaf3';
        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        ctx.fillText(pop.subText, pop.x, pop.y + 13);
        ctx.restore();
      }

      // 10. Countdown Overlay (3, 2, 1, GO!)
      if (sim.phase === 'countdown') {
        const showGo = sim.countdownTimer <= 0.65;
        const label = showGo ? 'GO!' : String(Math.ceil(sim.countdownTimer - 0.55));
        ctx.save();
        ctx.fillStyle = 'rgba(41, 16, 2, 0.4)';
        ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

        ctx.fillStyle = showGo ? '#4ade80' : '#ff9429';
        ctx.strokeStyle = '#291002';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(VIRTUAL_W / 2 - 110, VIRTUAL_H / 2 - 78, 220, 148, 28);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#291002';
        ctx.font = '900 88px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, VIRTUAL_W / 2, VIRTUAL_H / 2 - 2);
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current;

      sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
      sim.saveFlashTimer = Math.max(0, sim.saveFlashTimer - dt);
      sim.hurtFlashTimer = Math.max(0, sim.hurtFlashTimer - dt);
      sim.netRippleTimer = Math.max(0, sim.netRippleTimer - dt);

      sim.playerSquashX += (1 - sim.playerSquashX) * Math.min(1, dt * 14);
      sim.playerSquashY += (1 - sim.playerSquashY) * Math.min(1, dt * 14);
      sim.kickerSquashX += (1 - sim.kickerSquashX) * Math.min(1, dt * 12);
      sim.kickerSquashY += (1 - sim.kickerSquashY) * Math.min(1, dt * 12);
      sim.kickerKickSwing = Math.max(0, sim.kickerKickSwing - dt * 3.2);

      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 680 * dt;
        p.rot += p.vRot * dt;
        p.life -= dt;
        if (p.life <= 0) sim.particles.splice(i, 1);
      }
      for (let i = sim.popups.length - 1; i >= 0; i--) {
        const pop = sim.popups[i];
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        pop.life -= dt;
        if (pop.life <= 0) sim.popups.splice(i, 1);
      }

      if (sim.phase === 'countdown') {
        sim.countdownTimer -= dt;
        const beepNum = sim.countdownTimer <= 0.65 ? 0 : Math.ceil(sim.countdownTimer - 0.55);
        if (beepNum < sim.lastBeepNum && beepNum >= 0) {
          sim.lastBeepNum = beepNum;
          if (beepNum === 0) sounds.playJump();
          else sounds.playClick();
        }
        if (sim.countdownTimer <= 0) {
          sim.phase = 'playing';
          setHud((prev) => ({ ...prev, phase: 'playing' }));
        }
      } else if (sim.phase === 'playing') {
        // 2:00 Match countdown timer
        sim.timeRemaining = Math.max(0, sim.timeRemaining - dt);
        const ceilSec = Math.ceil(sim.timeRemaining);
        if (ceilSec !== lastDisplayedSec) {
          lastDisplayedSec = ceilSec;
          if (ceilSec <= 10 && ceilSec > 0) {
            sounds.playClick();
          }
          setHud((prev) => ({ ...prev, timeRemaining: sim.timeRemaining }));
        }

        if (sim.timeRemaining <= 0) {
          finishMatch(sim, 'timeup');
        } else {
          // Player movement across the full width of the goal
          const moveInput = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
          const targetVx = moveInput * 560;
          sim.playerVx += (targetVx - sim.playerVx) * Math.min(1, dt * 18);
          sim.playerX += sim.playerVx * dt;

          const minX = GOAL_LEFT_X + 14;
          const maxX = GOAL_RIGHT_X - sim.playerW - 14;
          if (sim.playerX < minX) {
            sim.playerX = minX;
            sim.playerVx = 0;
          }
          if (sim.playerX > maxX) {
            sim.playerX = maxX;
            sim.playerVx = 0;
          }
          if (moveInput !== 0) {
            sim.playerFacing = moveInput > 0 ? 'right' : 'left';
          }

          if (keysRef.current.upJustPressed && sim.playerOnGround) {
            // Smooth, slower jump that still cleanly reaches the top crossbar (peak ~329px)
            sim.playerVy = -770;
            sim.playerOnGround = false;
            sim.playerSquashX = 0.78;
            sim.playerSquashY = 1.28;
            sounds.playJump();
            spawnParticles(sim, sim.playerX + sim.playerW / 2, GOAL_GROUND_Y, '#fffaf3', 5, 120);
          }
          keysRef.current.upJustPressed = false;

          const gravity = keysRef.current.down ? 2400 : 900;
          sim.playerVy += gravity * dt;
          sim.playerY += sim.playerVy * dt;

          // Keep goalie under crossbar
          if (sim.playerY < GOAL_TOP_Y + 8) {
            sim.playerY = GOAL_TOP_Y + 8;
            if (sim.playerVy < 0) sim.playerVy = 0;
          }

          if (sim.playerY + sim.playerH >= GOAL_GROUND_Y) {
            if (!sim.playerOnGround && sim.playerVy > 200) {
              sim.playerSquashX = 1.24;
              sim.playerSquashY = 0.78;
              sounds.playLand();
            }
            sim.playerY = GOAL_GROUND_Y - sim.playerH;
            sim.playerVy = 0;
            sim.playerOnGround = true;
          }

          // Kicker state machine
          if (!sim.ballActive) {
            sim.nextShotDelay -= dt;
            if (sim.nextShotDelay <= 0) {
              if (sim.kickerPhase === 'idle') {
                sim.kickerPhase = 'windup';
                sim.kickerTimer = Math.max(0.38, 0.7 - sim.round * 0.015);
                sim.kickerSquashX = 1.18;
                sim.kickerSquashY = 0.85;
              } else if (sim.kickerPhase === 'windup') {
                sim.kickerTimer -= dt;
                if (sim.kickerTimer <= 0) {
                  sim.kickerPhase = 'kick';
                  sim.kickerTimer = 0.35;
                  launchShot(sim);
                }
              }
            } else {
              // Keep ball parked at kicker's feet
              sim.ballX = CENTER_X + sim.kickerOffsetX;
              sim.ballY = KICKER_GROUND_Y - 10;
              sim.ballSize = 18;
              sim.ballAngle = 0;
            }
          } else {
            if (sim.kickerPhase === 'kick') {
              sim.kickerTimer -= dt;
              if (sim.kickerTimer <= 0) sim.kickerPhase = 'recover';
            }

            if (sim.ballResult === 'flying') {
              sim.ballFlightElapsed += dt;
              const u = Math.min(1, sim.ballFlightElapsed / sim.ballFlightDuration);
              // Slight ease-in so the square ball accelerates dramatically toward you
              const z = Math.pow(u, 1.08);
              sim.ballZ = z;

              sim.ballTrail.push({
                x: sim.ballX,
                y: sim.ballY,
                size: sim.ballSize * 0.92,
                angle: sim.ballAngle,
                alpha: 1,
              });
              if (sim.ballTrail.length > 6) sim.ballTrail.shift();
              for (const t of sim.ballTrail) t.alpha *= 0.8;

              const curve = Math.sin(u * Math.PI) * sim.ballCurveX;
              const arc = Math.sin(u * Math.PI) * sim.ballArcY;

              sim.ballX = sim.ballStartX + (sim.ballTargetX - sim.ballStartX) * u + curve;
              sim.ballY = sim.ballStartY + (sim.ballTargetY - sim.ballStartY) * u - arc;
              // Perspective scale: grows from 18px far away up to 74px right in front of the goal!
              sim.ballSize = 18 + Math.pow(u, 1.35) * 56;
              sim.ballAngle += sim.ballSpin * dt;

              // Evaluate save / goal when ball reaches the goal plane (u >= 0.92)
              if (u >= 0.92) {
                const pLeft = sim.playerX - 18;
                const pRight = sim.playerX + sim.playerW + 18;
                const pTop = sim.playerY - 18;
                const pBottom = sim.playerY + sim.playerH + 10;
                const bHalf = sim.ballSize * 0.45;

                const caught =
                  sim.ballX + bHalf >= pLeft &&
                  sim.ballX - bHalf <= pRight &&
                  sim.ballY + bHalf >= pTop &&
                  sim.ballY - bHalf <= pBottom;

                if (caught) {
                  sim.ballResult = 'saved';
                  sim.saves += 1;
                  sim.streak += 1;
                  if (sim.streak > sim.bestRunStreak) sim.bestRunStreak = sim.streak;
                  sim.round += 1;

                  const pCenterX = sim.playerX + sim.playerW / 2;
                  const pCenterY = sim.playerY + sim.playerH / 2;
                  const dist = Math.hypot(sim.ballX - pCenterX, sim.ballY - pCenterY);

                  let basePoints = 100;
                  let label = 'CLEAN SAVE!';
                  let color = '#ff9429';
                  if (dist <= 24) {
                    basePoints = 250;
                    label = 'PERFECT SAVE!';
                    color = '#4ade80';
                  } else if (sim.ballShotTag === 'CORNER') {
                    basePoints = 200;
                    label = 'CORNER SAVE!';
                    color = '#facc15';
                  } else if (!sim.playerOnGround) {
                    basePoints = 150;
                    label = 'JUMP SAVE!';
                    color = '#38bdf8';
                  }
                  const streakBonus = sim.streak > 1 ? Math.min(200, (sim.streak - 1) * 25) : 0;
                  const earned = basePoints + streakBonus;
                  sim.score += earned;

                  // Rebound outward away from goal!
                  const reboundDir = sim.ballX >= pCenterX ? 1 : -1;
                  sim.ballVxAfter = reboundDir * (260 + Math.random() * 140);
                  sim.ballVyAfter = -240 - Math.random() * 120;
                  sim.ballVzAfter = -1.6;
                  sim.ballSpin = reboundDir * 13;

                  sim.playerSquashX = 1.28;
                  sim.playerSquashY = 0.76;
                  sim.saveFlashTimer = 0.28;
                  sim.shakeTimer = 0.14;
                  sim.shakeIntensity = 6;

                  sounds.playVictory();
                  spawnParticles(sim, sim.ballX, sim.ballY, color, 12, 260);
                  spawnParticles(sim, sim.ballX, sim.ballY, '#fffaf3', 6, 200);

                  sim.popups.push({
                    x: Math.max(150, Math.min(VIRTUAL_W - 150, sim.playerX + sim.playerW / 2)),
                    y: Math.max(110, sim.playerY - 34),
                    vy: -72,
                    text: `+${earned} ${label}`,
                    subText: streakBonus > 0 ? `${sim.streak}x STREAK (+${streakBonus})` : 'GREAT BLOCK',
                    color,
                    life: 1.15,
                    maxLife: 1.15,
                  });

                  setHud((prev) => ({
                    ...prev,
                    score: sim.score,
                    saves: sim.saves,
                    streak: sim.streak,
                    bestRunStreak: sim.bestRunStreak,
                  }));
                } else if (u >= 1) {
                  // Ball slipped past the goalie into the goal! (Infinite lives: keep playing the full 2:00)
                  sim.ballResult = 'goal';
                  sim.goalsAllowed += 1;
                  sim.streak = 0;
                  sim.round += 1;
                  sim.netRippleTimer = 0.55;
                  sim.netRippleX = sim.ballX;
                  sim.netRippleY = sim.ballY;
                  sim.hurtFlashTimer = 0.35;
                  sim.shakeTimer = 0.22;
                  sim.shakeIntensity = 10;

                  sounds.playSpikeDeath();
                  spawnParticles(sim, sim.ballX, sim.ballY, '#dc2626', 14, 240);

                  sim.popups.push({
                    x: Math.max(150, Math.min(VIRTUAL_W - 150, sim.ballX)),
                    y: Math.max(110, sim.ballY - 24),
                    vy: -55,
                    text: 'GOAL!',
                    subText: 'KEEP DEFENDING',
                    color: '#f87171',
                    life: 1.1,
                    maxLife: 1.1,
                  });

                  setHud((prev) => ({
                    ...prev,
                    goalsAllowed: sim.goalsAllowed,
                    streak: 0,
                  }));
                }
              }
            } else if (sim.ballResult === 'saved') {
              // Ball shrinks and flies back out onto the field after a save
              sim.ballX += sim.ballVxAfter * dt;
              sim.ballY += sim.ballVyAfter * dt;
              sim.ballVyAfter += 520 * dt;
              sim.ballZ += sim.ballVzAfter * dt;
              sim.ballSize = Math.max(12, sim.ballSize - 58 * dt);
              sim.ballAngle += sim.ballSpin * dt;
              if (sim.ballZ <= 0.12 || sim.ballX < -60 || sim.ballX > VIRTUAL_W + 60 || sim.ballY > VIRTUAL_H + 60) {
                sim.ballActive = false;
                sim.ballTrail = [];
                sim.kickerPhase = 'idle';
                sim.kickerIndex = pickRandomKickerIndex(sim.kickerIndex);
                sim.kickerOffsetX = Math.round((Math.random() - 0.5) * 280);
                sim.nextShotDelay = Math.max(0.38, 0.72 - sim.round * 0.012);
                setHud((prev) => ({
                  ...prev,
                  kickerName: KICKER_ROSTER[sim.kickerIndex].name,
                }));
              }
            } else if (sim.ballResult === 'goal') {
              sim.ballFlightElapsed += dt;
              sim.ballSize = Math.min(82, sim.ballSize + 18 * dt);
              if (sim.ballFlightElapsed > sim.ballFlightDuration + 0.42) {
                sim.ballActive = false;
                sim.ballTrail = [];
                sim.kickerPhase = 'idle';
                sim.kickerIndex = pickRandomKickerIndex(sim.kickerIndex);
                sim.kickerOffsetX = Math.round((Math.random() - 0.5) * 280);
                sim.nextShotDelay = Math.max(0.42, 0.78 - sim.round * 0.012);
                setHud((prev) => ({
                  ...prev,
                  kickerName: KICKER_ROSTER[sim.kickerIndex].name,
                }));
              }
            }
          }
        }
      }

      drawScene(sim, now / 1000);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, spawnParticles, loadLeaderboard]);

  const timeUrgent = hud.phase === 'playing' && hud.timeRemaining <= 15;

  return (
    <div className="min-h-screen w-full bg-[#ffc285] dark:bg-[#291002] text-[#291002] dark:text-[#fff4e6] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                if (screen === 'soccer') {
                  setScreen('hub');
                } else {
                  onBack();
                }
              }}
              className="px-4 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm font-black text-xs flex items-center gap-2 cursor-pointer transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{screen === 'soccer' ? 'Mini Games' : 'Home'}</span>
            </button>

            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20 shadow-sm flex items-center justify-center shrink-0">
                <SquareSoccerBallIcon className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight leading-tight">
                  Cubio Mini Games!
                </h1>
                <p className="text-xs font-bold opacity-80">
                  {screen === 'soccer'
                    ? 'Square Soccer Keeper — 2:00 Front View'
                    : 'Quick arcade games powered by Cubio'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2.5 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm cursor-pointer transition"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* HUB SCREEN (shows the single game: Square Soccer Keeper) */}
        {screen === 'hub' && (
          <div className="space-y-5">
            <div className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 shadow-xl p-5 sm:p-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                {/* Flat SVG Front-View Goal Preview */}
                <div className="md:col-span-5 rounded-2xl overflow-hidden border border-white/50 dark:border-white/20 bg-[#ffe6cc] shadow-sm">
                  <svg viewBox="0 0 320 200" className="w-full h-auto block" aria-hidden="true">
                    <rect x="0" y="0" width="320" height="72" fill="#ffe6cc" />
                    <circle cx="272" cy="28" r="16" fill="#ff9429" />
                    <rect x="0" y="64" width="320" height="12" fill="#cc5c00" />
                    <rect x="0" y="76" width="320" height="124" fill="#48a846" />
                    <rect x="0" y="96" width="320" height="22" fill="#3a9139" />
                    <rect x="0" y="140" width="320" height="28" fill="#3a9139" />
                    {/* Perspective pitch lines */}
                    <line x1="0" y1="200" x2="96" y2="76" stroke="#fffaf3" strokeWidth="2.5" />
                    <line x1="320" y1="200" x2="224" y2="76" stroke="#fffaf3" strokeWidth="2.5" />
                    {/* Distant Batman kicker */}
                    <rect x="148" y="76" width="24" height="24" rx="5" fill="#1f2937" />
                    <polygon points="150,77 154,68 158,77" fill="#1f2937" />
                    <polygon points="162,77 166,68 170,77" fill="#1f2937" />
                    {/* Square soccer ball coming toward you */}
                    <g transform="translate(186,120) rotate(-14)">
                      <rect x="-15" y="-15" width="30" height="30" rx="7" fill="#fffaf3" stroke="#291002" strokeWidth="3" />
                      <polygon points="0,-7 7,-1 4,7 -4,7 -7,-1" fill="#291002" />
                    </g>
                    {/* Goalie cube in front */}
                    <rect x="116" y="138" width="34" height="34" rx="8" fill="#fb923c" />
                    <rect x="125" y="149" width="5" height="6" rx="2" fill="#291002" />
                    <rect x="137" y="149" width="5" height="6" rx="2" fill="#291002" />
                    {/* Front wide goal frame */}
                    <path d="M24 184 V38 H296 V184" fill="none" stroke="#291002" strokeWidth="10" strokeLinejoin="round" />
                    <path d="M24 184 V38 H296 V184" fill="none" stroke="#fffaf3" strokeWidth="6" strokeLinejoin="round" />
                  </svg>
                </div>

                {/* Game Details */}
                <div className="md:col-span-7 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20 flex items-center justify-center shrink-0">
                      <SquareSoccerBallIcon className="w-9 h-9" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black tracking-tight">
                        Square Soccer Keeper
                      </h2>
                      <p className="text-xs font-bold opacity-80">
                        Defend the full goal for 2:00 as square soccer balls fly straight at you
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20">
                      <div className="text-[11px] font-extrabold opacity-75">Best Score</div>
                      <div className="text-xl font-black">{stats.bestScore}</div>
                    </div>
                    <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20">
                      <div className="text-[11px] font-extrabold opacity-75">Total Saves</div>
                      <div className="text-xl font-black">{stats.totalSaves}</div>
                    </div>
                    <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20">
                      <div className="text-[11px] font-extrabold opacity-75">Best Streak</div>
                      <div className="text-xl font-black">{stats.bestStreak}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                    <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20">
                      2:00 Match Timer
                    </span>
                    <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20 flex items-center gap-1">
                      <InfinityIcon className="w-3.5 h-3.5" />
                      <span>Infinite Lives</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20">
                      W / Up / Space: Jump
                    </span>
                    <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20">
                      A / D or Arrows: Move
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={startSoccerGame}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md font-black text-base flex items-center justify-center gap-2.5 cursor-pointer transition"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>Play Square Soccer Keeper</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Global Leaderboard */}
            <div className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 shadow-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5 text-white dark:text-[#fff4e8]" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight">
                      Global Leaderboard
                    </h3>
                    <p className="text-xs font-bold opacity-80">
                      Top Square Soccer Keeper high scores from all players
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    void loadLeaderboard();
                  }}
                  disabled={leaderboardLoading}
                  className="px-3.5 py-2 rounded-xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm font-black text-xs flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {leaderboardLoading && leaderboard.length === 0 ? (
                <div className="py-8 text-center text-xs font-extrabold opacity-75">
                  Loading global scores...
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="py-8 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.06] border border-white/50 dark:border-white/15 text-center space-y-1">
                  <div className="text-sm font-black">No global scores yet</div>
                  <div className="text-xs font-bold opacity-80">
                    Play a 2:00 match to claim the number 1 spot!
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {leaderboard.map((entry, idx) => {
                    const isMe = entry.playerId === myIdentity.playerId;
                    const rank = idx + 1;
                    return (
                      <div
                        key={entry.playerId}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border backdrop-blur-xl ${
                          isMe
                            ? 'bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md'
                            : 'bg-white/35 dark:bg-white/[0.08] border-white/55 dark:border-white/15'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl border border-white/55 dark:border-white/25 flex items-center justify-center font-black text-xs shrink-0 ${
                              rank === 1
                                ? 'bg-[#facc15] text-[#291002]'
                                : rank === 2
                                  ? 'bg-[#fffaf3] text-[#291002]'
                                  : rank === 3
                                    ? 'bg-[#fb923c] text-[#291002]'
                                    : 'backdrop-blur-md bg-white/35 dark:bg-white/10 text-[#291002] dark:text-[#fff4e8]'
                            }`}
                          >
                            {rank}
                          </div>
                          <div className="shrink-0">
                            <AvatarRenderer avatar={entry.avatar} size={30} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black truncate">
                              {entry.playerName}
                              {isMe ? ' (You)' : ''}
                            </div>
                            <div className="text-[11px] font-bold opacity-80">
                              {entry.bestSaves} saves · {entry.bestStreak} best streak
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-lg font-black tabular-nums leading-none">
                            {entry.bestScore}
                          </div>
                          <div className="text-[10px] font-extrabold uppercase opacity-75">
                            pts
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* LIVE FRONT-VIEW GAME SCREEN */}
        {screen === 'soccer' && (
          <div className="space-y-3">
            {/* Top HUD: Lives + Big Score Box + 2:00 Match Timer */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Infinite Lives + Saves/Goals */}
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.1] border border-white/60 dark:border-white/20 text-xs font-black shadow-sm">
                <InfinityIcon className="w-4 h-4 text-[#b34d00] dark:text-[#ffae52]" />
                <span>Lives</span>
                <span className="opacity-50">|</span>
                <span>Saves {hud.saves}</span>
                <span className="opacity-50">|</span>
                <span>Goals {hud.goalsAllowed}</span>
              </div>

              {/* Center Score + Timer */}
              <div className="flex items-center gap-3">
                <div className="px-6 py-2 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.12] border border-white/60 dark:border-white/20 shadow-md min-w-[130px] text-center">
                  <div className="text-[10px] font-black uppercase tracking-widest opacity-75">
                    Score
                  </div>
                  <div className="text-3xl font-black leading-none text-[#291002] dark:text-[#fff4e6]">
                    {hud.score}
                  </div>
                </div>

                <div
                  className={`px-5 py-2 rounded-2xl border backdrop-blur-2xl shadow-md min-w-[116px] text-center ${
                    timeUrgent
                      ? 'bg-rose-600/80 border-white/45 text-[#fffaf3]'
                      : 'bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8]'
                  }`}
                >
                  <div className="text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1 opacity-90">
                    <Timer className="w-3 h-3" />
                    <span>Time</span>
                  </div>
                  <div className="text-3xl font-black leading-none tabular-nums">
                    {formatClock(hud.timeRemaining)}
                  </div>
                </div>
              </div>

              {/* Best & Streak */}
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.1] border border-white/60 dark:border-white/20 text-xs font-black shadow-sm">
                <Trophy className="w-4 h-4 text-[#b34d00] dark:text-[#ffae52]" />
                <span>Best {stats.bestScore}</span>
                {hud.streak > 1 && (
                  <span className="ml-1 px-2 py-0.5 rounded-lg bg-[#ff9429]/80 dark:bg-[#cc5c00]/80 text-white dark:text-[#fff4e8]">
                    {hud.streak}x
                  </span>
                )}
              </div>
            </div>

            {/* Canvas Container */}
            <div className="relative w-full rounded-3xl overflow-hidden border border-white/55 dark:border-white/25 shadow-xl bg-[#48a846]">
              <canvas
                ref={canvasRef}
                className="w-full h-auto block select-none"
                style={{ aspectRatio: `${VIRTUAL_W} / ${VIRTUAL_H}` }}
              />

              {/* Game Over / Time Up Overlay */}
              {hud.phase === 'gameover' && (
                <div className="absolute inset-0 backdrop-blur-md bg-[#291002]/60 flex items-center justify-center p-4">
                  <div className="w-full max-w-sm rounded-3xl backdrop-blur-2xl bg-[#ffc285]/85 dark:bg-[#291002]/80 border border-white/60 dark:border-white/20 shadow-2xl p-6 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/60 flex items-center justify-center">
                      <SquareSoccerBallIcon className="w-10 h-10" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black tracking-tight">
                        {hud.endReason === 'timeup' ? "Time's Up!" : 'Match Over'}
                      </h2>
                      {hud.isNewBest && (
                        <div className="mt-1 inline-block px-3 py-0.5 rounded-lg backdrop-blur-xl bg-[#ff9429]/80 border border-white/55 text-white text-xs font-black">
                          New Best Score!
                        </div>
                      )}
                      {leaderboardNotice && (
                        <div className="mt-1.5 text-[11px] font-extrabold opacity-80">
                          {leaderboardNotice}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <div className="p-2 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20">
                        <div className="text-[10px] font-extrabold opacity-75">Score</div>
                        <div className="text-lg font-black">{hud.score}</div>
                      </div>
                      <div className="p-2 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20">
                        <div className="text-[10px] font-extrabold opacity-75">Saves</div>
                        <div className="text-lg font-black">{hud.saves}</div>
                      </div>
                      <div className="p-2 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20">
                        <div className="text-[10px] font-extrabold opacity-75">Goals</div>
                        <div className="text-lg font-black">{hud.goalsAllowed}</div>
                      </div>
                      <div className="p-2 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20">
                        <div className="text-[10px] font-extrabold opacity-75">Streak</div>
                        <div className="text-lg font-black">{hud.bestRunStreak}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={startSoccerGame}
                        className="flex-1 py-3 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Play Again</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setScreen('hub');
                        }}
                        className="px-4 py-3 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm font-black text-sm cursor-pointer transition"
                      >
                        Hub
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Controls bar + Touch buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                <span className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20">
                  W / Up / Space: Jump
                </span>
                <span className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20">
                  A / D or Arrows: Move
                </span>
                <span className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20">
                  Kicker: {hud.kickerName}
                </span>
              </div>

              <div className="flex items-center gap-2 sm:hidden">
                <button
                  type="button"
                  onPointerDown={() => {
                    keysRef.current.left = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.left = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.left = false;
                  }}
                  className="px-4 py-2.5 rounded-xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 shadow-sm font-black text-sm"
                >
                  Left
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    keysRef.current.right = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.right = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.right = false;
                  }}
                  className="px-4 py-2.5 rounded-xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 shadow-sm font-black text-sm"
                >
                  Right
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    keysRef.current.upJustPressed = true;
                    keysRef.current.up = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.up = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.up = false;
                  }}
                  className="px-4 py-2.5 rounded-xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md font-black text-sm"
                >
                  Jump
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
