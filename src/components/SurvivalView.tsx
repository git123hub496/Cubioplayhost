import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Hammer,
  Flame,
  Heart,
  Sun,
  Moon,
  Plus,
  Users,
  Globe,
  RefreshCw,
  MessageSquare,
  Send,
  Trash2,
  X,
  Play,
  Package,
  SlidersHorizontal,
  Copy,
  Check,
  Menu,
  Utensils,
  Smartphone,
  Pickaxe,
  Layers,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Swords,
  Backpack,
  AlertTriangle,
  Boxes,
} from 'lucide-react';
import { AvatarConfig } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { GlobalSeasonalBackdrop } from '../services/appTheme';
import { isValidCubeSkinDataUrl } from '../services/avatarStyle';
import { drawCharacterAvatar } from './GameCanvas';
import { SurvivalItemIcon } from './SurvivalItemIcon';
import { SurvivalModModal } from './SurvivalModModal';
import {
  findSurvivalCookerRecipe,
  getActiveSurvivalModModifiers,
  getAllSurvivalCookerRecipes,
  getAllSurvivalCrafterRecipes,
  getCustomMobMoveProfile,
  getCustomSurvivalMobById,
  getModItemCustomSvg,
  resolveSurvivalItemDef,
  subscribeSurvivalMods,
} from '../services/survivalModService';
import { addCoinsToWallet } from '../services/petService';
import { getMyCreatorId } from '../services/mapStorage';
import { sounds } from '../services/sound';
import {
  getSurvivalDayBuiltinTracks,
  getSurvivalNightBuiltinTracks,
  musicPlayer,
} from '../services/musicEngine';
import {
  BAG_SLOT_COUNT,
  BIOME_LABELS,
  BLOCK_SIZE,
  CHUNK_WIDTH,
  DAY_CYCLE_SECONDS,
  DEFAULT_SURVIVAL_RULES,
  HOTBAR_SLOT_COUNT,
  MOB_KIND_PROFILES,
  SEA_LEVEL,
  SURVIVAL_RULE_INFO,
  SurvivalAnimal,
  SurvivalBiomeId,
  SurvivalBlockId,
  SurvivalChatMessage,
  SurvivalChunk,
  SurvivalItemId,
  SurvivalMob,
  SurvivalPeerState,
  SurvivalRuleKey,
  SurvivalRules,
  SurvivalServerRecord,
  SurvivalSlot,
  SurvivalSlotRef,
  SurvivalStorage,
  SurvivalWsClient,
  WORLD_HEIGHT,
  addItemToStorage,
  consumeItemFromStorage,
  createDefaultSurvivalStorage,
  createSurvivalServer,
  deleteSurvivalServer,
  generateSurvivalChunk,
  getBiomeForWorldX,
  getBlendedSkyColor,
  getDepthDarkness,
  getMobDefeatReward,
  getStorageItemCounts,
  getSurfaceHeight,
  joinSurvivalServerByCode,
  listSurvivalServers,
  loadSurvivalInventory,
  moveStorageSlot,
  pickMobForSpawn,
  resolveJoinedPlayerState,
  saveSurvivalInventory,
  saveSurvivalPlayerState,
  saveSurvivalServerState,
} from '../services/survivalService';

interface SurvivalViewProps {
  avatar: AvatarConfig;
  onBack: () => void;
}

interface CookerState {
  inputItem: SurvivalItemId | null;
  inputCount: number;
  fuelItem: SurvivalItemId | null;
  fuelCount: number;
  fuelRemainingSec: number;
  fuelTotalSec: number;
  cookProgressSec: number;
  outputItem: SurvivalItemId | null;
  outputCount: number;
}

const INITIAL_COOKER: CookerState = {
  inputItem: null,
  inputCount: 0,
  fuelItem: null,
  fuelCount: 0,
  fuelRemainingSec: 0,
  fuelTotalSec: 0,
  cookProgressSec: 0,
  outputItem: null,
  outputCount: 0,
};

const SURVIVAL_PLAYER_ID_KEY = 'cag_survival_player_id';

function getSurvivalPlayerId(): string {
  try {
    let id = sessionStorage.getItem(SURVIVAL_PLAYER_ID_KEY);
    if (!id) {
      id = `surv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SURVIVAL_PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return `surv_${Date.now()}`;
  }
}

const modBlockSvgImgCache = new Map<string, HTMLImageElement>();

function getCachedModSvgImg(url: string): HTMLImageElement | null {
  let img = modBlockSvgImgCache.get(url);
  if (!img && typeof Image !== 'undefined') {
    img = new Image();
    img.src = url;
    modBlockSvgImgCache.set(url, img);
  }
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

// Draw a sharp non-rounded square cube matching CubioWorkshop's beveled block style
function drawStyledBlock(
  ctx: CanvasRenderingContext2D,
  block: SurvivalBlockId,
  sx: number,
  sy: number,
  size: number,
  crackProgress = 0,
  timeSec = 0,
  hasAirAbove = false
) {
  if (block === 'air') return;

  if (block === 'door_open') {
    ctx.save();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx + 1, sy, 6, size);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(sx + 2, sy + 2, 4, size - 4);
    ctx.restore();
    return;
  }

  if (block === 'water') {
    ctx.save();
    const wave = Math.sin(timeSec * 3.2 + sx * 0.08) * 1.8;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.56)';
    ctx.fillRect(
      sx,
      sy + (hasAirAbove ? 3 + wave * 0.5 : 0),
      size,
      size - (hasAirAbove ? 3 + wave * 0.5 : 0)
    );
    if (hasAirAbove) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.fillRect(sx, sy + 2 + wave * 0.5, size, 3.5);
    } else {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(sx + 4, sy + size * 0.35 + wave * 0.3, size - 8, 2);
    }
    ctx.restore();
    return;
  }

  const def = resolveSurvivalItemDef(block);
  if (!def) {
    ctx.save();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(sx, sy, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(sx + 0.5, sy + 0.5, size - 1, size - 1);
    ctx.restore();
    return;
  }

  ctx.save();

  if ((block as string).startsWith('mod_')) {
    const customSvgUrl = getModItemCustomSvg(block);
    const customImg = customSvgUrl ? getCachedModSvgImg(customSvgUrl) : null;
    if (customImg) {
      ctx.drawImage(customImg, sx, sy, size, size);
    } else {
      const grad = ctx.createLinearGradient(sx, sy, sx, sy + size);
      grad.addColorStop(0, def.color || '#38bdf8');
      grad.addColorStop(1, def.accentColor || '#0369a1');
      ctx.fillStyle = grad;
      ctx.fillRect(sx, sy, size, size);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(sx + 1, sy + 1, size - 2, size * 0.18);
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, size - 1, size - 1);
    }
    if (crackProgress > 0.02) {
      ctx.fillStyle = `rgba(15,23,42,${Math.min(0.55, crackProgress * 0.5)})`;
      ctx.fillRect(sx, sy, size, size);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + size * 0.2, sy + size * 0.2);
      ctx.lineTo(sx + size * (0.2 + crackProgress * 0.6), sy + size * (0.2 + crackProgress * 0.55));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (block === 'bed') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx + 2, sy + size * 0.44, 4, size * 0.56);
    ctx.fillRect(sx + size - 6, sy + size * 0.54, 4, size * 0.46);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx + 4, sy + size * 0.68, size - 8, size * 0.18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx + 5, sy + size * 0.48, size * 0.28, size * 0.2);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(sx + 5 + size * 0.28, sy + size * 0.48, size * 0.56, size * 0.22);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 4, sy + size * 0.47, size - 8, size * 0.39);
    ctx.restore();
    return;
  }

  if (block === 'ladder') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx + size * 0.2, sy, size * 0.12, size);
    ctx.fillRect(sx + size * 0.68, sy, size * 0.12, size);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sx + size * 0.2, sy + size * 0.18, size * 0.6, size * 0.1);
    ctx.fillRect(sx + size * 0.2, sy + size * 0.46, size * 0.6, size * 0.1);
    ctx.fillRect(sx + size * 0.2, sy + size * 0.74, size * 0.6, size * 0.1);
    ctx.restore();
    return;
  }

  if (block === 'fence') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(sx + size * 0.18, sy + size * 0.22, size * 0.16, size * 0.78);
    ctx.fillRect(sx + size * 0.66, sy + size * 0.22, size * 0.16, size * 0.78);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sx, sy + size * 0.36, size, size * 0.12);
    ctx.fillRect(sx, sy + size * 0.64, size, size * 0.12);
    ctx.restore();
    return;
  }

  if (block === 'window_pane') {
    ctx.fillStyle = 'rgba(186,230,253,0.48)';
    ctx.fillRect(sx + 2, sy + 2, size - 4, size - 4);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sx + 2, sy + 2, size - 4, size - 4);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.5, sy + 2);
    ctx.lineTo(sx + size * 0.5, sy + size - 2);
    ctx.moveTo(sx + 2, sy + size * 0.5);
    ctx.lineTo(sx + size - 2, sy + size * 0.5);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (block === 'crystal_lamp') {
    const cx = sx + size * 0.5;
    const cy = sy + size * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.68);
    grad.addColorStop(0, 'rgba(56,189,248,0.85)');
    grad.addColorStop(0.55, 'rgba(168,85,247,0.45)');
    grad.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx + size * 0.24, sy + size * 0.16, size * 0.52, size * 0.68);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx + size * 0.24, sy + size * 0.16, size * 0.52, size * 0.68);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx + size * 0.34, sy + size * 0.28, size * 0.32, size * 0.44);
    ctx.restore();
    return;
  }

  if (block === 'campfire') {
    const cx = sx + size * 0.5;
    const flicker = Math.sin(timeSec * 16 + sx * 0.3) * 2;
    const grad = ctx.createRadialGradient(cx, sy + size * 0.5, 2, cx, sy + size * 0.5, size * 0.68);
    grad.addColorStop(0, 'rgba(254,240,138,0.9)');
    grad.addColorStop(0.55, 'rgba(249,115,22,0.5)');
    grad.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, sy + size * 0.5, size * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(cx + flicker * 0.25, sy + size * 0.48, size * 0.24, size * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(cx - flicker * 0.2, sy + size * 0.52, size * 0.14, size * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx + 4, sy + size * 0.72, size - 8, size * 0.16);
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx + 6, sy + size * 0.85, size - 12, size * 0.15);
    ctx.restore();
    return;
  }

  if (block === 'torch') {
    const cx = sx + size * 0.5;
    const flicker = Math.sin(timeSec * 14 + sx * 0.2) * 1.6;
    ctx.fillStyle = '#92400e';
    ctx.fillRect(cx - size * 0.1, sy + size * 0.34, size * 0.2, size * 0.62);

    const grad = ctx.createRadialGradient(
      cx,
      sy + size * 0.28,
      2,
      cx,
      sy + size * 0.28,
      size * 0.55
    );
    grad.addColorStop(0, 'rgba(254,240,138,0.95)');
    grad.addColorStop(0.45, 'rgba(251,146,60,0.55)');
    grad.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, sy + size * 0.28, size * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(
      cx + flicker * 0.3,
      sy + size * 0.25,
      size * 0.15,
      size * 0.22,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
    return;
  }

  if (block === 'coral') {
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(sx + size * 0.22, sy + size * 0.42, size * 0.16, size * 0.58);
    ctx.fillRect(sx + size * 0.44, sy + size * 0.24, size * 0.16, size * 0.76);
    ctx.fillRect(sx + size * 0.64, sy + size * 0.48, size * 0.14, size * 0.52);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(sx + size * 0.16, sy + size * 0.36, size * 0.22, size * 0.14);
    ctx.fillRect(sx + size * 0.4, sy + size * 0.18, size * 0.24, size * 0.14);
    ctx.fillRect(sx + size * 0.6, sy + size * 0.42, size * 0.22, size * 0.14);
    ctx.restore();
    return;
  }

  if (block === 'glow_shroom') {
    const cx = sx + size * 0.5;
    const cy = sy + size * 0.45;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.72);
    g.addColorStop(0, 'rgba(34, 211, 238, 0.8)');
    g.addColorStop(0.55, 'rgba(168, 85, 247, 0.35)');
    g.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(cx - size * 0.1, sy + size * 0.52, size * 0.2, size * 0.48);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(sx + size * 0.18, sy + size * 0.26, size * 0.64, size * 0.28);
    ctx.fillStyle = '#a5f3fc';
    ctx.fillRect(sx + size * 0.26, sy + size * 0.32, size * 0.14, size * 0.12);
    ctx.fillRect(sx + size * 0.56, sy + size * 0.34, size * 0.14, size * 0.1);
    ctx.restore();
    return;
  }

  if (block === 'bamboo') {
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(sx + size * 0.36, sy, size * 0.28, size);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(sx + size * 0.4, sy, size * 0.1, size);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(sx + size * 0.33, sy + size * 0.3, size * 0.34, 3);
    ctx.fillRect(sx + size * 0.33, sy + size * 0.72, size * 0.34, 3);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(sx + size * 0.62, sy + size * 0.22, size * 0.24, size * 0.12);
    ctx.fillRect(sx + size * 0.14, sy + size * 0.58, size * 0.24, size * 0.12);
    ctx.restore();
    return;
  }

  if (block === 'shroom_stem') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sx + size * 0.24, sy, size * 0.52, size);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx + size * 0.3, sy, size * 0.18, size);
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + size * 0.24, sy, size * 0.52, size);
    ctx.restore();
    return;
  }

  const isGlass =
    block === 'glass' ||
    block === 'ice' ||
    block === 'packed_ice' ||
    block === 'leaves' ||
    block === 'palm_leaves' ||
    block === 'cherry_leaves' ||
    block === 'swamp_leaves';
  ctx.globalAlpha =
    block === 'glass'
      ? 0.58
      : block === 'ice'
      ? 0.84
      : block === 'packed_ice'
      ? 0.92
      : block === 'leaves' ||
        block === 'palm_leaves' ||
        block === 'cherry_leaves' ||
        block === 'swamp_leaves'
      ? 0.92
      : 1;

  // Sharp square cube fill
  const grad = ctx.createLinearGradient(sx, sy, sx, sy + size);
  grad.addColorStop(0, def.color);
  grad.addColorStop(1, def.accentColor);
  ctx.fillStyle = grad;
  ctx.fillRect(sx, sy, size, size);

  // Top biome cap (sharp square strip)
  if (
    block === 'grass' ||
    block === 'snow' ||
    block === 'jungle_grass' ||
    block === 'blossom_grass' ||
    block === 'mycelium'
  ) {
    ctx.fillStyle =
      block === 'snow'
        ? '#ffffff'
        : block === 'jungle_grass'
        ? '#34d399'
        : block === 'blossom_grass'
        ? '#f9a8d4'
        : block === 'mycelium'
        ? '#c084fc'
        : '#84cc16';
    ctx.fillRect(sx, sy, size, size * 0.32);
  }

  // Cherry & Swamp wood bark lines
  if (block === 'cherry_wood' || block === 'swamp_wood') {
    ctx.fillStyle = block === 'cherry_wood' ? 'rgba(253,164,175,0.4)' : 'rgba(20,83,45,0.6)';
    ctx.fillRect(sx + size * 0.2, sy, 3, size);
    ctx.fillRect(sx + size * 0.65, sy, 3, size);
  }

  // Cherry petals & Swamp willow flecks
  if (block === 'cherry_leaves') {
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(sx + size * 0.16, sy + size * 0.18, size * 0.2, size * 0.18);
    ctx.fillRect(sx + size * 0.6, sy + size * 0.54, size * 0.22, size * 0.18);
  } else if (block === 'swamp_leaves') {
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(sx + size * 0.14, sy + size * 0.68, size * 0.16, size * 0.32);
    ctx.fillRect(sx + size * 0.66, sy + size * 0.62, size * 0.16, size * 0.38);
  }

  // Giant glowing mushroom cap spots
  if (block === 'shroom_cap') {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx + size * 0.16, sy + size * 0.2, size * 0.2, size * 0.2);
    ctx.fillRect(sx + size * 0.62, sy + size * 0.26, size * 0.18, size * 0.18);
    ctx.fillStyle = '#ddd6fe';
    ctx.fillRect(sx + size * 0.38, sy + size * 0.58, size * 0.22, size * 0.18);
  }

  // Magma stone glowing cracks
  if (block === 'magma_stone') {
    const pulse = 0.68 + Math.sin(timeSec * 4 + sx * 0.08) * 0.28;
    ctx.strokeStyle = `rgba(251, 146, 60, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.15, sy + size * 0.22);
    ctx.lineTo(sx + size * 0.48, sy + size * 0.48);
    ctx.lineTo(sx + size * 0.3, sy + size * 0.84);
    ctx.moveTo(sx + size * 0.78, sy + size * 0.18);
    ctx.lineTo(sx + size * 0.56, sy + size * 0.56);
    ctx.lineTo(sx + size * 0.84, sy + size * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(sx + size * 0.44, sy + size * 0.44, size * 0.14, size * 0.14);
  }

  // Packed ice diagonal facets & basalt ridges
  if (block === 'packed_ice') {
    ctx.strokeStyle = 'rgba(224,242,254,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.18, sy + size * 0.76);
    ctx.lineTo(sx + size * 0.56, sy + size * 0.22);
    ctx.moveTo(sx + size * 0.5, sy + size * 0.82);
    ctx.lineTo(sx + size * 0.84, sy + size * 0.32);
    ctx.stroke();
  } else if (block === 'basalt') {
    ctx.fillStyle = 'rgba(15,23,42,0.5)';
    ctx.fillRect(sx + size * 0.24, sy, 2.5, size);
    ctx.fillRect(sx + size * 0.72, sy, 2.5, size);
  }

  // Palm wood horizontal trunk rings
  if (block === 'palm_wood') {
    ctx.fillStyle = 'rgba(120, 53, 15, 0.55)';
    ctx.fillRect(sx, sy + size * 0.28, size, 3);
    ctx.fillRect(sx, sy + size * 0.68, size, 3);
  }

  // Moss stone emerald patches
  if (block === 'moss_stone') {
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(sx + size * 0.12, sy + size * 0.12, size * 0.34, size * 0.24);
    ctx.fillRect(sx + size * 0.54, sy + size * 0.52, size * 0.32, size * 0.26);
  }

  // Obsidian crystalline cracks
  if (block === 'obsidian') {
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.2, sy + size * 0.25);
    ctx.lineTo(sx + size * 0.55, sy + size * 0.5);
    ctx.lineTo(sx + size * 0.42, sy + size * 0.82);
    ctx.stroke();
  }

  // Ore crystal/metal square flecks
  if (
    block === 'coal_ore' ||
    block === 'iron_ore' ||
    block === 'gold_ore' ||
    block === 'crystal_ore' ||
    block === 'ruby_ore'
  ) {
    ctx.fillStyle = def.accentColor;
    const spots = [
      [0.2, 0.22, 0.16],
      [0.62, 0.28, 0.14],
      [0.34, 0.62, 0.17],
      [0.7, 0.66, 0.13],
    ];
    for (const [ox, oy, or] of spots) {
      ctx.fillRect(sx + size * ox, sy + size * oy, size * or, size * or);
    }
  }

  // Crafter crafting grid inlay
  if (block === 'crafter') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(sx + size * 0.18, sy + size * 0.18, size * 0.64, size * 0.64);
    ctx.strokeStyle = 'rgba(120,53,15,0.75)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx + size * 0.24, sy + size * 0.24, size * 0.52, size * 0.52);
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.5, sy + size * 0.24);
    ctx.lineTo(sx + size * 0.5, sy + size * 0.76);
    ctx.moveTo(sx + size * 0.24, sy + size * 0.5);
    ctx.lineTo(sx + size * 0.76, sy + size * 0.5);
    ctx.stroke();
  }

  // Cooker glowing furnace mouth
  if (block === 'cooker') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx + size * 0.22, sy + size * 0.38, size * 0.56, size * 0.44);
    const emberGrad = ctx.createRadialGradient(
      sx + size * 0.5,
      sy + size * 0.64,
      1,
      sx + size * 0.5,
      sy + size * 0.64,
      size * 0.28
    );
    emberGrad.addColorStop(0, '#fef08a');
    emberGrad.addColorStop(0.55, '#f97316');
    emberGrad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = emberGrad;
    ctx.beginPath();
    ctx.arc(sx + size * 0.5, sy + size * 0.64, size * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brick / Sandstone / Snow Brick / Mossy Brick mortar lines
  if (
    block === 'brick' ||
    block === 'sandstone' ||
    block === 'snow_brick' ||
    block === 'mossy_brick'
  ) {
    ctx.strokeStyle =
      block === 'mossy_brick'
        ? '#22c55e'
        : block === 'snow_brick'
        ? '#7dd3fc'
        : block === 'sandstone'
        ? 'rgba(180,83,9,0.55)'
        : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy + size * 0.5);
    ctx.lineTo(sx + size, sy + size * 0.5);
    ctx.moveTo(sx + size * 0.5, sy);
    ctx.lineTo(sx + size * 0.5, sy + size * 0.5);
    ctx.moveTo(sx + size * 0.25, sy + size * 0.5);
    ctx.lineTo(sx + size * 0.25, sy + size);
    ctx.stroke();
  }

  if (block === 'door') {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 3, sy + 3, size - 6, size - 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(sx + size - 9, sy + size * 0.46, 3.5, 4);
  }

  if (block === 'crate') {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sx + 4, sy + 4, size - 8, size - 8);
    ctx.beginPath();
    ctx.moveTo(sx + 4, sy + 4);
    ctx.lineTo(sx + size - 4, sy + size - 4);
    ctx.moveTo(sx + size - 4, sy + 4);
    ctx.lineTo(sx + 4, sy + size - 4);
    ctx.stroke();
  }

  if (block === 'bookshelf') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx + 4, sy + 5, size - 8, size * 0.34);
    ctx.fillRect(sx + 4, sy + size * 0.55, size - 8, size * 0.34);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + 6, sy + 6, 5, size * 0.3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx + 13, sy + 6, 5, size * 0.3);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(sx + 20, sy + 6, 6, size * 0.3);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(sx + 7, sy + size * 0.57, 6, size * 0.3);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(sx + 15, sy + size * 0.57, 5, size * 0.3);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(sx + 22, sy + size * 0.57, 5, size * 0.3);
  }

  if (
    block === 'stone_slab' ||
    block === 'iron_block' ||
    block === 'gold_block' ||
    block === 'crystal_block'
  ) {
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(sx + 5, sy + 5, size - 10, size - 10);
  }

  // Top highlight strip (sharp edge)
  ctx.fillStyle = isGlass ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.24)';
  ctx.fillRect(sx + 1, sy + 1, size - 2, size * 0.18);

  // Subtle square grid edge
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, size - 1, size - 1);

  // Mining crack overlay
  if (crackProgress > 0.02) {
    ctx.fillStyle = `rgba(15,23,42,${Math.min(0.55, crackProgress * 0.5)})`;
    ctx.fillRect(sx, sy, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.2, sy + size * 0.2);
    ctx.lineTo(
      sx + size * (0.2 + crackProgress * 0.6),
      sy + size * (0.2 + crackProgress * 0.55)
    );
    if (crackProgress > 0.4) {
      ctx.moveTo(sx + size * 0.78, sy + size * 0.22);
      ctx.lineTo(sx + size * 0.35, sy + size * 0.78);
    }
    ctx.stroke();
  }

  ctx.restore();
}

function drawStyledMobCube(
  ctx: CanvasRenderingContext2D,
  mob: SurvivalMob,
  sx: number,
  sy: number,
  timeSec = 0
) {
  const customMob = getCustomSurvivalMobById(mob.kind as string);
  const customProfile = customMob ? getCustomMobMoveProfile(mob.kind as string) : null;
  const profile = MOB_KIND_PROFILES[mob.kind] || customProfile || MOB_KIND_PROFILES.stalker;
  const w = profile.width;
  const h = profile.height;
  ctx.save();

  const palette: Record<string, [string, string, string]> = {
    stalker: ['#9333ea', '#581c87', '#fde047'],
    wraith: ['#f59e0b', '#92400e', '#fef08a'],
    frost_brute: ['#0284c7', '#1e3a8a', '#bae6fd'],
    shadow_slime: ['#e11d48', '#881337', '#fecdd3'],
    cave_bat: ['#334155', '#0f172a', '#f43f5e'],
    magma_golem: ['#44403c', '#1c1917', '#fb923c'],
    spore_crawler: ['#7c3aed', '#3b0764', '#22d3ee'],
    dune_scorpion: ['#d97706', '#78350f', '#fef08a'],
    marsh_lurker: ['#0d9488', '#134e4a', '#fde047'],
    bamboo_spirit: ['#10b981', '#064e3b', '#ecfdf5'],
    petal_phantom: ['#f472b6', '#be185d', '#fdf2f8'],
    ice_elemental: ['#38bdf8', '#0369a1', '#e0f2fe'],
    abyss_reaper: ['#1e1b4b', '#090d16', '#f43f5e'],
  };
  const [cTop, cBot, eyeCol] = customMob
    ? [customMob.colorTop || '#14b8a6', customMob.colorBottom || '#0f766e', customMob.eyeColor || '#fef08a']
    : palette[mob.kind] || palette.stalker;
  const isFlashing = Boolean(mob.hitFlashUntil && Date.now() < mob.hitFlashUntil);
  const hoverOff = profile.flying ? Math.sin(timeSec * 5 + mob.x * 0.04) * 3.5 : 0;
  const drawY = sy + hoverOff;

  if (mob.kind === 'cave_bat') {
    const flap = Math.sin(timeSec * 18 + mob.x * 0.05) * 6;
    ctx.fillStyle = isFlashing ? '#ffffff' : '#1e293b';
    // Flapping wings
    ctx.beginPath();
    ctx.moveTo(sx + 4, drawY + 10);
    ctx.lineTo(sx - 10, drawY + 2 + flap);
    ctx.lineTo(sx - 4, drawY + 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx + w - 4, drawY + 10);
    ctx.lineTo(sx + w + 10, drawY + 2 + flap);
    ctx.lineTo(sx + w + 4, drawY + 16);
    ctx.closePath();
    ctx.fill();
    // Ears
    ctx.fillRect(sx + 4, drawY - 4, 4, 5);
    ctx.fillRect(sx + w - 8, drawY - 4, 4, 5);
  } else if (mob.kind === 'dune_scorpion') {
    // Curved stinger tail & front pincer
    ctx.fillStyle = isFlashing ? '#ffffff' : '#b45309';
    const tailX = mob.faceRight ? sx - 6 : sx + w;
    ctx.fillRect(tailX, drawY - 6, 6, 16);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(tailX + (mob.faceRight ? 2 : 0), drawY - 9, 4, 4);
    const clawX = mob.faceRight ? sx + w : sx - 7;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(clawX, drawY + 8, 7, 5);
  } else if (mob.kind === 'ice_elemental') {
    // Orbiting crystal shards
    ctx.fillStyle = '#bae6fd';
    for (let i = 0; i < 3; i++) {
      const ang = timeSec * 3.2 + (i * Math.PI * 2) / 3;
      const ox = sx + w / 2 + Math.cos(ang) * 20 - 3;
      const oy = drawY + h / 2 + Math.sin(ang) * 14 - 3;
      ctx.fillRect(ox, oy, 6, 6);
    }
  } else if (mob.kind === 'abyss_reaper') {
    // Crimson horns + glowing aura
    const aura = ctx.createRadialGradient(
      sx + w / 2,
      drawY + h / 2,
      4,
      sx + w / 2,
      drawY + h / 2,
      w * 0.95
    );
    aura.addColorStop(0, 'rgba(244,63,94,0.45)');
    aura.addColorStop(1, 'rgba(244,63,94,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(sx + w / 2, drawY + h / 2, w * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(sx + 3, drawY - 6, 4, 7);
    ctx.fillRect(sx + w - 7, drawY - 6, 4, 7);
  }

  const grad = ctx.createLinearGradient(sx, drawY, sx, drawY + h);
  grad.addColorStop(0, isFlashing ? '#ffffff' : cTop);
  grad.addColorStop(1, isFlashing ? '#fca5a5' : cBot);

  ctx.fillStyle = grad;
  ctx.fillRect(sx, drawY, w, h);

  if (mob.kind === 'magma_golem') {
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 5, drawY + 6);
    ctx.lineTo(sx + w * 0.45, drawY + h * 0.55);
    ctx.lineTo(sx + w - 6, drawY + h - 5);
    ctx.stroke();
  } else if (mob.kind === 'spore_crawler') {
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(sx - 2, drawY - 4, w + 4, 9);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(sx + 4, drawY - 2, 4, 4);
    ctx.fillRect(sx + w - 9, drawY - 2, 4, 4);
  } else if (mob.kind === 'marsh_lurker') {
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(sx + 5, drawY - 4, 4, 4);
    ctx.fillRect(sx + 13, drawY - 5, 4, 5);
    ctx.fillRect(sx + 21, drawY - 4, 4, 4);
  } else if (mob.kind === 'petal_phantom' || mob.kind === 'bamboo_spirit') {
    ctx.fillStyle = mob.kind === 'petal_phantom' ? '#fbcfe8' : '#a7f3d0';
    ctx.fillRect(sx + 2, drawY + h - 4, 5, 5);
    ctx.fillRect(sx + w - 7, drawY + h - 4, 5, 5);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(sx + 2, drawY + 2, w - 4, 5);

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(sx, drawY, w, h);

  const eyeOff = mob.faceRight ? 3 : -3;
  ctx.fillStyle = eyeCol;
  ctx.fillRect(sx + w * 0.24 + eyeOff, drawY + h * 0.36, 5, 4);
  ctx.fillRect(sx + w * 0.6 + eyeOff, drawY + h * 0.36, 5, 4);

  // HP Bar
  ctx.fillStyle = 'rgba(15,23,42,0.58)';
  ctx.fillRect(sx - 4, drawY - 10, w + 8, 4.5);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(sx - 4, drawY - 10, (w + 8) * Math.max(0, mob.hp / mob.maxHp), 4.5);

  ctx.restore();
}

function drawStyledAnimal(
  ctx: CanvasRenderingContext2D,
  animal: SurvivalAnimal,
  sx: number,
  sy: number,
  timeSec: number
) {
  ctx.save();
  const dir = animal.faceRight ? 1 : -1;

  if (animal.kind === 'cow') {
    // 32x24 crisp pixel cow
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, sy + 2, 30, 16);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(sx + 4, sy + 4, 8, 7);
    ctx.fillRect(sx + 16, sy + 8, 7, 6);
    // Legs
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx + 3, sy + 18, 5, 6);
    ctx.fillRect(sx + 22, sy + 18, 5, 6);
    // Head
    const hx = animal.faceRight ? sx + 22 : sx - 6;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(hx, sy + 1, 12, 12);
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(hx + (animal.faceRight ? 4 : 0), sy + 8, 8, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(hx + 2, sy - 2, 3, 3);
    ctx.fillRect(hx + 7, sy - 2, 3, 3);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(hx + (animal.faceRight ? 7 : 3), sy + 4, 2.5, 2.5);
  } else if (animal.kind === 'sheep') {
    // Fluffy wool cube
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, sy + 2, 26, 15);
    ctx.strokeStyle = 'rgba(148,163,184,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, sy + 2, 26, 15);
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx + 4, sy + 17, 4, 5);
    ctx.fillRect(sx + 18, sy + 17, 4, 5);
    const hx = animal.faceRight ? sx + 19 : sx - 5;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(hx, sy + 3, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx + (animal.faceRight ? 6 : 2), sy + 6, 2.5, 2.5);
  } else if (animal.kind === 'chicken') {
    const hop = Math.abs(Math.sin(timeSec * 8 + animal.x * 0.05)) * 1.5;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx + 2, sy + 4 - hop, 16, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx + (animal.faceRight ? 12 : 2), sy - hop, 8, 8);
    // Red comb & orange beak
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + (animal.faceRight ? 14 : 4), sy - 3 - hop, 4, 3);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sx + (animal.faceRight ? 20 : -2), sy + 3 - hop, 4, 3);
    ctx.fillRect(sx + 6, sy + 16, 2.5, 4);
    ctx.fillRect(sx + 12, sy + 16, 2.5, 4);
  } else if (animal.kind === 'fish') {
    const tailWag = Math.sin(timeSec * 11 + animal.x * 0.1) * 2.5;
    const bodyX = sx + 4;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bodyX, sy + 4, 16, 10);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(bodyX + 3, sy + 7, 10, 4);
    // Tail fin
    ctx.fillStyle = '#0284c7';
    const tailX = dir > 0 ? bodyX - 6 : bodyX + 16;
    ctx.fillRect(tailX, sy + 3 + tailWag * 0.5, 6, 12);
    // Eye
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dir > 0 ? bodyX + 12 : bodyX + 2, sy + 6, 2.5, 2.5);
  }

  ctx.restore();
}

export const SurvivalView: React.FC<SurvivalViewProps> = ({ avatar, onBack }) => {
  // Server browser state
  const [servers, setServers] = useState<SurvivalServerRecord[]>([]);
  const [loadingServers, setLoadingServers] = useState(true);
  const [activeServer, setActiveServer] = useState<SurvivalServerRecord | null>(null);
  const [newServerName, setNewServerName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [creatingServer, setCreatingServer] = useState(false);
  const [joiningCode, setJoiningCode] = useState(false);
  const [hubNotice, setHubNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Gameplay HUD & Station UI State
  const [storage, setStorage] = useState<SurvivalStorage>(() =>
    createDefaultSurvivalStorage()
  );
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [dragSource, setDragSource] = useState<SurvivalSlotRef | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<SurvivalSlotRef | null>(null);
  const [tapMoveSource, setTapMoveSource] = useState<SurvivalSlotRef | null>(null);
  const [playerHp, setPlayerHp] = useState(100);
  const [playerFood, setPlayerFood] = useState(100);
  const [currentBiome, setCurrentBiome] = useState<SurvivalBiomeId>('grassland');
  const [isNightHud, setIsNightHud] = useState(false);
  const [rules, setRules] = useState<SurvivalRules>(DEFAULT_SURVIVAL_RULES);

  // Modals: 'none' | 'crafter' (E) | 'cooker' (click Cooker) | 'bag' (Q) | 'pause' (Esc) | 'rules' (from Esc)
  const [activeStation, setActiveStation] = useState<
    'none' | 'crafter' | 'cooker' | 'bag' | 'pause' | 'rules'
  >('none');
  const [showModsModal, setShowModsModal] = useState(false);
  const [modsVersion, setModsVersion] = useState(0);
  const [nearPlacedCrafter, setNearPlacedCrafter] = useState(false);
  const [cooker, setCooker] = useState<CookerState>(INITIAL_COOKER);

  useEffect(() => {
    return subscribeSurvivalMods(() => setModsVersion((v) => v + 1));
  }, []);

  // Chat (opened via Esc -> Open Chat, or shortcut T)
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<SurvivalChatMessage[]>([]);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  // Refs for 60fps canvas simulation
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chunksRef = useRef<Map<number, SurvivalChunk>>(new Map());
  const editsRef = useRef<Record<string, SurvivalBlockId>>({});
  const rulesRef = useRef<SurvivalRules>(DEFAULT_SURVIVAL_RULES);
  const storageRef = useRef<SurvivalStorage>(storage);
  const selectedSlotRef = useRef(0);
  const chatOpenRef = useRef(false);
  const stationOpenRef = useRef<string>('none');
  const worldTimeRef = useRef(120); // morning daylight inside 1200s cycle
  const peersRef = useRef<Map<string, SurvivalPeerState>>(new Map());
  const mobsRef = useRef<SurvivalMob[]>([]);
  const animalsRef = useRef<SurvivalAnimal[]>([]);
  const foodRef = useRef(100);
  const wsRef = useRef<SurvivalWsClient | null>(null);
  const respawnPointRef = useRef<{ x: number; y: number } | null>(null);
  const chatRateLimitRef = useRef<{
    lastAt: number;
    recentTs: number[];
    lastText: string;
    lastTextAt: number;
  }>({ lastAt: 0, recentTs: [], lastText: '', lastTextAt: 0 });

  const playerStateRef = useRef({
    x: 8 * BLOCK_SIZE,
    y: 28 * BLOCK_SIZE,
    vx: 0,
    vy: 0,
    w: 28,
    h: 28,
    onGround: false,
    faceRight: true,
    hp: 100,
    invulnUntil: 0,
    attackCooldownUntil: 0,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const miningRef = useRef<{
    bx: number;
    by: number;
    progress: number;
    active: boolean;
  }>({ bx: 0, by: 0, progress: 0, active: false });

  // Touchscreen virtual joystick + Mine/Place block controls
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      Boolean(window.matchMedia?.('(pointer: coarse)')?.matches)
    );
  });
  const [touchActionMode, setTouchActionMode] = useState<'mine' | 'place'>('mine');
  const touchActionModeRef = useRef<'mine' | 'place'>('mine');
  const touchControlsEnabledRef = useRef<boolean>(touchControlsEnabled);
  const joystickZoneRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchMoveRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const touchJumpBtnRef = useRef(false);
  const touchMineHoldRef = useRef(false);

  useEffect(() => {
    touchActionModeRef.current = touchActionMode;
  }, [touchActionMode]);

  useEffect(() => {
    touchControlsEnabledRef.current = touchControlsEnabled;
  }, [touchControlsEnabled]);

  useEffect(() => {
    const onFirstTouch = () => {
      setTouchControlsEnabled(true);
    };
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  const resetTouchJoystick = useCallback(() => {
    joystickPointerIdRef.current = null;
    touchMoveRef.current.dx = 0;
    touchMoveRef.current.dy = 0;
    setJoystickKnob({ x: 0, y: 0 });
  }, []);

  const updateTouchJoystickFromPoint = useCallback((clientX: number, clientY: number) => {
    const el = joystickZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.34);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setJoystickKnob({ x: dx, y: dy });
    touchMoveRef.current.dx = dx / maxRadius;
    touchMoveRef.current.dy = dy / maxRadius;
  }, []);

  useEffect(() => {
    rulesRef.current = rules;
  }, [rules]);

  useEffect(() => {
    storageRef.current = storage;
  }, [storage]);

  useEffect(() => {
    selectedSlotRef.current = selectedSlot;
  }, [selectedSlot]);

  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  useEffect(() => {
    stationOpenRef.current = activeStation;
    if (activeStation !== 'bag') {
      setTapMoveSource(null);
    }
  }, [activeStation]);

  const itemCounts = useMemo(() => getStorageItemCounts(storage), [storage]);
  const selectedSlotObj: SurvivalSlot | null = storage.hotbar[selectedSlot] || null;
  const selectedItemId: SurvivalItemId | null = selectedSlotObj?.item || null;

  const refreshServers = useCallback(async () => {
    setLoadingServers(true);
    try {
      const list = await listSurvivalServers();
      setServers(list);
    } finally {
      setLoadingServers(false);
    }
  }, []);

  const lastSurvivalTrackIdRef = useRef<string | null>(null);
  const isInSurvivalWorld = Boolean(activeServer);

  useEffect(() => {
    if (!isInSurvivalWorld) {
      musicPlayer.stop();
      return;
    }

    let cancelled = false;
    let rotationTimer: number | null = null;

    const startNextTrack = () => {
      if (cancelled) return;
      const pool = isNightHud ? getSurvivalNightBuiltinTracks() : getSurvivalDayBuiltinTracks();
      if (pool.length === 0) return;
      const candidates =
        pool.length > 1
          ? pool.filter((t) => t.id !== lastSurvivalTrackIdRef.current)
          : pool;
      const picked = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
      lastSurvivalTrackIdRef.current = picked.id;

      musicPlayer.playTrack(picked.track, {
        loop: true,
        tempoScale: isNightHud ? 0.86 : 0.78,
        gentle: true,
        volume: isNightHud ? 0.52 : 0.46,
      });

      const repeatDurationMs = 60_000 + Math.floor(Math.random() * 60_001);
      rotationTimer = window.setTimeout(startNextTrack, repeatDurationMs);
    };

    startNextTrack();

    return () => {
      cancelled = true;
      if (rotationTimer !== null) {
        window.clearTimeout(rotationTimer);
      }
      musicPlayer.stop();
    };
  }, [isInSurvivalWorld, isNightHud]);

  useEffect(() => {
    if (!activeServer) {
      refreshServers();
    }
  }, [activeServer, refreshServers]);

  const enterServer = useCallback(
    (srv: SurvivalServerRecord) => {
      chunksRef.current.clear();
      editsRef.current = { ...(srv.edits || {}) };
      rulesRef.current = { ...DEFAULT_SURVIVAL_RULES, ...(srv.rules || {}) };
      setRules(rulesRef.current);
      worldTimeRef.current = srv.worldTimeSec ?? 120;

      let loadedStorage = loadSurvivalInventory(srv.id, avatar.name || 'Survivor');
      try {
        const modMods = getActiveSurvivalModModifiers();
        if (modMods.starterItems.length > 0) {
          const starterFlag = `cag_survival_mod_starter_${srv.id}`;
          if (!localStorage.getItem(starterFlag)) {
            for (const st of modMods.starterItems) {
              loadedStorage = addItemToStorage(
                loadedStorage,
                st.item as SurvivalItemId,
                Math.max(1, st.count || 1)
              );
            }
            localStorage.setItem(starterFlag, '1');
            saveSurvivalInventory(srv.id, avatar.name || 'Survivor', loadedStorage);
          }
        }
      } catch {}
      storageRef.current = loadedStorage;
      setStorage(loadedStorage);

      const savedSpot = resolveJoinedPlayerState(srv);
      const spawnTileX = 8;
      const spawnBiome = getBiomeForWorldX(srv.seed, spawnTileX);
      const surfY = getSurfaceHeight(srv.seed, spawnTileX, spawnBiome);
      let startX = savedSpot ? savedSpot.x : spawnTileX * BLOCK_SIZE;
      let startY = savedSpot ? savedSpot.y : (surfY - 2) * BLOCK_SIZE;

      const isInitialSolid = (wx: number, wy: number) => {
        if (wy < 0 || wy >= WORLD_HEIGHT) return wy >= WORLD_HEIGHT;
        const chunkX = Math.floor(wx / CHUNK_WIDTH);
        const lx = ((wx % CHUNK_WIDTH) + CHUNK_WIDTH) % CHUNK_WIDTH;
        let chunk = chunksRef.current.get(chunkX);
        if (!chunk) {
          chunk = generateSurvivalChunk(srv.seed, chunkX, editsRef.current);
          chunksRef.current.set(chunkX, chunk);
        }
        const b = chunk.blocks[lx]?.[wy] || 'air';
        if (b === 'air' || b === 'door_open' || b === 'water') return false;
        return resolveSurvivalItemDef(b)?.isSolid !== false;
      };

      while (
        startY > BLOCK_SIZE &&
        (isInitialSolid(
          Math.floor((startX + 4) / BLOCK_SIZE),
          Math.floor((startY + 22) / BLOCK_SIZE)
        ) ||
          isInitialSolid(
            Math.floor((startX + 24) / BLOCK_SIZE),
            Math.floor((startY + 22) / BLOCK_SIZE)
          ))
      ) {
        startY -= BLOCK_SIZE;
      }

      respawnPointRef.current = savedSpot?.respawnPoint || null;
      const startHp = savedSpot ? Math.max(1, Math.min(100, savedSpot.hp)) : 100;
      const startFood = savedSpot ? Math.max(0, Math.min(100, savedSpot.food)) : 100;

      playerStateRef.current = {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        w: 28,
        h: 28,
        onGround: false,
        faceRight: savedSpot ? savedSpot.faceRight : true,
        hp: startHp,
        invulnUntil: 0,
        attackCooldownUntil: 0,
      };
      setPlayerHp(Math.ceil(startHp));
      foodRef.current = startFood;
      setPlayerFood(Math.ceil(startFood));
      mobsRef.current = [];
      animalsRef.current = [];
      peersRef.current.clear();
      setChatMessages([
        {
          id: 'welcome',
          playerId: 'system',
          name: 'Server',
          text: `Joined "${srv.name}" (${srv.code}). Press Esc for Menu & Chat.`,
          system: true,
          ts: Date.now(),
        },
      ]);
      const initialTimeSec = srv.worldTimeSec ?? 120;
      setIsNightHud((initialTimeSec % DAY_CYCLE_SECONDS) / DAY_CYCLE_SECONDS >= 0.5);
      setActiveStation('none');
      setChatOpen(false);
      setActiveServer(srv);
    },
    [avatar.name]
  );

  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingServer) return;
    setCreatingServer(true);
    setHubNotice(null);
    try {
      const srv = await createSurvivalServer({
        name: newServerName.trim() || `${avatar.name || 'Cubio'}'s Survival`,
        ownerName: avatar.name || 'Survivor',
      });
      setNewServerName('');
      sounds.playVictory();
      enterServer(srv);
    } catch {
      setHubNotice('Could not create survival server right now.');
    } finally {
      setCreatingServer(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim() || joiningCode) return;
    setJoiningCode(true);
    setHubNotice(null);
    try {
      const srv = await joinSurvivalServerByCode(joinCodeInput.trim());
      if (!srv) {
        setHubNotice(`No server found for code "${joinCodeInput.trim().toUpperCase()}".`);
        return;
      }
      setJoinCodeInput('');
      sounds.playCoin();
      enterServer(srv);
    } finally {
      setJoiningCode(false);
    }
  };

  const updateStorage = useCallback(
    (updater: (prev: SurvivalStorage) => SurvivalStorage) => {
      const next = updater(storageRef.current);
      storageRef.current = next;
      setStorage(next);
      if (activeServer) {
        saveSurvivalInventory(activeServer.id, avatar.name || 'Survivor', next);
      }
    },
    [activeServer, avatar.name]
  );

  const addItem = useCallback(
    (item: SurvivalItemId, qty = 1) => {
      if (qty <= 0) return;
      updateStorage((prev) => addItemToStorage(prev, item, qty));
    },
    [updateStorage]
  );

  const consumeItem = useCallback(
    (item: SurvivalItemId, qty = 1): boolean => {
      const res = consumeItemFromStorage(
        storageRef.current,
        item,
        qty,
        selectedSlotRef.current
      );
      if (!res.ok) return false;
      storageRef.current = res.storage;
      setStorage(res.storage);
      if (activeServer) {
        saveSurvivalInventory(activeServer.id, avatar.name || 'Survivor', res.storage);
      }
      return true;
    },
    [activeServer, avatar.name]
  );

  const handleSlotDragStart = useCallback(
    (ref: SurvivalSlotRef, e: React.DragEvent) => {
      const arr =
        ref.zone === 'hotbar' ? storageRef.current.hotbar : storageRef.current.bag;
      if (!arr[ref.index]) {
        e.preventDefault();
        return;
      }
      setDragSource(ref);
      setTapMoveSource(null);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', `${ref.zone}:${ref.index}`);
    },
    []
  );

  const handleSlotDragOver = useCallback(
    (ref: SurvivalSlotRef, e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (
        !dragOverTarget ||
        dragOverTarget.zone !== ref.zone ||
        dragOverTarget.index !== ref.index
      ) {
        setDragOverTarget(ref);
      }
    },
    [dragOverTarget]
  );

  const handleSlotDrop = useCallback(
    (target: SurvivalSlotRef, e: React.DragEvent) => {
      e.preventDefault();
      let source = dragSource;
      if (!source) {
        const raw = e.dataTransfer.getData('text/plain');
        const [zone, idxStr] = raw.split(':');
        const index = Number(idxStr);
        if ((zone === 'hotbar' || zone === 'bag') && Number.isInteger(index)) {
          source = { zone, index };
        }
      }
      if (source) {
        updateStorage((prev) => moveStorageSlot(prev, source!, target));
        sounds.playClick();
      }
      setDragSource(null);
      setDragOverTarget(null);
    },
    [dragSource, updateStorage]
  );

  const handleSlotDragEnd = useCallback(() => {
    setDragSource(null);
    setDragOverTarget(null);
  }, []);

  const handleBagSlotClick = useCallback(
    (ref: SurvivalSlotRef) => {
      const arr =
        ref.zone === 'hotbar' ? storageRef.current.hotbar : storageRef.current.bag;
      const slot = arr[ref.index];
      if (!tapMoveSource) {
        if (!slot) return;
        setTapMoveSource(ref);
        return;
      }
      if (tapMoveSource.zone === ref.zone && tapMoveSource.index === ref.index) {
        setTapMoveSource(null);
        return;
      }
      updateStorage((prev) => moveStorageSlot(prev, tapMoveSource, ref));
      sounds.playClick();
      setTapMoveSource(null);
    },
    [tapMoveSource, updateStorage]
  );

  const getBlockAt = useCallback(
    (wx: number, wy: number): SurvivalBlockId => {
      if (!activeServer) return 'air';
      if (wy < 0 || wy >= WORLD_HEIGHT) return wy >= WORLD_HEIGHT ? 'stone' : 'air';
      const chunkX = Math.floor(wx / CHUNK_WIDTH);
      const lx = ((wx % CHUNK_WIDTH) + CHUNK_WIDTH) % CHUNK_WIDTH;
      let chunk = chunksRef.current.get(chunkX);
      if (!chunk) {
        chunk = generateSurvivalChunk(activeServer.seed, chunkX, editsRef.current);
        chunksRef.current.set(chunkX, chunk);
      }
      return chunk.blocks[lx]?.[wy] || 'air';
    },
    [activeServer]
  );

  const findTouchTargetBlock = useCallback(
    (mode: 'mine' | 'place'): { bx: number; by: number } | null => {
      const p = playerStateRef.current;
      const pcx = Math.floor((p.x + p.w / 2) / BLOCK_SIZE);
      const pcy = Math.floor((p.y + p.h / 2) / BLOCK_SIZE);
      const dir = p.faceRight ? 1 : -1;
      const aimDy = touchMoveRef.current.dy;

      const candidates: Array<{ bx: number; by: number }> =
        aimDy > 0.55
          ? [
              { bx: pcx, by: pcy + 1 },
              { bx: pcx + dir, by: pcy + 1 },
              { bx: pcx, by: pcy + 2 },
            ]
          : aimDy < -0.55
          ? [
              { bx: pcx, by: pcy - 1 },
              { bx: pcx + dir, by: pcy - 1 },
              { bx: pcx, by: pcy - 2 },
            ]
          : [
              { bx: pcx + dir, by: pcy },
              { bx: pcx + dir, by: pcy + 1 },
              { bx: pcx + dir, by: pcy - 1 },
              { bx: pcx + dir * 2, by: pcy },
              { bx: pcx, by: pcy + 1 },
            ];

      for (const c of candidates) {
        if (c.by < 0 || c.by >= WORLD_HEIGHT) continue;
        const blk = getBlockAt(c.bx, c.by);
        if (mode === 'mine') {
          if (blk !== 'air' && blk !== 'water') {
            return c;
          }
        } else {
          if (blk === 'air' || blk === 'water') {
            return c;
          }
        }
      }
      return null;
    },
    [getBlockAt]
  );

  const setBlockAt = useCallback(
    (wx: number, wy: number, blockId: SurvivalBlockId, fromRemote = false) => {
      if (!activeServer) return;
      if (wy < 1 || wy >= WORLD_HEIGHT - 1) return;
      const chunkX = Math.floor(wx / CHUNK_WIDTH);
      const lx = ((wx % CHUNK_WIDTH) + CHUNK_WIDTH) % CHUNK_WIDTH;
      let chunk = chunksRef.current.get(chunkX);
      if (!chunk) {
        chunk = generateSurvivalChunk(activeServer.seed, chunkX, editsRef.current);
        chunksRef.current.set(chunkX, chunk);
      }
      if (chunk.blocks[lx]) {
        chunk.blocks[lx][wy] = blockId;
      }
      editsRef.current[`${wx},${wy}`] = blockId;

      if (!fromRemote) {
        wsRef.current?.sendBlockEdit(wx, wy, blockId);
      }
    },
    [activeServer]
  );

  const persistPlayerSpot = useCallback(
    (syncCloud = false) => {
      if (!activeServer) return;
      const p = playerStateRef.current;
      saveSurvivalPlayerState(
        activeServer.id,
        {
          x: p.x,
          y: p.y,
          faceRight: p.faceRight,
          hp: Math.max(1, Math.min(100, Math.round(p.hp))),
          food: Math.max(0, Math.min(100, Math.round(foodRef.current))),
          respawnPoint: respawnPointRef.current,
          updatedAt: Date.now(),
        },
        syncCloud
      ).catch(() => {});
    },
    [activeServer]
  );

  const persistCurrentServer = useCallback(() => {
    if (!activeServer) return;
    const updated: SurvivalServerRecord = {
      ...activeServer,
      worldTimeSec: worldTimeRef.current,
      rules: { ...rulesRef.current },
      edits: { ...editsRef.current },
      playerCount: 1 + peersRef.current.size,
      updatedAt: new Date().toISOString(),
    };
    saveSurvivalServerState(updated).catch(() => {});
  }, [activeServer]);

  useEffect(() => {
    if (!activeServer) return;
    const playerId = getSurvivalPlayerId();
    const client = new SurvivalWsClient(
      activeServer.id,
      playerId,
      avatar.name || 'Survivor',
      avatar,
      activeServer.seed,
      worldTimeRef.current,
      playerStateRef.current.x,
      playerStateRef.current.y,
      playerStateRef.current.hp,
      activeServer.rules,
      activeServer.edits,
      {
        onState: (payload) => {
          setRules(payload.rules);
          rulesRef.current = payload.rules;
          for (const [key, bid] of Object.entries(payload.blockEdits)) {
            const [xStr, yStr] = key.split(',');
            const bx = Number(xStr);
            const by = Number(yStr);
            if (Number.isFinite(bx) && Number.isFinite(by)) {
              setBlockAt(bx, by, bid, true);
            }
          }
          peersRef.current.clear();
          for (const p of payload.players) {
            if (p.playerId !== playerId) {
              peersRef.current.set(p.playerId, p);
            }
          }
          mobsRef.current = payload.mobs;
          animalsRef.current = payload.animals;
          worldTimeRef.current = payload.worldTime;
          if (payload.chat.length > 0) {
            setChatMessages(payload.chat);
          }
        },
        onPeerJoin: (p) => {
          if (p.playerId !== playerId) {
            peersRef.current.set(p.playerId, p);
          }
        },
        onPeerLeave: (pid) => {
          peersRef.current.delete(pid);
        },
        onPeerPos: (p) => {
          if (p.playerId !== playerId) {
            peersRef.current.set(p.playerId, p);
          }
        },
        onBlockEdit: (bx, by, bid) => {
          setBlockAt(bx, by, bid, true);
        },
        onMobSync: (remoteMobs, remoteAnimals, remoteTime) => {
          mobsRef.current = remoteMobs;
          animalsRef.current = remoteAnimals;
          if (Math.abs(worldTimeRef.current - remoteTime) > 0.35) {
            worldTimeRef.current = remoteTime;
          }
        },
        onReward: ({ coins, items }) => {
          if (coins > 0) addCoinsToWallet(coins);
          for (const it of items) {
            addItem(it.item, it.count);
          }
          sounds.playCoin();
        },
        onChat: (entry) => {
          setChatMessages((prev) => [...prev.slice(-59), entry]);
        },
        onRule: (_rule, _enabled, nextRules, entry) => {
          setRules(nextRules);
          rulesRef.current = nextRules;
          if (entry) {
            setChatMessages((prev) => [...prev.slice(-59), entry]);
          }
        },
      }
    );
    wsRef.current = client;

    const handleUnload = () => {
      persistPlayerSpot(true);
      persistCurrentServer();
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    const localSpotTimer = window.setInterval(() => {
      persistPlayerSpot(false);
    }, 1500);

    const autoSaveTimer = window.setInterval(() => {
      persistPlayerSpot(true);
      persistCurrentServer();
    }, 10_000);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      window.clearInterval(localSpotTimer);
      window.clearInterval(autoSaveTimer);
      persistPlayerSpot(true);
      persistCurrentServer();
      client.disconnect();
      wsRef.current = null;
    };
  }, [activeServer?.id]);

  // Cooker smelting tick timer
  useEffect(() => {
    if (!activeServer) return;
    const timer = window.setInterval(() => {
      setCooker((prev) => {
        const recipe = findSurvivalCookerRecipe(prev.inputItem);
        const canOutput =
          recipe && (!prev.outputItem || prev.outputItem === recipe.output);

        if (!recipe || prev.inputCount <= 0 || !canOutput) {
          if (prev.cookProgressSec !== 0) {
            return { ...prev, cookProgressSec: 0 };
          }
          return prev;
        }

        const next = { ...prev };
        if (next.fuelRemainingSec <= 0 && next.fuelItem && next.fuelCount > 0) {
          const fuelVal = resolveSurvivalItemDef(next.fuelItem)?.fuelSeconds || 0;
          if (fuelVal > 0) {
            next.fuelRemainingSec = fuelVal;
            next.fuelTotalSec = fuelVal;
            next.fuelCount -= 1;
            if (next.fuelCount <= 0) {
              next.fuelItem = null;
              next.fuelCount = 0;
            }
          }
        }

        if (next.fuelRemainingSec <= 0) {
          return next;
        }

        const dt = 0.2;
        next.fuelRemainingSec = Math.max(0, next.fuelRemainingSec - dt);
        next.cookProgressSec += dt;

        if (next.cookProgressSec >= recipe.cookSeconds) {
          next.cookProgressSec = 0;
          next.inputCount -= 1;
          if (next.inputCount <= 0) {
            next.inputItem = null;
            next.inputCount = 0;
          }
          next.outputItem = recipe.output;
          next.outputCount += recipe.outputCount;
          sounds.playCoin();
        }
        return next;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [activeServer]);

  const eatFoodItem = useCallback(
    (itemId: SurvivalItemId): boolean => {
      const def = resolveSurvivalItemDef(itemId);
      if (!def || (!def.healAmount && !def.foodAmount)) return false;
      if (playerStateRef.current.hp >= 100 && foodRef.current >= 100) return false;
      if (!consumeItem(itemId, 1)) return false;
      const heal = def.healAmount || 10;
      const feed = def.foodAmount || 20;
      playerStateRef.current.hp = Math.min(100, playerStateRef.current.hp + heal);
      foodRef.current = Math.min(100, foodRef.current + feed);
      setPlayerHp(playerStateRef.current.hp);
      setPlayerFood(Math.ceil(foodRef.current));
      sounds.playCoin();
      return true;
    },
    [consumeItem]
  );

  const triggerAttack = useCallback(() => {
    const p = playerStateRef.current;
    const now = Date.now();
    if (now < p.attackCooldownUntil) return;
    p.attackCooldownUntil = now + 260;

    const held = storageRef.current.hotbar[selectedSlotRef.current]?.item;
    const modMods = getActiveSurvivalModModifiers();
    const dmg = Math.max(
      1,
      Math.round(((held && resolveSurvivalItemDef(held)?.attackDamage) || 8) * modMods.damageMult)
    );
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    if (wsRef.current?.isConnected()) {
      let hitAny = false;
      for (const mob of mobsRef.current) {
        if (Math.hypot(mob.x + 14 - px, mob.y + 14 - py) <= 88) {
          mob.hitFlashUntil = now + 150;
          hitAny = true;
        }
      }
      for (const animal of animalsRef.current) {
        if (Math.hypot(animal.x + 12 - px, animal.y + 10 - py) <= 92) {
          animal.hitFlashUntil = now + 150;
          hitAny = true;
        }
      }
      wsRef.current.sendAttack({ x: px, y: py, damage: dmg });
      if (hitAny) {
        sounds.playLand();
      }
      return;
    }

    let hitAny = false;
    const remaining: SurvivalMob[] = [];
    for (const mob of mobsRef.current) {
      const mx = mob.x + 14;
      const my = mob.y + 14;
      const dist = Math.hypot(mx - px, my - py);
      if (dist <= 78) {
        hitAny = true;
        const nextHp = mob.hp - dmg;
        mob.hitFlashUntil = now + 150;
        mob.vx = mx >= px ? 4.8 : -4.8;
        mob.vy = -4.5;
        if (nextHp <= 0) {
          const customMob = getCustomSurvivalMobById(mob.kind as string);
          const reward = customMob
            ? {
                coins: 8,
                items: customMob.dropItem
                  ? [{ item: customMob.dropItem, count: Math.max(1, customMob.dropCount || 1) }]
                  : [],
              }
            : getMobDefeatReward(mob.kind);
          if (reward.coins > 0) addCoinsToWallet(reward.coins);
          for (const drop of reward.items) {
            addItem(drop.item as SurvivalItemId, drop.count);
          }
          sounds.playCoin();
          continue;
        }
        mob.hp = nextHp;
      }
      remaining.push(mob);
    }
    mobsRef.current = remaining;

    // Also catch nearby fish or hunt nearby passive surface animals (offline fallback)
    const remainingAnimals: SurvivalAnimal[] = [];
    for (const animal of animalsRef.current) {
      const ax = animal.x + 12;
      const ay = animal.y + 10;
      if (Math.hypot(ax - px, ay - py) <= 84) {
        hitAny = true;
        if (animal.kind === 'fish') {
          addItem('raw_fish', 1);
          if (Math.random() < 0.2) addItem('coral', 1);
          sounds.playCoin();
          continue;
        }
        const nextHp = animal.hp - dmg;
        if (nextHp <= 0) {
          addItem('raw_meat', 1);
          sounds.playCoin();
          continue;
        }
        animal.hp = nextHp;
        animal.vx = ax >= px ? 110 : -110;
      }
      remainingAnimals.push(animal);
    }
    animalsRef.current = remainingAnimals;

    if (hitAny) {
      sounds.playLand();
    }
  }, [addItem]);

  // Keyboard Controls: E = Crafter, Q = Bag, Esc = Pause/Menu (which opens Chat/Rules/Settings/Quit), 1-9 = Hotbar
  useEffect(() => {
    if (!activeServer) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.key === 'Escape') {
        e.preventDefault();
        if (chatOpenRef.current) {
          setChatOpen(false);
          return;
        }
        if (stationOpenRef.current !== 'none') {
          setActiveStation('none');
          return;
        }
        setActiveStation('pause');
        return;
      }

      if (isInput) return;

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        setActiveStation((curr) => (curr === 'crafter' ? 'none' : 'crafter'));
        return;
      }

      if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        setActiveStation((curr) => (curr === 'bag' ? 'none' : 'bag'));
        return;
      }

      if (e.key === 't' || e.key === 'T' || e.key === '/') {
        e.preventDefault();
        setActiveStation('none');
        setChatOpen(true);
        if (e.key === '/') setChatInput('/');
        setTimeout(() => chatInputRef.current?.focus(), 20);
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        triggerAttack();
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        const held = storageRef.current.hotbar[selectedSlotRef.current]?.item;
        const counts = getStorageItemCounts(storageRef.current);
        const heldDef = held ? resolveSurvivalItemDef(held) : null;
        const healId: SurvivalItemId | null =
          held && (heldDef?.healAmount || heldDef?.foodAmount)
            ? held
            : (counts.cooked_roast || 0) > 0
            ? 'cooked_roast'
            : (counts.cooked_fish || 0) > 0
            ? 'cooked_fish'
            : (counts.raw_fish || 0) > 0
            ? 'raw_fish'
            : (counts.raw_meat || 0) > 0
            ? 'raw_meat'
            : null;
        if (healId) {
          eatFoodItem(healId);
        }
        return;
      }

      const numKey = Number(e.key);
      if (numKey >= 1 && numKey <= 9) {
        setSelectedSlot(numKey - 1);
      }

      keysRef.current[e.key.toLowerCase()] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeServer, eatFoodItem, triggerAttack]);

  // Main 60fps Survival Simulation + Dynamic Viewport Chunk Renderer
  useEffect(() => {
    if (!activeServer) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let waterCrouchScale = 1;
    let lastWsSync = 0;
    let lastMobSpawnCheck = 0;
    let lastAnimalSpawnCheck = 0;
    let lastHudSync = 0;
    const darkCanvas = document.createElement('canvas');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      darkCanvas.width = canvas.width;
      darkCanvas.height = canvas.height;
    };
    resize();
    window.addEventListener('resize', resize);

    const isSolidTile = (wx: number, wy: number) => {
      const b = getBlockAt(wx, wy);
      if (b === 'air' || b === 'door_open' || b === 'water') return false;
      return resolveSurvivalItemDef(b)?.isSolid !== false;
    };

    const isBoxBlockedBySolids = (bx: number, by: number, bw: number, bh: number) => {
      const tx0 = Math.floor((bx + 2) / BLOCK_SIZE);
      const tx1 = Math.floor((bx + bw - 2) / BLOCK_SIZE);
      const ty0 = Math.floor((by + 2) / BLOCK_SIZE);
      const ty1 = Math.floor((by + bh - 2) / BLOCK_SIZE);
      for (let tx = tx0; tx <= tx1; tx++) {
        for (let ty = ty0; ty <= ty1; ty++) {
          if (isSolidTile(tx, ty)) return true;
        }
      }
      return false;
    };

    const isTouchingBlock = (
      px: number,
      py: number,
      pw: number,
      ph: number,
      target: SurvivalBlockId
    ) => {
      const lx0 = Math.floor((px + 4) / BLOCK_SIZE);
      const lx1 = Math.floor((px + pw - 4) / BLOCK_SIZE);
      const ly0 = Math.floor((py + 4) / BLOCK_SIZE);
      const ly1 = Math.floor((py + ph - 4) / BLOCK_SIZE);
      for (let tx = lx0; tx <= lx1; tx++) {
        for (let ty = ly0; ty <= ly1; ty++) {
          if (getBlockAt(tx, ty) === target) return true;
        }
      }
      return false;
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const W = canvas.width;
      const H = canvas.height;
      const p = playerStateRef.current;

      // 10 minutes day (0..0.5) + 10 minutes night (0.5..1.0) = 1200s total
      if (rulesRef.current.daylightcycle) {
        worldTimeRef.current = (worldTimeRef.current + dt) % DAY_CYCLE_SECONDS;
      }
      const cyclePos = worldTimeRef.current / DAY_CYCLE_SECONDS;
      const isNight = cyclePos >= 0.5;
      const nightStrength =
        cyclePos < 0.44
          ? 0
          : cyclePos < 0.54
          ? (cyclePos - 0.44) / 0.1
          : cyclePos < 0.94
          ? 1
          : 1 - (cyclePos - 0.94) / 0.06;

      const controlsLocked =
        chatOpenRef.current || stationOpenRef.current !== 'none';
      const joyDx = touchMoveRef.current.dx;
      const joyDy = touchMoveRef.current.dy;
      const moveLeft =
        !controlsLocked &&
        (keysRef.current['a'] || keysRef.current['arrowleft'] || joyDx < -0.22);
      const moveRight =
        !controlsLocked &&
        (keysRef.current['d'] || keysRef.current['arrowright'] || joyDx > 0.22);
      const climbDown =
        !controlsLocked &&
        (keysRef.current['s'] || keysRef.current['arrowdown'] || joyDy > 0.45);
      const jump =
        !controlsLocked &&
        (keysRef.current['w'] ||
          keysRef.current['arrowup'] ||
          keysRef.current[' '] ||
          touchJumpBtnRef.current ||
          joyDy < -0.58);

      const onLadder = isTouchingBlock(p.x, p.y, p.w, p.h, 'ladder');
      const inWater = isTouchingBlock(p.x, p.y, p.w, p.h, 'water');

      // Crouch in water to dive down and smoothly shrink cube size
      const targetWaterScale = inWater && climbDown ? 0.6 : 1;
      if (targetWaterScale !== waterCrouchScale) {
        const nextScale =
          targetWaterScale < waterCrouchScale
            ? Math.max(targetWaterScale, waterCrouchScale - dt * 3.8)
            : Math.min(targetWaterScale, waterCrouchScale + dt * 3.2);
        const nextSize = Math.max(16, Math.round(28 * nextScale));
        if (nextSize !== p.w || nextSize !== p.h) {
          const candX = p.x - (nextSize - p.w) / 2;
          const candY = p.onGround
            ? p.y - (nextSize - p.h)
            : p.y - (nextSize - p.h) / 2;
          if (nextSize <= p.w || !isBoxBlockedBySolids(candX, candY, nextSize, nextSize)) {
            p.x = candX;
            p.y = candY;
            p.w = nextSize;
            p.h = nextSize;
            waterCrouchScale = nextScale;
          }
        } else {
          waterCrouchScale = nextScale;
        }
      }
      const isSprinting =
        !controlsLocked &&
        (Boolean(keysRef.current['shift']) || Math.abs(joyDx) > 0.85) &&
        moveLeft !== moveRight &&
        !onLadder &&
        foodRef.current > 0;

      // Food counter drops by 1 every 60s passively, and drains fast while sprinting
      if (!controlsLocked) {
        const passiveDrain = dt / 60;
        const sprintDrain = isSprinting ? dt * 0.45 : 0;
        foodRef.current = Math.max(0, foodRef.current - passiveDrain - sprintDrain);
        if (foodRef.current >= 80 && p.hp < 100) {
          p.hp = Math.min(100, p.hp + dt * 0.4);
        } else if (foodRef.current <= 0 && p.hp > 1) {
          p.hp = Math.max(1, p.hp - dt * 0.6);
        }
      }

      const moveSpeed = onLadder
        ? 195
        : inWater
        ? isSprinting
          ? 230
          : 175
        : isSprinting
        ? 365
        : 240;

      if (moveLeft && !moveRight) {
        p.vx = -moveSpeed;
        p.faceRight = false;
      } else if (moveRight && !moveLeft) {
        p.vx = moveSpeed;
        p.faceRight = true;
      } else {
        p.vx *= inWater ? 0.8 : 0.72;
      }

      const activeMods = getActiveSurvivalModModifiers();
      if (onLadder) {
        if (jump) {
          p.vy = -210;
        } else if (climbDown) {
          p.vy = 210;
        } else {
          p.vy = 0;
        }
      } else if (inWater) {
        if (jump) {
          p.vy = -225;
        } else if (climbDown) {
          p.vy = 215;
        } else {
          p.vy = Math.min(130, p.vy + 340 * dt);
        }
      } else {
        if (jump && p.onGround) {
          p.vy = -490;
          p.onGround = false;
          sounds.playJump();
        }
        p.vy = Math.min(720, p.vy + 1350 * activeMods.gravityMult * dt);
      }

      // Horizontal collision
      let nextX = p.x + p.vx * dt;
      const topTile = Math.floor((p.y + 3) / BLOCK_SIZE);
      const botTile = Math.floor((p.y + p.h - 3) / BLOCK_SIZE);
      if (p.vx > 0) {
        const rightTile = Math.floor((nextX + p.w) / BLOCK_SIZE);
        for (let ty = topTile; ty <= botTile; ty++) {
          if (isSolidTile(rightTile, ty)) {
            nextX = rightTile * BLOCK_SIZE - p.w - 0.01;
            p.vx = 0;
            break;
          }
        }
      } else if (p.vx < 0) {
        const leftTile = Math.floor(nextX / BLOCK_SIZE);
        for (let ty = topTile; ty <= botTile; ty++) {
          if (isSolidTile(leftTile, ty)) {
            nextX = (leftTile + 1) * BLOCK_SIZE + 0.01;
            p.vx = 0;
            break;
          }
        }
      }
      p.x = nextX;

      // Vertical collision
      let nextY = p.y + p.vy * dt;
      const leftT = Math.floor((p.x + 3) / BLOCK_SIZE);
      const rightT = Math.floor((p.x + p.w - 3) / BLOCK_SIZE);
      p.onGround = false;
      if (p.vy > 0) {
        const bottomTile = Math.floor((nextY + p.h) / BLOCK_SIZE);
        for (let tx = leftT; tx <= rightT; tx++) {
          if (isSolidTile(tx, bottomTile)) {
            nextY = bottomTile * BLOCK_SIZE - p.h - 0.01;
            p.vy = 0;
            p.onGround = true;
            break;
          }
        }
      } else if (p.vy < 0) {
        const headTile = Math.floor(nextY / BLOCK_SIZE);
        for (let tx = leftT; tx <= rightT; tx++) {
          if (isSolidTile(tx, headTile)) {
            nextY = (headTile + 1) * BLOCK_SIZE + 0.01;
            p.vy = 0;
            break;
          }
        }
      }
      p.y = Math.max(0, Math.min((WORLD_HEIGHT - 2) * BLOCK_SIZE, nextY));

      const camX = p.x + p.w / 2 - W / 2;
      const camY = Math.max(
        0,
        Math.min(WORLD_HEIGHT * BLOCK_SIZE - H, p.y + p.h / 2 - H * 0.56)
      );

      // Dynamic Visible-Only Chunk Builder + Pause Off-Screen Chunks
      const viewStartTileX = Math.floor(camX / BLOCK_SIZE);
      const viewEndTileX = Math.ceil((camX + W) / BLOCK_SIZE);
      const viewStartChunk = Math.floor(viewStartTileX / CHUNK_WIDTH) - 1;
      const viewEndChunk = Math.floor(viewEndTileX / CHUNK_WIDTH) + 1;

      for (let cx = viewStartChunk; cx <= viewEndChunk; cx++) {
        let ch = chunksRef.current.get(cx);
        if (!ch) {
          ch = generateSurvivalChunk(activeServer.seed, cx, editsRef.current);
          chunksRef.current.set(cx, ch);
        }
        ch.visible = true;
        ch.paused = false;
        ch.lastVisibleAt = now;
      }

      for (const ch of chunksRef.current.values()) {
        if (ch.chunkX < viewStartChunk || ch.chunkX > viewEndChunk) {
          ch.visible = false;
          ch.paused = true;
        } else {
          ch.visible = true;
          ch.paused = false;
        }
      }

      // Continuous touch Mine button target selection
      if (touchMineHoldRef.current && !controlsLocked) {
        const autoTarget = findTouchTargetBlock('mine');
        if (autoTarget) {
          if (
            !miningRef.current.active ||
            miningRef.current.bx !== autoTarget.bx ||
            miningRef.current.by !== autoTarget.by
          ) {
            miningRef.current = {
              bx: autoTarget.bx,
              by: autoTarget.by,
              progress: 0,
              active: true,
            };
          }
        } else {
          miningRef.current.active = false;
          miningRef.current.progress = 0;
        }
      }

      // Mining progress
      if (miningRef.current.active && !controlsLocked) {
        const { bx, by } = miningRef.current;
        const targetBlock = getBlockAt(bx, by);
        if (targetBlock === 'air' || targetBlock === 'water') {
          miningRef.current.active = false;
          miningRef.current.progress = 0;
        } else {
          const def =
            targetBlock === 'door_open'
              ? resolveSurvivalItemDef('door')
              : resolveSurvivalItemDef(targetBlock);
          const held = storageRef.current.hotbar[selectedSlotRef.current]?.item;
          const pickPower = (held && resolveSurvivalItemDef(held)?.pickaxePower) || 1;
          const fastMult = rulesRef.current.fastmine ? 4 : 1;
          const hardness = def?.hardness || 0.8;
          miningRef.current.progress +=
            (dt * pickPower * fastMult * activeMods.miningSpeedMult) / hardness;

          if (miningRef.current.progress >= 1) {
            setBlockAt(bx, by, 'air');
            const dropId: SurvivalItemId =
              targetBlock === 'door_open'
                ? 'door'
                : def?.dropItem || (targetBlock as SurvivalItemId);
            const dropQty = def?.dropCount || 1;
            addItem(dropId, dropQty);
            sounds.playCrumble();
            miningRef.current.active = false;
            miningRef.current.progress = 0;
          }
        }
      }

      const isWsSynced = Boolean(wsRef.current?.isConnected());

      if (isWsSynced) {
        // Server owns animal & mob spawning and AI; smoothly interpolate velocity between 75ms sync snapshots
        for (const animal of animalsRef.current) {
          const ac = chunksRef.current.get(Math.floor(animal.x / BLOCK_SIZE / CHUNK_WIDTH));
          if (!ac || ac.paused) continue;
          const ax = animal.x + animal.vx * dt;
          if (animal.kind === 'fish') {
            if (getBlockAt(Math.floor((ax + 10) / BLOCK_SIZE), Math.floor((animal.y + 8) / BLOCK_SIZE)) === 'water') {
              animal.x = ax;
            }
          } else {
            const aTileX = Math.floor((ax + (animal.vx > 0 ? 24 : 0)) / BLOCK_SIZE);
            const aTileY = Math.floor((animal.y + 12) / BLOCK_SIZE);
            if (!isSolidTile(aTileX, aTileY)) {
              animal.x = ax;
            }
          }
        }
        for (const mob of mobsRef.current) {
          const mc = chunksRef.current.get(Math.floor(mob.x / BLOCK_SIZE / CHUNK_WIDTH));
          if (!mc || mc.paused) continue;
          const nextMx = mob.x + mob.vx * dt;
          const mobTileX = Math.floor((nextMx + (mob.vx > 0 ? 28 : 0)) / BLOCK_SIZE);
          const mobTileY = Math.floor((mob.y + 18) / BLOCK_SIZE);
          if (!isSolidTile(mobTileX, mobTileY)) {
            mob.x = nextMx;
          }
        }
      } else {
        // Offline singleplayer fallback: local Gentle Surface Animals + Water Fish
        if (now - lastAnimalSpawnCheck > 2600) {
          lastAnimalSpawnCheck = now;
          animalsRef.current = animalsRef.current.filter(
            (a) => Math.abs(a.x - p.x) < 1800
          );
          if (animalsRef.current.length < 9) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const spawnWx =
              Math.round(p.x / BLOCK_SIZE) + side * (8 + Math.floor(Math.random() * 10));
            const spawnChunk = chunksRef.current.get(Math.floor(spawnWx / CHUNK_WIDTH));
            if (spawnChunk && !spawnChunk.paused) {
              const biome = getBiomeForWorldX(activeServer.seed, spawnWx);
              const sy = getSurfaceHeight(activeServer.seed, spawnWx, biome);
              const isUnderwaterColumn = sy > SEA_LEVEL;

              if (isUnderwaterColumn) {
                const fishCount = animalsRef.current.filter((a) => a.kind === 'fish').length;
                if (fishCount < 4) {
                  const fishY =
                    SEA_LEVEL +
                    1 +
                    Math.floor(Math.random() * Math.max(1, sy - SEA_LEVEL - 1));
                  if (getBlockAt(spawnWx, fishY) === 'water') {
                    animalsRef.current.push({
                      id: `fish_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      kind: 'fish',
                      x: spawnWx * BLOCK_SIZE,
                      y: fishY * BLOCK_SIZE,
                      vx: (Math.random() < 0.5 ? -1 : 1) * 55,
                      vy: 0,
                      hp: 10,
                      maxHp: 10,
                      faceRight: Math.random() < 0.5,
                      anchorX: spawnWx * BLOCK_SIZE,
                      aiTimer: 1 + Math.random() * 2,
                    });
                  }
                }
              } else {
                const herdAnimalsCount = animalsRef.current.filter(
                  (a) => a.kind === 'cow' || a.kind === 'sheep'
                ).length;
                const chickenCount = animalsRef.current.filter(
                  (a) => a.kind === 'chicken'
                ).length;

                if (herdAnimalsCount < 4 && Math.random() < 0.55) {
                  const herdKind: 'cow' | 'sheep' =
                    Math.random() < 0.5 ? 'cow' : 'sheep';
                  const herdSize = 2 + (Math.random() < 0.4 ? 1 : 0);
                  const herdId = `herd_${Date.now()}`;
                  const anchorPx = spawnWx * BLOCK_SIZE;
                  for (let h = 0; h < herdSize; h++) {
                    const hx = spawnWx + (h - 1) * 2;
                    const hBiome = getBiomeForWorldX(activeServer.seed, hx);
                    const hSy = getSurfaceHeight(activeServer.seed, hx, hBiome);
                    if (hSy <= SEA_LEVEL && getBlockAt(hx, hSy - 1) === 'air') {
                      animalsRef.current.push({
                        id: `anim_${Date.now()}_${h}_${Math.random().toString(36).slice(2, 5)}`,
                        kind: herdKind,
                        herdId,
                        anchorX: anchorPx,
                        x: hx * BLOCK_SIZE,
                        y: (hSy - 1) * BLOCK_SIZE,
                        vx: 0,
                        vy: 0,
                        hp: herdKind === 'cow' ? 28 : 22,
                        maxHp: herdKind === 'cow' ? 28 : 22,
                        faceRight: Math.random() < 0.5,
                        aiTimer: 0.8 + Math.random() * 2.5,
                      });
                    }
                  }
                } else if (chickenCount < 3 && getBlockAt(spawnWx, sy - 1) === 'air') {
                  animalsRef.current.push({
                    id: `chick_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    kind: 'chicken',
                    anchorX: spawnWx * BLOCK_SIZE,
                    x: spawnWx * BLOCK_SIZE,
                    y: (sy - 1) * BLOCK_SIZE,
                    vx: 0,
                    vy: 0,
                    hp: 14,
                    maxHp: 14,
                    faceRight: Math.random() < 0.5,
                    aiTimer: 0.6 + Math.random() * 2,
                  });
                }
              }
            }
          }
        }

        for (const animal of animalsRef.current) {
          const ac = chunksRef.current.get(Math.floor(animal.x / BLOCK_SIZE / CHUNK_WIDTH));
          if (!ac || ac.paused) continue;

          animal.aiTimer -= dt;
          if (animal.kind === 'fish') {
            if (animal.aiTimer <= 0) {
              animal.aiTimer = 1.4 + Math.random() * 2.4;
              const dir = Math.random() < 0.5 ? -1 : 1;
              animal.vx = dir * (40 + Math.random() * 35);
              animal.vy = (Math.random() - 0.5) * 28;
              animal.faceRight = animal.vx >= 0;
            }
            const nx = animal.x + animal.vx * dt;
            const ny = animal.y + animal.vy * dt;
            const ntx = Math.floor((nx + 10) / BLOCK_SIZE);
            const nty = Math.floor((ny + 8) / BLOCK_SIZE);
            if (getBlockAt(ntx, nty) === 'water') {
              animal.x = nx;
              animal.y = ny;
            } else {
              animal.vx = -animal.vx;
              animal.vy = -animal.vy;
              animal.faceRight = animal.vx >= 0;
            }
            continue;
          }

          if (animal.aiTimer <= 0) {
            animal.aiTimer = 1.4 + Math.random() * 2.8;
            if (animal.kind === 'cow' || animal.kind === 'sheep') {
              const offset = animal.anchorX - animal.x;
              if (Math.abs(offset) > 130) {
                animal.vx = (offset > 0 ? 1 : -1) * 44;
              } else {
                const r = Math.random();
                animal.vx = r < 0.35 ? 0 : (r < 0.68 ? -1 : 1) * (32 + Math.random() * 18);
              }
            } else {
              const r = Math.random();
              animal.vx = r < 0.25 ? 0 : (r < 0.62 ? -1 : 1) * (48 + Math.random() * 28);
              if (Math.random() < 0.3 && Math.abs(animal.vy) < 4) {
                animal.vy = -260;
              }
            }
            if (Math.abs(animal.vx) > 2) animal.faceRight = animal.vx > 0;
          }

          animal.vy = Math.min(620, animal.vy + 1200 * dt);
          const ax = animal.x + animal.vx * dt;
          const aTileX = Math.floor((ax + (animal.vx > 0 ? 24 : 0)) / BLOCK_SIZE);
          const aTileY = Math.floor((animal.y + 12) / BLOCK_SIZE);
          if (isSolidTile(aTileX, aTileY)) {
            if (Math.abs(animal.vy) < 4) animal.vy = -340;
            else animal.vx = -animal.vx;
          } else {
            animal.x = ax;
          }

          const ay = animal.y + animal.vy * dt;
          const bodyH = animal.kind === 'chicken' ? 18 : 24;
          const footTy = Math.floor((ay + bodyH) / BLOCK_SIZE);
          const midTx = Math.floor((animal.x + 12) / BLOCK_SIZE);
          if (animal.vy > 0 && isSolidTile(midTx, footTy)) {
            animal.y = footTy * BLOCK_SIZE - bodyH - 0.01;
            animal.vy = 0;
          } else {
            animal.y = ay;
          }
        }

        const pTileX = Math.floor(p.x / BLOCK_SIZE);
        const pTileY = Math.floor(p.y / BLOCK_SIZE);
        const pSurfY = getSurfaceHeight(
          activeServer.seed,
          pTileX,
          getBiomeForWorldX(activeServer.seed, pTileX)
        );
        const playerUnderground = pTileY > pSurfY + 5;

        if (
          (isNight || playerUnderground) &&
          rulesRef.current.nightmobs &&
          now - lastMobSpawnCheck > Math.max(750, Math.round(3200 / activeMods.mobSpawnRateMult))
        ) {
          lastMobSpawnCheck = now;
          if (mobsRef.current.length < Math.min(12, Math.round(5 * activeMods.mobSpawnRateMult))) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const spawnWx = pTileX + side * (9 + Math.floor(Math.random() * 6));
            const spawnChunk = chunksRef.current.get(Math.floor(spawnWx / CHUNK_WIDTH));
            if (spawnChunk && !spawnChunk.paused) {
              const biome = getBiomeForWorldX(activeServer.seed, spawnWx);
              const sy = getSurfaceHeight(activeServer.seed, spawnWx, biome);
              let spawnY = (sy - 2) * BLOCK_SIZE;
              let validSpawn = isNight && sy <= SEA_LEVEL;

              if (playerUnderground || !validSpawn) {
                for (let tryY = Math.max(sy + 6, pTileY - 6); tryY <= Math.min(WORLD_HEIGHT - 4, pTileY + 8); tryY++) {
                  if (
                    getBlockAt(spawnWx, tryY) === 'air' &&
                    getBlockAt(spawnWx, tryY - 1) === 'air' &&
                    isSolidTile(spawnWx, tryY + 1)
                  ) {
                    spawnY = (tryY - 1) * BLOCK_SIZE;
                    validSpawn = true;
                    break;
                  }
                }
              }

              if (validSpawn) {
                const depthBelow = Math.max(0, Math.round(spawnY / BLOCK_SIZE) - sy);
                const useCustomMob =
                  activeMods.customMobs.length > 0 && Math.random() < 0.45
                    ? activeMods.customMobs[Math.floor(Math.random() * activeMods.customMobs.length)]
                    : null;
                const cfg = useCustomMob
                  ? {
                      kind: useCustomMob.id as SurvivalMob['kind'],
                      name: useCustomMob.name,
                      hp: useCustomMob.hp || 60,
                      dmg: useCustomMob.damage || 12,
                    }
                  : pickMobForSpawn(biome, playerUnderground, depthBelow);
                mobsRef.current.push({
                  id: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  kind: cfg.kind,
                  name: cfg.name,
                  biome,
                  x: spawnWx * BLOCK_SIZE,
                  y: spawnY,
                  vx: 0,
                  vy: 0,
                  hp: cfg.hp,
                  maxHp: cfg.hp,
                  damage: cfg.dmg,
                  faceRight: side < 0,
                  underground: playerUnderground,
                });
              }
            }
          }
        } else if (!isNight && mobsRef.current.length > 0) {
          mobsRef.current = mobsRef.current.filter((m) => {
            const mTx = Math.floor(m.x / BLOCK_SIZE);
            const mSy = getSurfaceHeight(
              activeServer.seed,
              mTx,
              getBiomeForWorldX(activeServer.seed, mTx)
            );
            return m.y > (mSy + 5) * BLOCK_SIZE;
          });
        }

        for (const mob of mobsRef.current) {
          const mobChunkX = Math.floor(mob.x / BLOCK_SIZE / CHUNK_WIDTH);
          const mobChunk = chunksRef.current.get(mobChunkX);
          if (!mobChunk || mobChunk.paused) {
            continue;
          }
          const profile =
            MOB_KIND_PROFILES[mob.kind] ||
            getCustomMobMoveProfile(mob.kind as string) ||
            MOB_KIND_PROFILES.stalker;
          const dx = p.x - mob.x;
          const dy = p.y - mob.y;
          mob.faceRight = dx >= 0;

          if (profile.flying) {
            if (Math.abs(dx) > 6) {
              mob.vx += ((dx > 0 ? profile.speed : -profile.speed) - mob.vx) * Math.min(1, dt * 5);
            }
            const targetVy = Math.abs(dy) > 8 ? (dy > 0 ? profile.speed * 0.72 : -profile.speed * 0.72) : 0;
            mob.vy += (targetVy - mob.vy) * Math.min(1, dt * 5);

            const nextMx = mob.x + mob.vx * dt;
            const mobTileX = Math.floor((nextMx + (mob.vx > 0 ? profile.width : 0)) / BLOCK_SIZE);
            const mobTileY = Math.floor((mob.y + profile.height * 0.5) / BLOCK_SIZE);
            if (!isSolidTile(mobTileX, mobTileY)) {
              mob.x = nextMx;
            } else {
              mob.vy = -120;
            }

            const nextMy = mob.y + mob.vy * dt;
            const edgeY = Math.floor((nextMy + (mob.vy > 0 ? profile.height : 0)) / BLOCK_SIZE);
            const midTileX = Math.floor((mob.x + profile.width * 0.5) / BLOCK_SIZE);
            if (!isSolidTile(midTileX, edgeY)) {
              mob.y = nextMy;
            } else {
              mob.vy = 0;
            }
            continue;
          }

          if (Math.abs(dx) > 10) {
            mob.vx += ((dx > 0 ? profile.speed : -profile.speed) - mob.vx) * Math.min(1, dt * 6);
          }
          mob.vy = Math.min(680, mob.vy + 1300 * dt);

          const nextMx = mob.x + mob.vx * dt;
          const mobTileX = Math.floor((nextMx + (mob.vx > 0 ? profile.width : 0)) / BLOCK_SIZE);
          const mobTileY = Math.floor((mob.y + profile.height * 0.6) / BLOCK_SIZE);
          if (isSolidTile(mobTileX, mobTileY)) {
            if (Math.abs(mob.vy) < 4) mob.vy = -410;
          } else {
            mob.x = nextMx;
          }

          const nextMy = mob.y + mob.vy * dt;
          const footTileY = Math.floor((nextMy + profile.height) / BLOCK_SIZE);
          const midTileX = Math.floor((mob.x + profile.width * 0.5) / BLOCK_SIZE);
          if (mob.vy > 0 && isSolidTile(midTileX, footTileY)) {
            mob.y = footTileY * BLOCK_SIZE - profile.height - 0.01;
            mob.vy = profile.hopper && Math.abs(dx) > 18 ? -320 : 0;
          } else {
            mob.y = nextMy;
          }
        }
      }

      // Check mob contact damage against local player (always runs locally at 60fps)
      for (const mob of mobsRef.current) {
        if (
          now > p.invulnUntil &&
          Math.abs(mob.x - p.x) < 26 &&
          Math.abs(mob.y - p.y) < 26
        ) {
          p.invulnUntil = now + 900;
          p.hp = Math.max(0, p.hp - mob.damage);
          p.vy = -310;
          p.vx = p.x >= mob.x ? 240 : -240;
          setPlayerHp(p.hp);
          sounds.playSpikeDeath();

          if (p.hp <= 0) {
            const customSpawn = respawnPointRef.current;
            if (customSpawn) {
              p.x = customSpawn.x;
              p.y = customSpawn.y;
            } else {
              const spY = getSurfaceHeight(
                activeServer.seed,
                8,
                getBiomeForWorldX(activeServer.seed, 8)
              );
              p.x = 8 * BLOCK_SIZE;
              p.y = (spY - 2) * BLOCK_SIZE;
            }
            p.vx = 0;
            p.vy = 0;
            p.w = 28;
            p.h = 28;
            waterCrouchScale = 1;
            p.hp = 100;
            setPlayerHp(100);
            foodRef.current = 100;
            setPlayerFood(100);
            if (!rulesRef.current.keepinventory) {
              const resetStorage = createDefaultSurvivalStorage();
              storageRef.current = resetStorage;
              setStorage(resetStorage);
              saveSurvivalInventory(
                activeServer.id,
                avatar.name || 'Survivor',
                resetStorage
              );
            }
          }
        }
      }

      // ----------------- RENDER FRAME -----------------
      const playerTileX = Math.floor(p.x / BLOCK_SIZE);
      const playerBiome = getBiomeForWorldX(activeServer.seed, playerTileX);
      const blendedSky = getBlendedSkyColor(activeServer.seed, playerTileX);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      if (nightStrength < 0.28) {
        skyGrad.addColorStop(0, blendedSky);
        skyGrad.addColorStop(1, '#e0f2fe');
      } else if (nightStrength < 0.72) {
        skyGrad.addColorStop(0, '#312e81');
        skyGrad.addColorStop(0.55, '#c084fc');
        skyGrad.addColorStop(1, '#fb923c');
      } else {
        skyGrad.addColorStop(0, '#020617');
        skyGrad.addColorStop(0.6, '#0f172a');
        skyGrad.addColorStop(1, '#1e1b4b');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Sun / Moon orb
      const phaseProgress = isNight ? (cyclePos - 0.5) * 2 : cyclePos * 2;
      const sunX = W * (0.12 + 0.76 * phaseProgress);
      const sunY = H * (0.34 - Math.sin(phaseProgress * Math.PI) * 0.2);
      ctx.save();
      ctx.fillStyle = isNight ? '#e2e8f0' : '#fef08a';
      ctx.shadowColor = isNight ? '#94a3b8' : '#fde047';
      ctx.shadowBlur = 28;
      ctx.beginPath();
      ctx.arc(sunX, sunY, isNight ? 24 : 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Render Visible Chunks ONLY (sharp non-rounded square cubes)
      const viewStartY = Math.max(0, Math.floor(camY / BLOCK_SIZE) - 1);
      const viewEndY = Math.min(WORLD_HEIGHT - 1, Math.ceil((camY + H) / BLOCK_SIZE) + 1);
      const torchSources: Array<{ sx: number; sy: number; r: number }> = [];

      for (let cx = viewStartChunk; cx <= viewEndChunk; cx++) {
        const ch = chunksRef.current.get(cx);
        if (!ch || !ch.visible) continue;
        const chunkWorldX = cx * CHUNK_WIDTH;
        for (let lx = 0; lx < CHUNK_WIDTH; lx++) {
          const wx = chunkWorldX + lx;
          const sx = wx * BLOCK_SIZE - camX;
          if (sx + BLOCK_SIZE < -8 || sx > W + 8) continue;

          for (let wy = viewStartY; wy <= viewEndY; wy++) {
            const b = ch.blocks[lx]?.[wy];
            if (!b || b === 'air') continue;
            const sy = wy * BLOCK_SIZE - camY;
            const crack =
              miningRef.current.active &&
              miningRef.current.bx === wx &&
              miningRef.current.by === wy
                ? miningRef.current.progress
                : 0;
            const hasAirAbove = b === 'water' && getBlockAt(wx, wy - 1) === 'air';
            drawStyledBlock(ctx, b, sx, sy, BLOCK_SIZE, crack, now / 1000, hasAirAbove);

            const lightR =
              b === 'door_open' || b === 'water'
                ? undefined
                : resolveSurvivalItemDef(b)?.lightRadius;
            if (lightR) {
              torchSources.push({
                sx: sx + BLOCK_SIZE / 2,
                sy: sy + BLOCK_SIZE / 2,
                r: lightR * BLOCK_SIZE,
              });
            }
          }
        }
      }

      // Draw Remote Players using their ACTUAL configured CubioWorkshop Avatar!
      for (const peer of peersRef.current.values()) {
        drawCharacterAvatar(
          ctx,
          peer.x - camX,
          peer.y - camY,
          28,
          28,
          peer.faceRight ? 'right' : 'left',
          1,
          1,
          peer.avatar || {
            name: peer.name,
            color: '#a855f7',
            eyeStyle: 'normal',
            hat: 'none',
            trail: 'none',
          },
          peer.name,
          false,
          1,
          true
        );
      }

      // Draw Passive Animals (Cows, Sheep, Chickens, Fish)
      for (const animal of animalsRef.current) {
        const ac = chunksRef.current.get(Math.floor(animal.x / BLOCK_SIZE / CHUNK_WIDTH));
        if (!ac || !ac.visible) continue;
        drawStyledAnimal(ctx, animal, animal.x - camX, animal.y - camY, now / 1000);
      }

      // Draw Hostile Monsters
      for (const mob of mobsRef.current) {
        const mc = chunksRef.current.get(Math.floor(mob.x / BLOCK_SIZE / CHUNK_WIDTH));
        if (!mc || !mc.visible) continue;
        drawStyledMobCube(ctx, mob, mob.x - camX, mob.y - camY, now / 1000);
      }

      // Nighttime + Deep Underground Darkness Overlay (scales up to 0.97 pitch black deep down; NO ring around player)
      const playerSurfY = getSurfaceHeight(activeServer.seed, playerTileX, playerBiome);
      const depthDark = getDepthDarkness(Math.floor(p.y / BLOCK_SIZE) - playerSurfY);
      const effectiveDarkness = Math.max(nightStrength * 0.48, depthDark);
      if (effectiveDarkness > 0.06) {
        if (darkCanvas.width !== W || darkCanvas.height !== H) {
          darkCanvas.width = W;
          darkCanvas.height = H;
        }
        const dCtx = darkCanvas.getContext('2d');
        if (dCtx) {
          dCtx.save();
          dCtx.clearRect(0, 0, W, H);
          dCtx.fillStyle = `rgba(2,6,23,${effectiveDarkness})`;
          dCtx.fillRect(0, 0, W, H);
          dCtx.globalCompositeOperation = 'destination-out';
          for (const t of torchSources) {
            const tg = dCtx.createRadialGradient(t.sx, t.sy, 6, t.sx, t.sy, t.r);
            tg.addColorStop(0, 'rgba(0,0,0,1)');
            tg.addColorStop(0.55, 'rgba(0,0,0,0.65)');
            tg.addColorStop(1, 'rgba(0,0,0,0)');
            dCtx.fillStyle = tg;
            dCtx.beginPath();
            dCtx.arc(t.sx, t.sy, t.r, 0, Math.PI * 2);
            dCtx.fill();
          }
          // Soft held-torch glow ONLY if player actively holds a light item
          const heldItem = storageRef.current.hotbar[selectedSlotRef.current]?.item;
          const heldLight = resolveSurvivalItemDef(heldItem)?.lightRadius;
          if (
            heldItem === 'torch' ||
            heldItem === 'campfire' ||
            heldItem === 'crystal_lamp' ||
            (heldLight && heldLight > 0)
          ) {
            const hsx = p.x + p.w / 2 - camX;
            const hsy = p.y + p.h / 2 - camY;
            const hr = heldItem === 'crystal_lamp' ? 120 : heldLight ? heldLight * 24 : 95;
            const hg = dCtx.createRadialGradient(hsx, hsy, 4, hsx, hsy, hr);
            hg.addColorStop(0, 'rgba(0,0,0,0.95)');
            hg.addColorStop(0.45, 'rgba(0,0,0,0.45)');
            hg.addColorStop(1, 'rgba(0,0,0,0)');
            dCtx.fillStyle = hg;
            dCtx.beginPath();
            dCtx.arc(hsx, hsy, hr, 0, Math.PI * 2);
            dCtx.fill();
          }
          dCtx.restore();
          ctx.drawImage(darkCanvas, 0, 0);
        }
      }

      // Draw Local Player using their ACTUAL configured CubioWorkshop Avatar (color, eyes, hat)!
      const hurtBlink = now < p.invulnUntil && Math.floor(now / 80) % 2 === 0;
      if (!hurtBlink) {
        const walkSquash =
          Math.abs(p.vx) > 25 && p.onGround
            ? 1 + Math.sin(now * 0.02) * 0.05
            : 1;
        drawCharacterAvatar(
          ctx,
          p.x - camX,
          p.y - camY,
          p.w,
          p.h,
          p.faceRight ? 'right' : 'left',
          walkSquash,
          2 - walkSquash,
          avatar,
          avatar.name || 'Survivor',
          false,
          1,
          true
        );
      }

      if (now - lastHudSync > 140) {
        lastHudSync = now;
        setCurrentBiome(playerBiome);
        setIsNightHud(isNight);
        setPlayerHp(Math.ceil(p.hp));
        setPlayerFood(Math.ceil(foodRef.current));
        let foundCrafter = false;
        const ptx = Math.floor((p.x + p.w / 2) / BLOCK_SIZE);
        const pty = Math.floor((p.y + p.h / 2) / BLOCK_SIZE);
        for (let dx = -3; dx <= 3 && !foundCrafter; dx++) {
          for (let dy = -3; dy <= 3; dy++) {
            if (getBlockAt(ptx + dx, pty + dy) === 'crafter') {
              foundCrafter = true;
              break;
            }
          }
        }
        setNearPlacedCrafter(foundCrafter);
      }

      if (now - lastWsSync > 65) {
        lastWsSync = now;
        const held =
          storageRef.current.hotbar[selectedSlotRef.current]?.item || 'wood_pickaxe';
        wsRef.current?.sendPos({
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          faceRight: p.faceRight,
          hp: p.hp,
          heldItem: held,
        });
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [activeServer, addItem, avatar, getBlockAt, setBlockAt]);

  // Shared Tile Action Executor (supports mouse left/right click AND touchscreen Mine/Place mode)
  const executeTileAction = useCallback(
    (bx: number, by: number, isPlaceAction: boolean) => {
      if (!activeServer) return;
      const p = playerStateRef.current;
      const distTiles = Math.hypot(
        bx - (p.x + p.w / 2) / BLOCK_SIZE,
        by - (p.y + p.h / 2) / BLOCK_SIZE
      );
      if (distTiles > 5.5) return;

      const targetBlock = getBlockAt(bx, by);

      if (isPlaceAction) {
        if (targetBlock === 'crafter') {
          setNearPlacedCrafter(true);
          setActiveStation('crafter');
          return;
        }
        if (targetBlock === 'cooker') {
          setActiveStation('cooker');
          return;
        }
        if (targetBlock === 'bed') {
          respawnPointRef.current = {
            x: bx * BLOCK_SIZE,
            y: (by - 0.5) * BLOCK_SIZE,
          };
          persistPlayerSpot(true);
          const wasNight = worldTimeRef.current / DAY_CYCLE_SECONDS >= 0.5;
          if (wasNight) {
            worldTimeRef.current = 120;
            wsRef.current?.sendSetTime(120);
            mobsRef.current = mobsRef.current.filter((m) => {
              const mTx = Math.floor(m.x / BLOCK_SIZE);
              const mSy = getSurfaceHeight(
                activeServer.seed,
                mTx,
                getBiomeForWorldX(activeServer.seed, mTx)
              );
              return m.y > (mSy + 5) * BLOCK_SIZE;
            });
          }
          p.hp = Math.min(100, p.hp + 45);
          setPlayerHp(p.hp);
          sounds.playVictory();
          setChatMessages((prev) => [
            ...prev.slice(-59),
            {
              id: `bed_${Date.now()}`,
              playerId: 'system',
              name: 'Bed',
              text: wasNight
                ? 'Slept until morning and set your respawn point.'
                : 'Respawn point set and rested (+45 HP).',
              system: true,
              ts: Date.now(),
            },
          ]);
          return;
        }
        if (targetBlock === 'door') {
          setBlockAt(bx, by, 'door_open');
          sounds.playClick();
          return;
        }
        if (targetBlock === 'door_open') {
          setBlockAt(bx, by, 'door');
          sounds.playClick();
          return;
        }

        const held = selectedItemId;
        const def = held ? resolveSurvivalItemDef(held) : null;
        if (def && (def.healAmount || def.foodAmount) && !def.placeableBlock) {
          if (held) eatFoodItem(held);
          return;
        }

        if (targetBlock === 'water' && !def?.placeableBlock) {
          if (wsRef.current?.isConnected()) {
            wsRef.current.sendAttack({
              x: p.x + p.w / 2,
              y: p.y + p.h / 2,
              damage: 1,
              fishFromWater: true,
            });
          } else {
            addItem('raw_fish', 1);
            sounds.playCoin();
          }
          return;
        }

        if (targetBlock !== 'air' && targetBlock !== 'water') return;
        if (!held || !def?.placeableBlock) return;
        const pLeft = Math.floor(p.x / BLOCK_SIZE);
        const pRight = Math.floor((p.x + p.w) / BLOCK_SIZE);
        const pTop = Math.floor(p.y / BLOCK_SIZE);
        const pBot = Math.floor((p.y + p.h) / BLOCK_SIZE);
        if (
          def.isSolid !== false &&
          bx >= pLeft &&
          bx <= pRight &&
          by >= pTop &&
          by <= pBot
        ) {
          return;
        }
        if (consumeItem(held, 1)) {
          setBlockAt(bx, by, def.placeableBlock);
          sounds.playClick();
        }
        return;
      }

      if (targetBlock === 'crafter') {
        setNearPlacedCrafter(true);
        setActiveStation('crafter');
        return;
      }
      if (targetBlock === 'cooker') {
        setActiveStation('cooker');
        return;
      }
      if (targetBlock !== 'air' && targetBlock !== 'water') {
        miningRef.current = { bx, by, progress: 0, active: true };
      }
    },
    [activeServer, addItem, consumeItem, eatFoodItem, getBlockAt, persistPlayerSpot, selectedItemId, setBlockAt]
  );

  // Direct Canvas Interaction (Mouse Left/Right + Touchscreen Mine/Place Mode)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeServer || chatOpen || activeStation !== 'none') return;
    if (e.pointerType === 'touch') {
      setTouchControlsEnabled(true);
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const p = playerStateRef.current;
    const camX = p.x + p.w / 2 - canvas.width / 2;
    const camY = Math.max(
      0,
      Math.min(
        WORLD_HEIGHT * BLOCK_SIZE - canvas.height,
        p.y + p.h / 2 - canvas.height * 0.56
      )
    );

    const worldPxX = clickX + camX;
    const worldPxY = clickY + camY;

    const isTouchPlace =
      (e.pointerType === 'touch' || (touchControlsEnabledRef.current && e.button === 0)) &&
      touchActionModeRef.current === 'place';
    const isPlaceAction = e.button === 2 || isTouchPlace;

    // 1. Tapping/clicking a nearby bad guy or animal (catch fish / hunt)
    if (!isPlaceAction) {
      const px = p.x + p.w / 2;
      const py = p.y + p.h / 2;
      const held = storageRef.current.hotbar[selectedSlotRef.current]?.item;
      const modMods = getActiveSurvivalModModifiers();
      const dmg = Math.max(
        1,
        Math.round(((held && resolveSurvivalItemDef(held)?.attackDamage) || 8) * modMods.damageMult)
      );
      for (const mob of mobsRef.current) {
        if (
          worldPxX >= mob.x - 10 &&
          worldPxX <= mob.x + 42 &&
          worldPxY >= mob.y - 10 &&
          worldPxY <= mob.y + 42
        ) {
          if (wsRef.current?.isConnected()) {
            mob.hitFlashUntil = Date.now() + 150;
            wsRef.current.sendAttack({ x: px, y: py, damage: dmg, targetMobId: mob.id });
            sounds.playLand();
          } else {
            triggerAttack();
          }
          return;
        }
      }
      for (const animal of animalsRef.current) {
        if (
          worldPxX >= animal.x - 10 &&
          worldPxX <= animal.x + 38 &&
          worldPxY >= animal.y - 10 &&
          worldPxY <= animal.y + 34
        ) {
          if (wsRef.current?.isConnected()) {
            animal.hitFlashUntil = Date.now() + 150;
            wsRef.current.sendAttack({
              x: px,
              y: py,
              damage: dmg,
              targetAnimalId: animal.id,
            });
            sounds.playLand();
          } else {
            triggerAttack();
          }
          return;
        }
      }
    }

    const bx = Math.floor(worldPxX / BLOCK_SIZE);
    const by = Math.floor(worldPxY / BLOCK_SIZE);
    const distTiles = Math.hypot(
      bx - (p.x + p.w / 2) / BLOCK_SIZE,
      by - (p.y + p.h / 2) / BLOCK_SIZE
    );
    if (distTiles > 5.5) return;

    // Catch swimming fish in place/interact mode too
    if (isPlaceAction) {
      const fish = animalsRef.current.find(
        (a) =>
          a.kind === 'fish' &&
          worldPxX >= a.x - 14 &&
          worldPxX <= a.x + 38 &&
          worldPxY >= a.y - 14 &&
          worldPxY <= a.y + 32
      );
      if (fish) {
        if (wsRef.current?.isConnected()) {
          wsRef.current.sendAttack({
            x: p.x + p.w / 2,
            y: p.y + p.h / 2,
            damage: 20,
            targetAnimalId: fish.id,
          });
        } else {
          animalsRef.current = animalsRef.current.filter((a) => a.id !== fish.id);
          addItem('raw_fish', 1);
          if (Math.random() < 0.2) addItem('coral', 1);
          sounds.playCoin();
        }
        return;
      }
    }

    executeTileAction(bx, by, isPlaceAction);
  };

  const handleCanvasPointerUp = () => {
    touchMineHoldRef.current = false;
    miningRef.current.active = false;
    miningRef.current.progress = 0;
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) {
      setChatOpen(false);
      return;
    }

    if (text.startsWith('/')) {
      const parts = text.slice(1).trim().split(/\s+/);
      const cmd = (parts[0] || '').toLowerCase();
      const arg = (parts[1] || '').toLowerCase();

      if (cmd === 'enable' || cmd === 'disable') {
        const enabled = cmd === 'enable';
        if (arg in DEFAULT_SURVIVAL_RULES) {
          const ruleKey = arg as SurvivalRuleKey;
          const nextRules = { ...rulesRef.current, [ruleKey]: enabled };
          rulesRef.current = nextRules;
          setRules(nextRules);
          wsRef.current?.sendRule(ruleKey, enabled);
          setChatMessages((prev) => [
            ...prev.slice(-59),
            {
              id: `sys_${Date.now()}`,
              playerId: 'system',
              name: 'Server',
              text: `${enabled ? 'Enabled' : 'Disabled'} ${SURVIVAL_RULE_INFO[ruleKey].label} (${ruleKey})`,
              system: true,
              ts: Date.now(),
            },
          ]);
          persistCurrentServer();
        } else {
          setChatMessages((prev) => [
            ...prev.slice(-59),
            {
              id: `sys_${Date.now()}`,
              playerId: 'system',
              name: 'Server',
              text: `Unknown rule "${arg}". Try: pvp, nightmobs, keepinventory, fastmine, daylightcycle`,
              system: true,
              ts: Date.now(),
            },
          ]);
        }
      } else if (cmd === 'time' && (arg === 'day' || arg === 'night')) {
        const nextTime = arg === 'day' ? 120 : DAY_CYCLE_SECONDS * 0.65;
        worldTimeRef.current = nextTime;
        wsRef.current?.sendSetTime(nextTime);
        setChatMessages((prev) => [
          ...prev.slice(-59),
          {
            id: `sys_${Date.now()}`,
            playerId: 'system',
            name: 'Server',
            text: `Time set to ${arg}.`,
            system: true,
            ts: Date.now(),
          },
        ]);
      } else {
        setChatMessages((prev) => [
          ...prev.slice(-59),
          {
            id: `sys_${Date.now()}`,
            playerId: 'system',
            name: 'Server',
            text: 'Commands: /enable <rule>, /disable <rule>, /time day, /time night. Rules: pvp, nightmobs, keepinventory, fastmine, daylightcycle',
            system: true,
            ts: Date.now(),
          },
        ]);
      }
    } else {
      const now = Date.now();
      const rl = chatRateLimitRef.current;
      rl.recentTs = rl.recentTs.filter((ts) => now - ts < 8000);
      const norm = text.toLowerCase();
      let blockReason: string | null = null;
      if (now - rl.lastAt < 1000) {
        blockReason = 'Slow down before sending another message.';
      } else if (rl.recentTs.length >= 4) {
        blockReason = 'Too many messages sent quickly. Wait a few seconds.';
      } else if (rl.lastText === norm && now - rl.lastTextAt < 6000) {
        blockReason = 'Please avoid repeating the exact same message.';
      }
      if (blockReason) {
        setChatMessages((prev) => [
          ...prev.slice(-59),
          {
            id: `spam_${now}`,
            playerId: 'system',
            name: 'Anti-Spam',
            text: blockReason as string,
            system: true,
            ts: now,
          },
        ]);
        return;
      }
      rl.lastAt = now;
      rl.recentTs.push(now);
      rl.lastText = norm;
      rl.lastTextAt = now;
      wsRef.current?.sendChat(text, false);
    }

    setChatInput('');
  };

  const handleCraft = (recipeId: string) => {
    const recipe = getAllSurvivalCrafterRecipes().find((r) => r.id === recipeId);
    if (!recipe) return;
    const counts = getStorageItemCounts(storageRef.current);
    if (
      recipe.requiresCrafterBlock &&
      !nearPlacedCrafter &&
      (counts.crafter || 0) <= 0
    ) {
      return;
    }
    const countMap = counts as Record<string, number>;
    for (const ing of recipe.ingredients) {
      if ((countMap[ing.item] || 0) < ing.count) return;
    }
    updateStorage((prev) => {
      let next = prev;
      for (const ing of recipe.ingredients) {
        const res = consumeItemFromStorage(next, ing.item, ing.count);
        if (!res.ok) return prev;
        next = res.storage;
      }
      return addItemToStorage(next, recipe.output, recipe.count);
    });
    sounds.playCoin();
  };

  const modsModalNode = showModsModal ? (
    <SurvivalModModal
      avatar={avatar}
      onClose={() => setShowModsModal(false)}
      onModsChanged={() => setModsVersion((v) => v + 1)}
    />
  ) : null;

  // ---------------- SERVER LOBBY VIEW (WHEN NO ACTIVE SERVER) ----------------
  if (!activeServer) {
    return (
      <>
        <FullScreenGlassShell
          title="2D Survival Servers"
          subtitle="Dynamic Biome Chunks, Crafting, Cooking & Cloud Multiplayer"
          onBack={onBack}
          headerRight={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowModsModal(true);
                }}
                className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/45 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Mods</span>
              </button>
              <button
                type="button"
                onClick={refreshServers}
                className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/45 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingServers ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          }
        >
        <div className="max-w-5xl mx-auto space-y-6 pb-10">
          {hubNotice && (
            <div className="rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-300/60 px-4 py-3 text-sm font-bold text-rose-900 dark:text-rose-100">
              {hubNotice}
            </div>
          )}

          {isValidCubeSkinDataUrl(avatar.customSkinImg) && (
            <div className="rounded-2xl backdrop-blur-2xl bg-amber-500/15 border border-amber-400/50 px-4 py-2.5 text-xs font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2.5 shadow-sm">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
              <span>
                Custom cube skins are local only and will not show in Survival multiplayer servers. Your Cube Color is shown instead.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <form
              onSubmit={handleCreateServer}
              className="rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/45 border border-white/60 dark:border-white/15 p-5 shadow-xl space-y-3.5"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl backdrop-blur-xl bg-emerald-500/25 border border-emerald-300/60 flex items-center justify-center text-emerald-700 dark:text-emerald-200">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black tracking-tight">
                    Create Survival Server
                  </h2>
                  <p className="text-xs opacity-75">
                    Saved to the cloud with multiplayer sync
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={newServerName}
                onChange={(e) => setNewServerName(e.target.value)}
                placeholder={`${avatar.name || 'Cubio'}'s Survival World`}
                maxLength={40}
                className="w-full px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-slate-950/45 border border-white/65 dark:border-white/20 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="submit"
                disabled={creatingServer}
                className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-emerald-500/80 hover:bg-emerald-500 text-white text-sm font-black shadow-lg transition cursor-pointer disabled:opacity-60"
              >
                {creatingServer ? 'Creating Server...' : 'Launch New Cloud World'}
              </button>
            </form>

            <form
              onSubmit={handleJoinByCode}
              className="rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/45 border border-white/60 dark:border-white/15 p-5 shadow-xl space-y-3.5"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl backdrop-blur-xl bg-sky-500/25 border border-sky-300/60 flex items-center justify-center text-sky-700 dark:text-sky-200">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black tracking-tight">
                    Join Server by Code
                  </h2>
                  <p className="text-xs opacity-75">
                    Enter a server code like SRV-4K9P
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="SRV-XXXX"
                maxLength={14}
                className="w-full px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-slate-950/45 border border-white/65 dark:border-white/20 text-sm font-mono font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="submit"
                disabled={joiningCode}
                className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 text-white text-sm font-black shadow-lg transition cursor-pointer disabled:opacity-60"
              >
                {joiningCode ? 'Joining...' : 'Join Cloud Server'}
              </button>
            </form>
          </div>

          <div className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/40 border border-white/55 dark:border-white/15 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black tracking-tight flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                <span>Available Cloud Survival Servers</span>
              </h3>
              <span className="text-xs font-bold opacity-75">{servers.length} servers</span>
            </div>

            {servers.length === 0 && !loadingServers ? (
              <div className="py-10 text-center text-sm font-semibold opacity-75">
                No cloud survival servers yet. Create one above to start exploring biomes!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {servers.map((srv) => {
                  const isOwner = srv.ownerId === getMyCreatorId();
                  return (
                    <div
                      key={srv.id}
                      className="rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-slate-950/40 border border-white/65 dark:border-white/15 p-4 flex flex-col justify-between gap-3 shadow-md"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-black text-sm leading-tight truncate">
                            {srv.name}
                          </h4>
                          <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-[10px] font-mono font-bold">
                            {srv.code}
                          </span>
                        </div>
                        <p className="text-xs opacity-75">Host: {srv.ownerName}</p>
                        <p className="text-[11px] opacity-65">
                          Seed #{srv.seed} · {Object.keys(srv.edits || {}).length} block edits
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => enterServer(srv)}
                          className="flex-1 py-2 px-3 rounded-xl backdrop-blur-xl bg-indigo-600/85 hover:bg-indigo-500 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Enter World</span>
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteSurvivalServer(srv.id);
                              refreshServers();
                            }}
                            title="Delete Server"
                            className="p-2 rounded-xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-700 dark:text-rose-200 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </FullScreenGlassShell>
      {modsModalNode}
    </>
    );
  }

  // ---------------- LIVE 2D SURVIVAL CANVAS + MINIMAL BLURRED GLASS HUD ----------------
  const cookerRecipe = findSurvivalCookerRecipe(cooker.inputItem);
  const cookPct =
    cookerRecipe && cooker.cookProgressSec > 0
      ? Math.min(100, Math.round((cooker.cookProgressSec / cookerRecipe.cookSeconds) * 100))
      : 0;
  const fuelPct =
    cooker.fuelTotalSec > 0
      ? Math.min(100, Math.round((cooker.fuelRemainingSec / cooker.fuelTotalSec) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 w-screen h-screen overflow-hidden select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <GlobalSeasonalBackdrop />

      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        style={{ touchAction: 'none' }}
        className="w-full h-full block cursor-crosshair"
      />

      {/* Minimal Top HUD: HP + Food + Biome/Time on left, Touch/Crafter/Bag/Esc buttons on right */}
      <div className="fixed top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/50 border border-white/55 dark:border-white/20 text-slate-900 dark:text-white flex items-center gap-3 shadow-lg pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
            <div className="w-16 h-2.5 rounded-full bg-slate-950/25 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-emerald-400 transition-all"
                style={{ width: `${playerHp}%` }}
              />
            </div>
            <span className="text-xs font-black">{playerHp}</span>
          </div>

          <div className="h-4 w-px bg-slate-900/15 dark:bg-white/20" />

          <div className="flex items-center gap-1.5">
            <Utensils className="w-3.5 h-3.5 text-amber-400" />
            <div className="w-16 h-2.5 rounded-full bg-slate-950/25 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-lime-400 transition-all"
                style={{ width: `${playerFood}%` }}
              />
            </div>
            <span className="text-xs font-black">{playerFood}</span>
          </div>

          <div className="h-4 w-px bg-slate-900/15 dark:bg-white/20" />

          <div className="flex items-center gap-1.5 text-xs font-bold">
            {isNightHud ? (
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>{BIOME_LABELS[currentBiome].name}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          {touchControlsEnabled && (
            <>
              <button
                type="button"
                onClick={() => setActiveStation((s) => (s === 'crafter' ? 'none' : 'crafter'))}
                className="px-2.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/30 hover:bg-white/45 dark:bg-slate-900/50 dark:hover:bg-slate-900/70 border border-white/55 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black flex items-center gap-1 shadow-lg transition cursor-pointer"
                title="Open Crafter"
              >
                <Hammer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Craft</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveStation((s) => (s === 'bag' ? 'none' : 'bag'))}
                className="px-2.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/30 hover:bg-white/45 dark:bg-slate-900/50 dark:hover:bg-slate-900/70 border border-white/55 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black flex items-center gap-1 shadow-lg transition cursor-pointer"
                title="Open Bag"
              >
                <Backpack className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Bag</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setTouchControlsEnabled((v) => !v)}
            className={`p-2 rounded-2xl backdrop-blur-2xl border shadow-lg transition cursor-pointer ${
              touchControlsEnabled
                ? 'bg-sky-500/45 border-sky-300/70 text-white'
                : 'bg-white/30 hover:bg-white/45 dark:bg-slate-900/50 dark:hover:bg-slate-900/70 border-white/55 dark:border-white/20 text-slate-900 dark:text-white'
            }`}
            title="Toggle Touchscreen Controls"
          >
            <Smartphone className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveStation((s) => (s === 'pause' ? 'none' : 'pause'))}
            className="px-3 py-2 rounded-2xl backdrop-blur-2xl bg-white/30 hover:bg-white/45 dark:bg-slate-900/50 dark:hover:bg-slate-900/70 border border-white/55 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black flex items-center gap-1.5 shadow-lg transition cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            <span>Esc</span>
          </button>
        </div>
      </div>

      {isValidCubeSkinDataUrl(avatar.customSkinImg) && (
        <div className="fixed top-16 right-3 z-20 max-w-xs px-3 py-2 rounded-2xl backdrop-blur-2xl bg-amber-500/20 border border-amber-400/55 text-amber-950 dark:text-amber-100 text-[11px] font-bold flex items-center gap-2 shadow-lg pointer-events-none">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
          <span>Custom cube skins are local only and hidden in multiplayer.</span>
        </div>
      )}

      {/* Chat Feed & Input Overlay (opened via Esc -> Open Chat or T) */}
      {(chatOpen || chatMessages.length > 0) && (
        <div className="fixed bottom-24 left-3 z-20 w-full max-w-sm space-y-2 pointer-events-none">
          <div className="rounded-2xl backdrop-blur-2xl bg-slate-950/40 border border-white/25 p-3 text-white space-y-1 max-h-40 overflow-y-auto shadow-xl">
            {chatMessages.slice(chatOpen ? -12 : -3).map((m) => (
              <div key={m.id} className="text-xs leading-snug">
                <span
                  className={
                    m.system ? 'font-black text-amber-300' : 'font-black text-sky-300'
                  }
                >
                  {m.name}:{' '}
                </span>
                <span className={m.system ? 'text-amber-100/90' : 'text-white/95'}>
                  {m.text}
                </span>
              </div>
            ))}
          </div>

          {chatOpen && (
            <form
              onSubmit={handleSendChat}
              className="flex items-center gap-2 rounded-2xl backdrop-blur-2xl bg-slate-950/70 border border-white/40 p-1.5 shadow-2xl pointer-events-auto"
            >
              <input
                ref={chatInputRef}
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Chat or /enable /disable rule..."
                maxLength={160}
                className="flex-1 bg-transparent px-2.5 py-1.5 text-xs font-semibold text-white placeholder-white/55 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Clean Bottom Hotbar (1-9) with Drag-and-Drop and Illustrated Item Icons */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[calc(100vw-16px)]">
        <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/55 border border-white/60 dark:border-white/20 shadow-2xl overflow-x-auto max-w-full">
          {Array.from({ length: HOTBAR_SLOT_COUNT }).map((_, idx) => {
            const slot = storage.hotbar[idx] || null;
            const itemId = slot?.item || null;
            const def = itemId ? resolveSurvivalItemDef(itemId) : null;
            const qty = slot?.count || 0;
            const isSelected = idx === selectedSlot;
            const ref: SurvivalSlotRef = { zone: 'hotbar', index: idx };
            const isDragTarget =
              dragOverTarget?.zone === 'hotbar' && dragOverTarget.index === idx;
            return (
              <button
                key={idx}
                type="button"
                draggable={Boolean(slot)}
                onDragStart={(e) => handleSlotDragStart(ref, e)}
                onDragOver={(e) => handleSlotDragOver(ref, e)}
                onDragLeave={() => setDragOverTarget(null)}
                onDrop={(e) => handleSlotDrop(ref, e)}
                onDragEnd={handleSlotDragEnd}
                onClick={() => setSelectedSlot(idx)}
                className={`relative w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-2xl backdrop-blur-xl flex items-center justify-center transition cursor-pointer ${
                  isDragTarget
                    ? 'bg-emerald-400/45 border-2 border-emerald-300 scale-105 shadow-lg'
                    : isSelected
                    ? 'bg-white/65 dark:bg-white/25 border-2 border-sky-400 scale-105 shadow-lg'
                    : 'bg-white/20 dark:bg-slate-950/35 border border-white/40 dark:border-white/15 hover:bg-white/35'
                }`}
                title={def ? `${def.name} (${qty}) - Drag to move` : `Slot ${idx + 1}`}
              >
                <span className="absolute top-0.5 left-1.5 text-[9px] font-bold opacity-60 text-slate-900 dark:text-white">
                  {idx + 1}
                </span>
                {itemId && (
                  <>
                    <SurvivalItemIcon itemId={itemId} size={26} />
                    <span className="absolute bottom-0.5 right-1.5 text-[10px] font-black text-slate-900 dark:text-white drop-shadow-sm">
                      {qty}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        <div className="px-3 py-0.5 rounded-2xl backdrop-blur-xl bg-slate-950/40 border border-white/20 text-white text-[10px] font-bold pointer-events-none">
          {selectedItemId ? `${resolveSurvivalItemDef(selectedItemId)?.name || selectedItemId} · ` : ''}
          {touchControlsEnabled ? `Tap Mode: ${touchActionMode === 'mine' ? 'Mine' : 'Place'}` : 'E Crafter · Q Bag · Esc Menu & Chat'}
        </div>
      </div>

      {/* Touchscreen Virtual Joystick & Mine/Place Block Controls (Blurred Glass) */}
      {touchControlsEnabled && activeStation === 'none' && !chatOpen && (
        <>
          {/* Left Virtual Joystick */}
          <div className="fixed bottom-24 left-4 sm:left-6 z-20 pointer-events-auto select-none">
            <div
              ref={joystickZoneRef}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                joystickPointerIdRef.current = e.pointerId;
                updateTouchJoystickFromPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                e.preventDefault();
                updateTouchJoystickFromPoint(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                e.preventDefault();
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                resetTouchJoystick();
              }}
              onPointerCancel={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                resetTouchJoystick();
              }}
              style={{ touchAction: 'none' }}
              className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full backdrop-blur-2xl bg-slate-950/30 border-2 border-white/35 shadow-2xl flex items-center justify-center cursor-pointer"
            >
              <div className="absolute inset-3.5 rounded-full border border-white/20 bg-white/[0.04] pointer-events-none" />
              <ArrowUp
                className={`absolute top-2.5 w-4 h-4 pointer-events-none transition-colors ${
                  joystickKnob.y <= -16 ? 'text-sky-300' : 'text-white/45'
                }`}
              />
              <ChevronLeft
                className={`absolute left-2.5 w-4 h-4 pointer-events-none transition-colors ${
                  joystickKnob.x <= -12 ? 'text-sky-300' : 'text-white/45'
                }`}
              />
              <ChevronRight
                className={`absolute right-2.5 w-4 h-4 pointer-events-none transition-colors ${
                  joystickKnob.x >= 12 ? 'text-sky-300' : 'text-white/45'
                }`}
              />
              <div
                style={{
                  transform: `translate3d(${joystickKnob.x}px, ${joystickKnob.y}px, 0)`,
                }}
                className={`w-14 h-14 rounded-full backdrop-blur-xl bg-white/30 border-2 border-white/60 shadow-2xl pointer-events-none flex items-center justify-center ${
                  joystickKnob.x === 0 && joystickKnob.y === 0
                    ? 'transition-transform duration-150 ease-out'
                    : ''
                }`}
              >
                <div className="w-5 h-5 rounded-full bg-white/30 border border-white/50" />
              </div>
            </div>
          </div>

          {/* Right Mine / Place / Jump / Attack Glass Cluster */}
          <div
            style={{ touchAction: 'none' }}
            className="fixed bottom-24 right-4 sm:right-6 z-20 flex flex-col items-end gap-2 select-none pointer-events-auto"
          >
            {/* Tap Mode Switch (determines what tapping on the world canvas does) */}
            <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-2xl bg-slate-950/35 border border-white/30 shadow-xl">
              <button
                type="button"
                onClick={() => setTouchActionMode('mine')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 transition cursor-pointer ${
                  touchActionMode === 'mine'
                    ? 'bg-sky-500/75 text-white border border-sky-200/70 shadow'
                    : 'text-white/75 hover:bg-white/10'
                }`}
              >
                <Pickaxe className="w-3.5 h-3.5" />
                <span>Mine</span>
              </button>
              <button
                type="button"
                onClick={() => setTouchActionMode('place')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 transition cursor-pointer ${
                  touchActionMode === 'place'
                    ? 'bg-emerald-500/75 text-white border border-emerald-200/70 shadow'
                    : 'text-white/75 hover:bg-white/10'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Place</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {/* Hold to Mine Block Ahead */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTouchActionMode('mine');
                  touchMineHoldRef.current = true;
                  const target = findTouchTargetBlock('mine');
                  if (target) {
                    miningRef.current = {
                      bx: target.bx,
                      by: target.by,
                      progress: 0,
                      active: true,
                    };
                  }
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  touchMineHoldRef.current = false;
                  miningRef.current.active = false;
                  miningRef.current.progress = 0;
                }}
                onPointerCancel={() => {
                  touchMineHoldRef.current = false;
                  miningRef.current.active = false;
                  miningRef.current.progress = 0;
                }}
                onPointerLeave={() => {
                  touchMineHoldRef.current = false;
                  miningRef.current.active = false;
                  miningRef.current.progress = 0;
                }}
                style={{ touchAction: 'none' }}
                className="w-14 h-14 rounded-2xl backdrop-blur-2xl bg-sky-500/35 active:bg-sky-500/65 border-2 border-white/45 text-white shadow-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <Pickaxe className="w-5 h-5" />
                <span className="text-[10px] font-black">Mine</span>
              </button>

              {/* Tap to Place Held Block / Interact / Eat */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setTouchActionMode('place');
                  const held = selectedItemId;
                  const def = held ? resolveSurvivalItemDef(held) : null;
                  if (def && (def.healAmount || def.foodAmount) && !def.placeableBlock && held) {
                    eatFoodItem(held);
                    return;
                  }
                  const target = findTouchTargetBlock('place');
                  if (target) {
                    executeTileAction(target.bx, target.by, true);
                  }
                }}
                style={{ touchAction: 'none' }}
                className="w-14 h-14 rounded-2xl backdrop-blur-2xl bg-emerald-500/35 active:bg-emerald-500/65 border-2 border-white/45 text-white shadow-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <Layers className="w-5 h-5" />
                <span className="text-[10px] font-black">Place</span>
              </button>

              {/* Attack Button */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerAttack();
                }}
                style={{ touchAction: 'none' }}
                className="w-14 h-14 rounded-2xl backdrop-blur-2xl bg-rose-500/35 active:bg-rose-500/65 border-2 border-white/45 text-white shadow-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <Swords className="w-5 h-5" />
                <span className="text-[10px] font-black">Hit</span>
              </button>

              {/* Jump / Swim Button */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  touchJumpBtnRef.current = true;
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  touchJumpBtnRef.current = false;
                }}
                onPointerCancel={() => {
                  touchJumpBtnRef.current = false;
                }}
                onPointerLeave={() => {
                  touchJumpBtnRef.current = false;
                }}
                style={{ touchAction: 'none' }}
                className="w-14 h-14 rounded-2xl backdrop-blur-2xl bg-white/30 active:bg-white/55 border-2 border-white/55 text-white shadow-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <ArrowUp className="w-5 h-5" />
                <span className="text-[10px] font-black">Jump</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ESCAPE PAUSE MENU (Chat, Rules, Settings, Quit) */}
      {activeStation === 'pause' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/40">
          <div className="w-full max-w-sm rounded-3xl backdrop-blur-3xl bg-white/70 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 p-6 shadow-2xl text-slate-900 dark:text-white space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black">{activeServer.name}</h2>
                <p className="text-xs opacity-75">Server Menu</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation('none')}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 hover:bg-white/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setActiveStation('none')}
                className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-sky-500 hover:bg-sky-400 text-white text-sm font-black flex items-center justify-center gap-2 shadow cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Resume Game</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveStation('none');
                  setChatOpen(true);
                  setTimeout(() => chatInputRef.current?.focus(), 20);
                }}
                className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                <span>Open Chat & Commands</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStation('rules')}
                className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                <span>Server Rules & Settings</span>
              </button>

              <button
                type="button"
                onClick={() => setShowModsModal(true)}
                className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <Boxes className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                <span>Survival Mods</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCopiedCode(true);
                  navigator.clipboard?.writeText(activeServer.code).catch(() => {});
                  setTimeout(() => setCopiedCode(false), 1600);
                }}
                className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 text-xs font-mono font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>Server Code: {activeServer.code}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  persistPlayerSpot(true);
                  persistCurrentServer();
                  setActiveStation('none');
                  setActiveServer(null);
                }}
                className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quit to Servers</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CRAFTER MODAL (E key or click Crafter block) - Scrollable list */}
      {activeStation === 'crafter' && (() => {
        const crafterList = getAllSurvivalCrafterRecipes();
        return (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/35">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl backdrop-blur-3xl bg-white/65 dark:bg-slate-900/70 border border-white/80 dark:border-white/20 p-6 shadow-2xl text-slate-900 dark:text-white space-y-4 overflow-hidden">
            <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/25 border border-amber-400/50 flex items-center justify-center">
                  <Hammer className="w-5 h-5 text-amber-600 dark:text-amber-300" />
                </div>
                <div>
                  <h2 className="text-lg font-black">
                    Crafter ({crafterList.length} Recipes)
                  </h2>
                  <p className="text-xs opacity-75">
                    {nearPlacedCrafter
                      ? 'Connected to nearby Crafter · Scroll down to browse all items'
                      : 'Scroll down to craft tools, weapons, beds, ladders & building blocks'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation('none')}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 hover:bg-white/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1.5 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
              {crafterList.map((rcp) => {
                const outDef = resolveSurvivalItemDef(rcp.output);
                const stationOk =
                  !rcp.requiresCrafterBlock ||
                  nearPlacedCrafter ||
                  (itemCounts.crafter || 0) > 0;
                const countMap = itemCounts as Record<string, number>;
                const hasIngs = rcp.ingredients.every(
                  (ing) => (countMap[ing.item] || 0) >= ing.count
                );
                const canCraft = stationOk && hasIngs;

                return (
                  <div
                    key={rcp.id}
                    className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-slate-950/45 border border-white/70 dark:border-white/15 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SurvivalItemIcon itemId={rcp.output} size={32} className="shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-black truncate">
                          {outDef?.name || rcp.output} x{rcp.count}
                        </p>
                        <p className="text-[11px] opacity-75">
                          {rcp.ingredients
                            .map(
                              (ing) =>
                                `${resolveSurvivalItemDef(ing.item)?.name || ing.item} ${countMap[ing.item] || 0}/${ing.count}`
                            )
                            .join(' + ')}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canCraft}
                      onClick={() => handleCraft(rcp.id)}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-white text-xs font-black shrink-0 cursor-pointer"
                    >
                      Craft
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        );
      })()}

      {/* COOKER MODAL (click placed Cooker block) */}
      {activeStation === 'cooker' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/35">
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-white/70 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 p-6 shadow-2xl text-slate-900 dark:text-white space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/25 border border-rose-400/50 flex items-center justify-center">
                  <Flame className="w-5 h-5 text-rose-600 dark:text-rose-300" />
                </div>
                <div>
                  <h2 className="text-lg font-black">Cooker</h2>
                  <p className="text-xs opacity-75">
                    Smelt ores into ingots, sand into glass, or cook raw meat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation('none')}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 hover:bg-white/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 items-center rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-slate-950/45 border border-white/70 dark:border-white/15 p-4 text-center">
              <div className="space-y-1 flex flex-col items-center">
                <p className="text-[11px] font-bold uppercase opacity-70">Input</p>
                {cooker.inputItem ? (
                  <>
                    <SurvivalItemIcon itemId={cooker.inputItem} size={30} />
                    <p className="text-xs font-black">
                      {resolveSurvivalItemDef(cooker.inputItem)?.name || cooker.inputItem} x{cooker.inputCount}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (cooker.inputItem && cooker.inputCount > 0) {
                          addItem(cooker.inputItem, cooker.inputCount);
                        }
                        setCooker((c) => ({
                          ...c,
                          inputItem: null,
                          inputCount: 0,
                          cookProgressSec: 0,
                        }));
                      }}
                      className="text-[11px] font-bold text-rose-600 dark:text-rose-300 underline cursor-pointer"
                    >
                      Return
                    </button>
                  </>
                ) : (
                  <p className="text-xs opacity-60">Empty</p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase opacity-70">Progress</p>
                <div className="w-full h-3 rounded-full bg-slate-950/20 dark:bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all"
                    style={{ width: `${cookPct}%` }}
                  />
                </div>
                <div className="w-full h-2 rounded-full bg-slate-950/20 dark:bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-orange-400 transition-all"
                    style={{ width: `${fuelPct}%` }}
                  />
                </div>
                <p className="text-[11px] font-semibold opacity-75">
                  Fuel:{' '}
                  {cooker.fuelItem
                    ? `${resolveSurvivalItemDef(cooker.fuelItem)?.name || cooker.fuelItem} x${cooker.fuelCount}`
                    : `${cooker.fuelRemainingSec.toFixed(0)}s`}
                </p>
              </div>

              <div className="space-y-1 flex flex-col items-center">
                <p className="text-[11px] font-bold uppercase opacity-70">Output</p>
                {cooker.outputItem ? (
                  <>
                    <SurvivalItemIcon itemId={cooker.outputItem} size={30} />
                    <p className="text-xs font-black">
                      {resolveSurvivalItemDef(cooker.outputItem)?.name || cooker.outputItem} x{cooker.outputCount}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (cooker.outputItem && cooker.outputCount > 0) {
                          addItem(cooker.outputItem, cooker.outputCount);
                          sounds.playCoin();
                        }
                        setCooker((c) => ({ ...c, outputItem: null, outputCount: 0 }));
                      }}
                      className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black cursor-pointer"
                    >
                      Collect
                    </button>
                  </>
                ) : (
                  <p className="text-xs opacity-60">Waiting</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider opacity-75">
                Load Ingredients
              </p>
              <div className="flex flex-wrap gap-2">
                {getAllSurvivalCookerRecipes().map((r) => {
                  const qty = (itemCounts as Record<string, number>)[r.input] || 0;
                  return (
                    <button
                      key={`${r.input}_${r.output}`}
                      type="button"
                      disabled={
                        qty <= 0 ||
                        (cooker.inputItem !== null && cooker.inputItem !== r.input)
                      }
                      onClick={() => {
                        if (consumeItem(r.input, 1)) {
                          setCooker((c) => ({
                            ...c,
                            inputItem: r.input,
                            inputCount: c.inputCount + 1,
                          }));
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <SurvivalItemIcon itemId={r.input} size={18} />
                      <span>
                        +1 {resolveSurvivalItemDef(r.input)?.name || r.input} ({qty})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider opacity-75">
                Load Fuel
              </p>
              <div className="flex flex-wrap gap-2">
                {(['coal', 'wood', 'planks', 'stick'] as SurvivalItemId[]).map(
                  (fuelId) => {
                    const qty = itemCounts[fuelId] || 0;
                    return (
                      <button
                        key={fuelId}
                        type="button"
                        disabled={
                          qty <= 0 ||
                          (cooker.fuelItem !== null && cooker.fuelItem !== fuelId)
                        }
                        onClick={() => {
                          if (consumeItem(fuelId, 1)) {
                            setCooker((c) => ({
                              ...c,
                              fuelItem: fuelId,
                              fuelCount: c.fuelCount + 1,
                            }));
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-orange-500/20 border border-orange-400/50 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <SurvivalItemIcon itemId={fuelId} size={18} />
                        <span>
                          +1 {resolveSurvivalItemDef(fuelId)?.name || fuelId} ({qty})
                        </span>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BAG MODAL (Q key) - 27 Bag Slots + 9 Hotbar Slots with Full Drag & Drop */}
      {activeStation === 'bag' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/35">
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-white/60 dark:bg-slate-900/65 border border-white/75 dark:border-white/20 p-6 shadow-2xl text-slate-900 dark:text-white space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />
                <div>
                  <h2 className="text-lg font-black leading-tight">Bag & Inventory</h2>
                  <p className="text-[11px] opacity-75">
                    Drag and drop items between slots, or click a slot then click a destination.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation('none')}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 hover:bg-white/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 27-slot Bag Grid */}
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider opacity-75">
                Bag ({BAG_SLOT_COUNT} Slots)
              </p>
              <div className="grid grid-cols-9 gap-2">
                {Array.from({ length: BAG_SLOT_COUNT }).map((_, idx) => {
                  const slot = storage.bag[idx] || null;
                  const itemId = slot?.item || null;
                  const def = itemId ? resolveSurvivalItemDef(itemId) : null;
                  const ref: SurvivalSlotRef = { zone: 'bag', index: idx };
                  const isDragTarget =
                    dragOverTarget?.zone === 'bag' && dragOverTarget.index === idx;
                  const isTapSelected =
                    tapMoveSource?.zone === 'bag' && tapMoveSource.index === idx;
                  return (
                    <button
                      key={`bag_${idx}`}
                      type="button"
                      draggable={Boolean(slot)}
                      onDragStart={(e) => handleSlotDragStart(ref, e)}
                      onDragOver={(e) => handleSlotDragOver(ref, e)}
                      onDragLeave={() => setDragOverTarget(null)}
                      onDrop={(e) => handleSlotDrop(ref, e)}
                      onDragEnd={handleSlotDragEnd}
                      onClick={() => handleBagSlotClick(ref)}
                      title={
                        def
                          ? `${def.name} (${slot?.count || 0}) - Drag to move`
                          : `Empty Bag Slot ${idx + 1}`
                      }
                      className={`relative aspect-square rounded-2xl backdrop-blur-xl flex items-center justify-center transition cursor-pointer ${
                        isDragTarget
                          ? 'bg-emerald-400/45 border-2 border-emerald-300 scale-105 shadow-lg'
                          : isTapSelected
                          ? 'bg-sky-400/40 border-2 border-sky-300 scale-105 shadow-lg'
                          : 'bg-white/35 dark:bg-slate-950/40 border border-white/55 dark:border-white/15 hover:bg-white/50 dark:hover:bg-white/15'
                      }`}
                    >
                      {itemId && slot && (
                        <>
                          <SurvivalItemIcon itemId={itemId} size={28} />
                          <span className="absolute bottom-1 right-1.5 text-[10px] font-black text-slate-900 dark:text-white drop-shadow-sm">
                            {slot.count}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 9-slot Hotbar Row inside Bag Modal for easy cross-dragging */}
            <div className="space-y-2 pt-2 border-t border-white/40 dark:border-white/15">
              <p className="text-xs font-black uppercase tracking-wider opacity-75">
                Inventory Bar ({HOTBAR_SLOT_COUNT} Slots)
              </p>
              <div className="grid grid-cols-9 gap-2">
                {Array.from({ length: HOTBAR_SLOT_COUNT }).map((_, idx) => {
                  const slot = storage.hotbar[idx] || null;
                  const itemId = slot?.item || null;
                  const def = itemId ? resolveSurvivalItemDef(itemId) : null;
                  const ref: SurvivalSlotRef = { zone: 'hotbar', index: idx };
                  const isDragTarget =
                    dragOverTarget?.zone === 'hotbar' && dragOverTarget.index === idx;
                  const isTapSelected =
                    tapMoveSource?.zone === 'hotbar' && tapMoveSource.index === idx;
                  return (
                    <button
                      key={`bag_hotbar_${idx}`}
                      type="button"
                      draggable={Boolean(slot)}
                      onDragStart={(e) => handleSlotDragStart(ref, e)}
                      onDragOver={(e) => handleSlotDragOver(ref, e)}
                      onDragLeave={() => setDragOverTarget(null)}
                      onDrop={(e) => handleSlotDrop(ref, e)}
                      onDragEnd={handleSlotDragEnd}
                      onClick={() => handleBagSlotClick(ref)}
                      title={
                        def
                          ? `${def.name} (${slot?.count || 0}) - Drag to move`
                          : `Empty Inventory Slot ${idx + 1}`
                      }
                      className={`relative aspect-square rounded-2xl backdrop-blur-xl flex items-center justify-center transition cursor-pointer ${
                        isDragTarget
                          ? 'bg-emerald-400/45 border-2 border-emerald-300 scale-105 shadow-lg'
                          : isTapSelected
                          ? 'bg-sky-400/40 border-2 border-sky-300 scale-105 shadow-lg'
                          : 'bg-white/45 dark:bg-slate-950/50 border border-white/65 dark:border-white/20 hover:bg-white/60 dark:hover:bg-white/20'
                      }`}
                    >
                      <span className="absolute top-0.5 left-1.5 text-[9px] font-bold opacity-55">
                        {idx + 1}
                      </span>
                      {itemId && slot && (
                        <>
                          <SurvivalItemIcon itemId={itemId} size={28} />
                          <span className="absolute bottom-1 right-1.5 text-[10px] font-black text-slate-900 dark:text-white drop-shadow-sm">
                            {slot.count}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SERVER RULES & SETTINGS MODAL (opened from Esc Pause Menu) */}
      {activeStation === 'rules' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/35">
          <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/80 dark:border-white/20 p-6 shadow-2xl text-slate-900 dark:text-white space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black">Server Rules & Settings</h2>
                <p className="text-xs opacity-75">
                  Toggle here or use /enable and /disable in Chat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation('pause')}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(Object.keys(DEFAULT_SURVIVAL_RULES) as SurvivalRuleKey[]).map(
                (key) => {
                  const enabled = rules[key];
                  const info = SURVIVAL_RULE_INFO[key];
                  return (
                    <div
                      key={key}
                      className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-slate-950/45 border border-white/65 dark:border-white/15 p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-black">
                          {info.label}{' '}
                          <span className="font-mono opacity-60">({key})</span>
                        </p>
                        <p className="text-[11px] opacity-75">{info.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = !enabled;
                          const next = { ...rulesRef.current, [key]: nextVal };
                          rulesRef.current = next;
                          setRules(next);
                          wsRef.current?.sendRule(key, nextVal);
                          persistCurrentServer();
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                          enabled
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-500/30 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}
      {modsModalNode}
    </div>
  );
};
