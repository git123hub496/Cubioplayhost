import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  Coins,
  Store,
  Tag,
  Package,
  ShoppingBag,
  Users,
  X,
  Check,
  Sword,
  Heart,
  Navigation,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import {
  AvatarConfig,
  MarketPetListing,
  MarketStand,
  PetDefinition,
  PlayerPetWallet,
} from '../types';
import { GlobalSeasonalBackdrop } from '../services/appTheme';
import { AvatarRenderer } from './AvatarRenderer';
import { PetVisual } from './PetVisual';
import { drawCharacterAvatar } from './GameCanvas';
import { isValidCubeSkinDataUrl } from '../services/avatarStyle';
import { drawPetOnCanvas } from '../services/petRenderer';
import { getEggById, getPetById } from '../services/petCatalog';
import {
  getPetSellBackValue,
  getPetWallet,
  sellPetForRefund,
  subscribePetWallet,
  syncPetWalletFromCloud,
} from '../services/petService';
import {
  BUYBACK_BOOTH_RECT,
  MARKET_STAND_H,
  MARKET_STAND_W,
  MarketPeerState,
  MarketWsClient,
  buyPetFromStand,
  ensureMyMarketStand,
  getMarketStandBounds,
  getMarketWorldSize,
  listPetOnMyStand,
  subscribeAllMarketStands,
  subscribeIncomingMarketSales,
  unlistPetFromMyStand,
} from '../services/petMarketService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';

interface PetMarketViewProps {
  avatar: AvatarConfig;
  onBack: () => void;
}

const PLAYER_SIZE = 32;
const PLAYER_SPEED = 270;

const RARITY_BADGE_STYLES: Record<PetDefinition['rarityLabel'], string> = {
  Common: 'bg-slate-500/20 border-slate-400/50 text-slate-800 dark:text-slate-200',
  Uncommon: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-800 dark:text-emerald-200',
  Rare: 'bg-sky-500/20 border-sky-400/50 text-sky-800 dark:text-sky-200',
  Epic: 'bg-violet-500/20 border-violet-400/50 text-violet-800 dark:text-violet-200',
  Legendary: 'bg-amber-500/25 border-amber-400/60 text-amber-900 dark:text-amber-200',
  Mythic: 'bg-rose-500/25 border-rose-400/70 text-rose-900 dark:text-rose-200',
};

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function resolveAxisBoxPush(
  px: number,
  py: number,
  pw: number,
  ph: number,
  box: { x: number; y: number; w: number; h: number }
): { x: number; y: number; pushed: boolean } {
  if (!rectsOverlap(px, py, pw, ph, box.x, box.y, box.w, box.h)) {
    return { x: px, y: py, pushed: false };
  }
  const overlapLeft = px + pw - box.x;
  const overlapRight = box.x + box.w - px;
  const overlapTop = py + ph - box.y;
  const overlapBottom = box.y + box.h - py;
  const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
  if (minOverlap === overlapLeft) return { x: box.x - pw, y: py, pushed: true };
  if (minOverlap === overlapRight) return { x: box.x + box.w, y: py, pushed: true };
  if (minOverlap === overlapTop) return { x: px, y: box.y - ph, pushed: true };
  return { x: px, y: box.y + box.h, pushed: true };
}

export const PetMarketView: React.FC<PetMarketViewProps> = ({ avatar, onBack }) => {
  const myProfile = useMemo(() => getMyProfile(), []);

  const [wallet, setWallet] = useState<PlayerPetWallet>(() => getPetWallet());
  const [stands, setStands] = useState<MarketStand[]>([]);
  const [myStand, setMyStand] = useState<MarketStand | null>(null);
  const [peersMap, setPeersMap] = useState<Record<string, MarketPeerState>>({});
  const [wsConnected, setWsConnected] = useState(false);

  const [nearbyTarget, setNearbyTarget] = useState<
    | { kind: 'stand'; stand: MarketStand; isBehindOwn: boolean }
    | { kind: 'buyback' }
    | null
  >(null);

  const [activeModal, setActiveModal] = useState<
    | { kind: 'my_stand' }
    | { kind: 'browse_stand'; ownerId: string }
    | { kind: 'buyback' }
    | null
  >(null);

  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmQuickSellId, setConfirmQuickSellId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [blockedHint, setBlockedHint] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsClientRef = useRef<MarketWsClient | null>(null);
  const standsRef = useRef<MarketStand[]>([]);
  const peersRef = useRef<Record<string, MarketPeerState>>({});
  const walletRef = useRef<PlayerPetWallet>(wallet);
  const myStandRef = useRef<MarketStand | null>(null);
  const activeModalRef = useRef(activeModal);

  const keysRef = useRef<Record<string, boolean>>({});
  const touchDirRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const playerPosRef = useRef({
    x: 680,
    y: 192,
    vx: 0,
    vy: 0,
    faceRight: true,
    initializedToStand: false,
  });
  const cameraRef = useRef({ x: 320, y: 0 });
  const lastWsSendRef = useRef(0);
  const lastBlockedToastRef = useRef(0);

  useEffect(() => {
    standsRef.current = stands;
  }, [stands]);

  useEffect(() => {
    peersRef.current = peersMap;
  }, [peersMap]);

  useEffect(() => {
    walletRef.current = wallet;
  }, [wallet]);

  useEffect(() => {
    myStandRef.current = myStand;
  }, [myStand]);

  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);

  // Sync pet wallet + listen for incoming sales
  useEffect(() => {
    setWallet(getPetWallet());
    syncPetWalletFromCloud().then(setWallet).catch(() => {});
    const unsubWallet = subscribePetWallet((next) => setWallet(next));
    const unsubSales = subscribeIncomingMarketSales((deltaCoins) => {
      sounds.playVictory();
      setNotice({
        ok: true,
        text: `A player bought a pet from your stand for +${deltaCoins.toLocaleString()} Coins!`,
      });
    });
    return () => {
      unsubWallet();
      unsubSales();
    };
  }, [avatar.name]);

  // Claim/load assigned stand & subscribe to shared market_stands collection
  useEffect(() => {
    let cancelled = false;
    ensureMyMarketStand(avatar).then((assigned) => {
      if (cancelled) return;
      setMyStand(assigned);
      if (!playerPosRef.current.initializedToStand) {
        const bounds = getMarketStandBounds(assigned.standIndex);
        playerPosRef.current.x = bounds.x + bounds.w / 2 - PLAYER_SIZE / 2;
        playerPosRef.current.y = bounds.y + bounds.h + 10;
        playerPosRef.current.initializedToStand = true;
      }
    });

    const unsubStands = subscribeAllMarketStands(
      (list) => {
        setStands(list);
        const mine = list.find((s) => s.ownerId === myProfile.id);
        if (mine) setMyStand(mine);
      },
      (errText) => {
        setNotice({ ok: false, text: errText || 'Could not sync market stands.' });
      }
    );

    return () => {
      cancelled = true;
      unsubStands();
    };
  }, [avatar, myProfile.id]);

  // Real-time WebSocket presence in the single global market room
  useEffect(() => {
    const equippedPetIds = walletRef.current.equippedPetIds
      .map((instId) => walletRef.current.ownedPets.find((p) => p.instanceId === instId)?.petId)
      .filter((id): id is string => Boolean(id));

    const client = new MarketWsClient(
      {
        playerId: myProfile.id,
        name: avatar.name || myProfile.name || 'Trader',
        avatar,
        standIndex: myStandRef.current?.standIndex ?? 0,
        equippedPetIds,
        x: playerPosRef.current.x,
        y: playerPosRef.current.y,
        faceRight: playerPosRef.current.faceRight,
      },
      {
        onState: (players) => {
          const map: Record<string, MarketPeerState> = {};
          for (const p of players) {
            if (p.playerId !== myProfile.id) {
              map[p.playerId] = p;
            }
          }
          setPeersMap(map);
        },
        onPeerJoin: (player) => {
          if (player.playerId === myProfile.id) return;
          setPeersMap((prev) => ({ ...prev, [player.playerId]: player }));
        },
        onPeerPos: (player) => {
          if (player.playerId === myProfile.id) return;
          setPeersMap((prev) => ({ ...prev, [player.playerId]: player }));
        },
        onPeerLeave: (playerId) => {
          setPeersMap((prev) => {
            if (!prev[playerId]) return prev;
            const next = { ...prev };
            delete next[playerId];
            return next;
          });
        },
        onSale: (sale) => {
          sounds.playVictory();
          setNotice({
            ok: true,
            text: `${sale.buyerName} bought your ${sale.petName} for +${sale.price.toLocaleString()} Coins!`,
          });
          syncPetWalletFromCloud().then(setWallet).catch(() => {});
        },
        onStatusChange: (connected) => {
          setWsConnected(connected);
        },
      }
    );
    wsClientRef.current = client;

    return () => {
      client.dispose();
      wsClientRef.current = null;
    };
  }, [myProfile.id, avatar]);

  const warpToMyStand = useCallback(() => {
    sounds.playClick();
    const standIdx = myStandRef.current?.standIndex ?? 0;
    const bounds = getMarketStandBounds(standIdx);
    // Warp right behind your own counter!
    playerPosRef.current.x = bounds.behindRect.x + bounds.behindRect.w / 2 - PLAYER_SIZE / 2;
    playerPosRef.current.y = bounds.behindRect.y + bounds.behindRect.h / 2 - PLAYER_SIZE / 2;
  }, []);

  const handleInteract = useCallback(() => {
    if (!nearbyTarget) return;
    sounds.playClick();
    if (nearbyTarget.kind === 'buyback') {
      setActiveModal({ kind: 'buyback' });
      return;
    }
    if (nearbyTarget.stand.ownerId === myProfile.id) {
      setActiveModal({ kind: 'my_stand' });
    } else {
      setActiveModal({ kind: 'browse_stand', ownerId: nearbyTarget.stand.ownerId });
    }
  }, [nearbyTarget, myProfile.id]);

  // Keyboard movement + E/Enter interaction
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === 'escape' && activeModalRef.current) {
        setActiveModal(null);
      } else if ((k === 'e' || k === 'enter') && !activeModalRef.current) {
        handleInteract();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleInteract]);

  // Build visible stands list (all existing player stands + empty stands up to at least 8 slots)
  const displaySlots = useMemo(() => {
    const highestIdx = stands.reduce((max, s) => Math.max(max, s.standIndex), 7);
    const totalSlots = Math.max(8, Math.ceil((highestIdx + 1) / 4) * 4);
    const byIdx = new Map<number, MarketStand>();
    for (const s of stands) {
      byIdx.set(s.standIndex, s);
    }
    const result: Array<{ standIndex: number; stand: MarketStand | null }> = [];
    for (let i = 0; i < totalSlots; i++) {
      result.push({ standIndex: i, stand: byIdx.get(i) || null });
    }
    return result;
  }, [stands]);

  const displaySlotsRef = useRef(displaySlots);
  useEffect(() => {
    displaySlotsRef.current = displaySlots;
  }, [displaySlots]);

  // Main 2D Market Simulation & Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now / 1000;

      const parent = canvas.parentElement;
      const viewW = parent ? parent.clientWidth : window.innerWidth;
      const viewH = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(viewW * dpr) || canvas.height !== Math.floor(viewH * dpr)) {
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
      }

      const slots = displaySlotsRef.current;
      const maxSlotIdx = slots.length > 0 ? slots[slots.length - 1].standIndex : 7;
      const worldSize = getMarketWorldSize(maxSlotIdx);

      // 1. Movement & Collision Update (paused only when typing inside modal)
      const p = playerPosRef.current;
      if (!activeModalRef.current) {
        let dx = touchDirRef.current.dx;
        let dy = touchDirRef.current.dy;
        const keys = keysRef.current;
        if (keys['arrowleft'] || keys['a']) dx -= 1;
        if (keys['arrowright'] || keys['d']) dx += 1;
        if (keys['arrowup'] || keys['w']) dy -= 1;
        if (keys['arrowdown'] || keys['s']) dy += 1;

        const mag = Math.hypot(dx, dy);
        if (mag > 0.01) {
          dx /= mag;
          dy /= mag;
          p.vx = dx * PLAYER_SPEED;
          p.vy = dy * PLAYER_SPEED;
          if (Math.abs(dx) > 0.05) p.faceRight = dx > 0;
        } else {
          p.vx = 0;
          p.vy = 0;
        }

        p.x = Math.max(24, Math.min(worldSize.width - PLAYER_SIZE - 24, p.x + p.vx * dt));
        p.y = Math.max(24, Math.min(worldSize.height - PLAYER_SIZE - 24, p.y + p.vy * dt));

        // Walk-through stands physics:
        // You can walk freely around/through stand aisles & fronts,
        // and IF IT IS YOUR STAND you can walk behind the counter;
        // non-owners are gently kept out of the behind-the-counter zone of other stands!
        let bumpedOtherCounter = false;
        for (const slot of slots) {
          const isMine = slot.stand?.ownerId === myProfile.id;
          if (isMine) continue; // Your stand: completely passable, walk behind freely!
          const b = getMarketStandBounds(slot.standIndex);
          // Block only the behind-the-counter zone + counter top edge of other players' stands
          const restrictedBackZone = {
            x: b.behindRect.x,
            y: b.behindRect.y,
            w: b.behindRect.w,
            h: b.behindRect.h + 18,
          };
          const pushed = resolveAxisBoxPush(
            p.x,
            p.y,
            PLAYER_SIZE,
            PLAYER_SIZE,
            restrictedBackZone
          );
          if (pushed.pushed) {
            p.x = pushed.x;
            p.y = pushed.y;
            if (slot.stand) bumpedOtherCounter = true;
          }
        }

        if (bumpedOtherCounter && now - lastBlockedToastRef.current > 2200) {
          lastBlockedToastRef.current = now;
          setBlockedHint('Only the owner can walk behind that stand counter.');
          window.setTimeout(() => {
            setBlockedHint((cur) =>
              cur === 'Only the owner can walk behind that stand counter.' ? null : cur
            );
          }, 2000);
        }
      } else {
        p.vx = 0;
        p.vy = 0;
      }

      // Send live position over WebSocket
      if (now - lastWsSendRef.current > 55) {
        lastWsSendRef.current = now;
        const equippedIds = walletRef.current.equippedPetIds
          .map((instId) => walletRef.current.ownedPets.find((o) => o.instanceId === instId)?.petId)
          .filter((id): id is string => Boolean(id));
        wsClientRef.current?.sendPosition({
          x: Math.round(p.x),
          y: Math.round(p.y),
          vx: Math.round(p.vx),
          vy: Math.round(p.vy),
          faceRight: p.faceRight,
          standIndex: myStandRef.current?.standIndex ?? 0,
          equippedPetIds: equippedIds,
        });
      }

      // Detect nearby stand or 75% buyback counter
      const pcx = p.x + PLAYER_SIZE / 2;
      const pcy = p.y + PLAYER_SIZE / 2;
      let nextNearby:
        | { kind: 'stand'; stand: MarketStand; isBehindOwn: boolean }
        | { kind: 'buyback' }
        | null = null;

      if (
        pcx >= BUYBACK_BOOTH_RECT.x - 28 &&
        pcx <= BUYBACK_BOOTH_RECT.x + BUYBACK_BOOTH_RECT.w + 28 &&
        pcy >= BUYBACK_BOOTH_RECT.y - 24 &&
        pcy <= BUYBACK_BOOTH_RECT.y + BUYBACK_BOOTH_RECT.h + 44
      ) {
        nextNearby = { kind: 'buyback' };
      } else {
        let bestDist = Infinity;
        for (const s of standsRef.current) {
          const b = getMarketStandBounds(s.standIndex);
          const inStandZone =
            pcx >= b.x - 22 &&
            pcx <= b.x + b.w + 22 &&
            pcy >= b.y - 22 &&
            pcy <= b.y + b.h + 36;
          if (!inStandZone) continue;
          const dist = Math.hypot(pcx - (b.x + b.w / 2), pcy - (b.y + b.h / 2));
          if (dist < bestDist) {
            bestDist = dist;
            const isBehindOwn =
              s.ownerId === myProfile.id &&
              pcx >= b.behindRect.x - 6 &&
              pcx <= b.behindRect.x + b.behindRect.w + 6 &&
              pcy >= b.behindRect.y - 6 &&
              pcy <= b.behindRect.y + b.behindRect.h + 14;
            nextNearby = { kind: 'stand', stand: s, isBehindOwn };
          }
        }
      }

      setNearbyTarget((prev) => {
        const prevKey =
          prev?.kind === 'buyback'
            ? 'buyback'
            : prev?.kind === 'stand'
            ? `${prev.stand.ownerId}:${prev.isBehindOwn}:${prev.stand.listings.length}`
            : 'none';
        const nextKey =
          nextNearby?.kind === 'buyback'
            ? 'buyback'
            : nextNearby?.kind === 'stand'
            ? `${nextNearby.stand.ownerId}:${nextNearby.isBehindOwn}:${nextNearby.stand.listings.length}`
            : 'none';
        return prevKey === nextKey ? prev : nextNearby;
      });

      // Smooth Camera Tracking
      const targetCamX = Math.max(
        0,
        Math.min(Math.max(0, worldSize.width - viewW), pcx - viewW / 2)
      );
      const targetCamY = Math.max(
        0,
        Math.min(Math.max(0, worldSize.height - viewH), pcy - viewH / 2)
      );
      const offsetX = viewW > worldSize.width ? -(viewW - worldSize.width) / 2 : targetCamX;
      const offsetY = viewH > worldSize.height ? -(viewH - worldSize.height) / 2 : targetCamY;
      cameraRef.current.x += (offsetX - cameraRef.current.x) * Math.min(1, dt * 10);
      cameraRef.current.y += (offsetY - cameraRef.current.y) * Math.min(1, dt * 10);

      // 2. Render 2D Blurred-Glass Market World
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      const isDark = document.documentElement.classList.contains('dark');
      ctx.translate(-cameraRef.current.x, -cameraRef.current.y);

      // Plaza floor slab with frosted grid tiles
      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.36)' : 'rgba(255, 255, 255, 0.28)';
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(16, 16, worldSize.width - 32, worldSize.height - 32, 32);
      ctx.fill();
      ctx.stroke();

      // Soft plaza cobblestone/glass floor grid
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      for (let gx = 80; gx < worldSize.width - 40; gx += 80) {
        ctx.beginPath();
        ctx.moveTo(gx, 24);
        ctx.lineTo(gx, worldSize.height - 24);
        ctx.stroke();
      }
      for (let gy = 80; gy < worldSize.height - 40; gy += 80) {
        ctx.beginPath();
        ctx.moveTo(24, gy);
        ctx.lineTo(worldSize.width - 24, gy);
        ctx.stroke();
      }

      // Draw Central 75% Coin Buyback Counter Booth
      {
        const bx = BUYBACK_BOOTH_RECT.x;
        const by = BUYBACK_BOOTH_RECT.y;
        const bw = BUYBACK_BOOTH_RECT.w;
        const bh = BUYBACK_BOOTH_RECT.h;

        ctx.fillStyle = isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(254, 243, 199, 0.45)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 22);
        ctx.fill();
        ctx.stroke();

        // Glass awning header
        ctx.fillStyle = 'rgba(245, 158, 11, 0.42)';
        ctx.beginPath();
        ctx.roundRect(bx + 10, by + 8, bw - 20, 32, 12);
        ctx.fill();

        ctx.fillStyle = isDark ? '#fef3c7' : '#78350f';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('75% COIN BUYBACK COUNTER', bx + bw / 2, by + 29);

        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.85)' : 'rgba(30,41,59,0.85)';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillText('Sell any pet back for 75% of its egg coin value', bx + bw / 2, by + 64);
        ctx.fillStyle = isDark ? 'rgba(253, 224, 71, 0.9)' : '#b45309';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillText('Walk up & press E or Click to Sell', bx + bw / 2, by + 86);
      }

      // Draw Every Stand in the Shared Plaza
      for (const slot of slots) {
        const b = getMarketStandBounds(slot.standIndex);
        const stand = slot.stand;
        const isMine = stand?.ownerId === myProfile.id;
        const isOccupied = Boolean(stand);

        // Soft glass ground mat under stand
        ctx.fillStyle = isMine
          ? 'rgba(99, 102, 241, 0.18)'
          : isOccupied
          ? isDark
            ? 'rgba(255, 255, 255, 0.08)'
            : 'rgba(255, 255, 255, 0.36)'
          : isDark
          ? 'rgba(255, 255, 255, 0.03)'
          : 'rgba(255, 255, 255, 0.16)';
        ctx.strokeStyle = isMine
          ? 'rgba(129, 140, 248, 0.9)'
          : isOccupied
          ? isDark
            ? 'rgba(255, 255, 255, 0.28)'
            : 'rgba(255, 255, 255, 0.8)'
          : isDark
          ? 'rgba(255, 255, 255, 0.1)'
          : 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = isMine ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 22);
        ctx.fill();
        ctx.stroke();

        // Behind-the-counter booth rug (walkable ONLY for your own stand!)
        ctx.fillStyle = isMine
          ? 'rgba(52, 211, 153, 0.18)'
          : isDark
          ? 'rgba(15, 23, 42, 0.32)'
          : 'rgba(148, 163, 184, 0.18)';
        ctx.beginPath();
        ctx.roundRect(
          b.behindRect.x,
          b.behindRect.y + 18,
          b.behindRect.w,
          b.behindRect.h - 18,
          12
        );
        ctx.fill();

        // Top Awning Signboard
        const awningColor = isMine
          ? 'rgba(99, 102, 241, 0.55)'
          : isOccupied
          ? 'rgba(14, 165, 233, 0.42)'
          : 'rgba(148, 163, 184, 0.25)';
        ctx.fillStyle = awningColor;
        ctx.beginPath();
        ctx.roundRect(b.x + 10, b.y + 8, b.w - 20, 30, 12);
        ctx.fill();

        // Stripes along awning edge for classic market stand feel
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        for (let sx = b.x + 20; sx < b.x + b.w - 24; sx += 24) {
          ctx.fillRect(sx, b.y + 8, 10, 30);
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const titleLabel = stand
          ? isMine
            ? `YOUR STAND #${slot.standIndex + 1}`
            : `${stand.ownerName}'s Stand #${slot.standIndex + 1}`
          : `Open Stand #${slot.standIndex + 1}`;
        ctx.fillText(titleLabel, b.x + b.w / 2, b.y + 27);

        // Owner status hint inside behind-the-counter zone
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.fillStyle = isMine
          ? isDark
            ? 'rgba(167, 243, 208, 0.95)'
            : '#065f46'
          : isDark
          ? 'rgba(203, 213, 225, 0.65)'
          : 'rgba(51, 65, 85, 0.65)';
        ctx.fillText(
          isMine ? 'Walk behind here' : isOccupied ? 'Seller area' : 'Unclaimed slot',
          b.x + b.w / 2,
          b.behindRect.y + 42
        );

        // Frosted Glass Display Counter Bar
        ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.68)';
        ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(b.counterRect.x, b.counterRect.y, b.counterRect.w, b.counterRect.h, 10);
        ctx.fill();
        ctx.stroke();

        // Render up to 3 featured listed pets sitting directly on the counter!
        const listings = stand?.listings || [];
        if (listings.length > 0) {
          const shown = listings.slice(0, 3);
          const spacing = b.counterRect.w / (shown.length + 1);
          shown.forEach((listing, idx) => {
            const petX = b.counterRect.x + spacing * (idx + 1);
            const petY = b.counterRect.y + 12;
            drawPetOnCanvas(ctx, listing.petId, petX, petY, 30, 'right', tSec + idx * 0.7, 0);

            // Tiny glass price tag beneath pet
            ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.88)';
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(petX - 24, petY + 15, 48, 15, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = isDark ? '#fde68a' : '#92400e';
            ctx.font = '800 9px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${listing.price}c`, petX, petY + 26);
          });
        } else {
          ctx.fillStyle = isDark ? 'rgba(226, 232, 240, 0.7)' : 'rgba(51, 65, 85, 0.7)';
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            isMine ? 'No pets listed yet — click to stock' : isOccupied ? 'Empty stand' : 'Available stand',
            b.x + b.w / 2,
            b.counterRect.y + 20
          );
        }

        // Front browsing zone footer label
        if (listings.length > 0) {
          ctx.fillStyle = isDark ? 'rgba(241, 245, 249, 0.9)' : '#0f172a';
          ctx.font = '800 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${listings.length} pet${listings.length === 1 ? '' : 's'} for sale`,
            b.x + b.w / 2,
            b.frontRect.y + 38
          );
        }
      }

      // Draw Other Players Currently Walking in the Shared Market
      const allPeers = Object.values(peersRef.current);
      for (const peer of allPeers) {
        // Draw peer's equipped pets softly following beside them
        peer.equippedPetIds.forEach((petId, idx) => {
          const offsetPx = (peer.faceRight ? -24 : 24) * (idx + 1);
          const bob = Math.sin(tSec * 4 + idx) * 3;
          drawPetOnCanvas(
            ctx,
            petId,
            peer.x + PLAYER_SIZE / 2 + offsetPx,
            peer.y + PLAYER_SIZE / 2 + bob,
            24,
            peer.faceRight ? 'right' : 'left',
            tSec + idx,
            0
          );
        });

        drawCharacterAvatar(
          ctx,
          peer.x,
          peer.y,
          PLAYER_SIZE,
          PLAYER_SIZE,
          peer.faceRight ? 'right' : 'left',
          1,
          1,
          peer.avatar,
          peer.name,
          false,
          1,
          true
        );
      }

      // Draw Local Player + Equipped Pets
      {
        const myEquippedPetIds = walletRef.current.equippedPetIds
          .map((instId) => walletRef.current.ownedPets.find((o) => o.instanceId === instId)?.petId)
          .filter((id): id is string => Boolean(id));

        myEquippedPetIds.forEach((petId, idx) => {
          const offsetPx = (p.faceRight ? -24 : 24) * (idx + 1);
          const bob = Math.sin(tSec * 4.5 + idx) * 3;
          drawPetOnCanvas(
            ctx,
            petId,
            p.x + PLAYER_SIZE / 2 + offsetPx,
            p.y + PLAYER_SIZE / 2 + bob,
            24,
            p.faceRight ? 'right' : 'left',
            tSec + idx,
            0
          );
        });

        const moving = Math.abs(p.vx) > 2 || Math.abs(p.vy) > 2;
        const squashX = moving ? 1 + Math.sin(tSec * 14) * 0.05 : 1;
        const squashY = moving ? 1 - Math.sin(tSec * 14) * 0.05 : 1;
        drawCharacterAvatar(
          ctx,
          p.x,
          p.y,
          PLAYER_SIZE,
          PLAYER_SIZE,
          p.faceRight ? 'right' : 'left',
          squashX,
          squashY,
          avatar,
          avatar.name || 'You',
          false,
          1,
          true
        );
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [avatar, myProfile.id]);

  // Handle clicking on a stand or buyback booth directly on the 2D canvas
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeModal) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const worldX = e.clientX - rect.left + cameraRef.current.x;
    const worldY = e.clientY - rect.top + cameraRef.current.y;

    if (
      worldX >= BUYBACK_BOOTH_RECT.x &&
      worldX <= BUYBACK_BOOTH_RECT.x + BUYBACK_BOOTH_RECT.w &&
      worldY >= BUYBACK_BOOTH_RECT.y &&
      worldY <= BUYBACK_BOOTH_RECT.y + BUYBACK_BOOTH_RECT.h
    ) {
      sounds.playClick();
      setActiveModal({ kind: 'buyback' });
      return;
    }

    for (const stand of stands) {
      const b = getMarketStandBounds(stand.standIndex);
      if (worldX >= b.x && worldX <= b.x + b.w && worldY >= b.y && worldY <= b.y + b.h) {
        sounds.playClick();
        if (stand.ownerId === myProfile.id) {
          setActiveModal({ kind: 'my_stand' });
        } else {
          setActiveModal({ kind: 'browse_stand', ownerId: stand.ownerId });
        }
        return;
      }
    }
  };

  const handleListPet = async (instanceId: string, petId: string) => {
    const def = getPetById(petId);
    const egg = def ? getEggById(def.eggId) : undefined;
    const fallbackPrice = egg ? Math.max(10, egg.cost) : 50;
    const rawStr = (priceInputs[instanceId] ?? String(fallbackPrice)).trim();
    const numeric = Math.floor(Number(rawStr));
    if (!Number.isFinite(numeric) || numeric < 1) {
      setNotice({ ok: false, text: 'Enter a price of at least 1 Coin.' });
      return;
    }

    setBusyKey(`list:${instanceId}`);
    setNotice(null);
    const res = await listPetOnMyStand(instanceId, numeric, avatar);
    setBusyKey(null);
    setWallet(getPetWallet());
    if (!res.ok) {
      sounds.playSpikeDeath();
      setNotice({ ok: false, text: res.error || 'Failed to put pet on stand.' });
      return;
    }
    sounds.playVictory();
    setNotice({
      ok: true,
      text: `Listed ${def?.name || 'Pet'} on your stand for ${numeric.toLocaleString()} Coins!`,
    });
  };

  const handleUnlistPet = async (listing: MarketPetListing) => {
    setBusyKey(`unlist:${listing.listingId}`);
    setNotice(null);
    const res = await unlistPetFromMyStand(listing.listingId);
    setBusyKey(null);
    setWallet(getPetWallet());
    if (!res.ok) {
      sounds.playSpikeDeath();
      setNotice({ ok: false, text: res.error || 'Could not remove pet from stand.' });
      return;
    }
    const def = getPetById(listing.petId);
    sounds.playClick();
    setNotice({
      ok: true,
      text: `Returned ${def?.name || 'Pet'} to your pet storage.`,
    });
  };

  const handleBuyPet = async (stand: MarketStand, listing: MarketPetListing) => {
    setBusyKey(`buy:${listing.listingId}`);
    setNotice(null);
    const res = await buyPetFromStand(stand.ownerId, listing.listingId);
    setBusyKey(null);
    setWallet(getPetWallet());
    if (!res.ok) {
      sounds.playSpikeDeath();
      setNotice({ ok: false, text: res.error || 'Purchase failed.' });
      return;
    }
    sounds.playVictory();
    wsClientRef.current?.notifySale(
      stand.ownerId,
      avatar.name || myProfile.name || 'Buyer',
      res.petName || 'Pet',
      res.price || listing.price
    );
    setNotice({
      ok: true,
      text: `Bought ${res.petName} from ${res.sellerName} for ${(res.price || listing.price).toLocaleString()} Coins!`,
    });
  };

  const handleQuickSell75 = async (instanceId: string) => {
    if (confirmQuickSellId !== instanceId) {
      sounds.playClick();
      setConfirmQuickSellId(instanceId);
      return;
    }
    setBusyKey(`sell75:${instanceId}`);
    setConfirmQuickSellId(null);
    const res = sellPetForRefund(instanceId);
    setWallet(res.wallet);
    if (!res.ok) {
      setBusyKey(null);
      sounds.playSpikeDeath();
      setNotice({ ok: false, text: res.error || 'Could not sell pet.' });
      return;
    }
    sounds.playVictory();
    if (res.cloudSyncPromise) {
      await res.cloudSyncPromise;
    }
    setBusyKey(null);
    setNotice({
      ok: true,
      text: `Sold ${res.petName} for +${res.refundCoins.toLocaleString()} Coins (75% refund)!`,
    });
  };

  const activeBrowseStand = useMemo(() => {
    if (activeModal?.kind !== 'browse_stand') return null;
    return stands.find((s) => s.ownerId === activeModal.ownerId) || null;
  }, [activeModal, stands]);

  const onlineTraderCount = Object.keys(peersMap).length + 1;
  const activeListingsCount = stands.reduce((acc, s) => acc + s.listings.length, 0);

  return (
    <div className="relative w-full h-screen overflow-hidden text-slate-900 dark:text-white select-none">
      <GlobalSeasonalBackdrop />

      {/* Full-Screen 2D Interactive Market Canvas */}
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="absolute inset-0 w-full h-full cursor-pointer"
      />

      {/* Top Blurred Transparent Glass HUD */}
      <header className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onBack();
            }}
            className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/45 hover:bg-white/65 dark:bg-slate-900/50 dark:hover:bg-slate-900/70 border border-white/75 dark:border-white/20 text-xs font-black flex items-center gap-1.5 shadow-lg transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-lg flex items-center gap-2">
            <Store className="w-4 h-4 text-amber-600 dark:text-amber-300" />
            <span className="text-xs font-black">Pet Market</span>
            <span className="px-2 py-0.5 rounded-lg bg-indigo-500/20 border border-indigo-400/45 text-[10px] font-black text-indigo-800 dark:text-indigo-200">
              {onlineTraderCount} Online{wsConnected ? '' : ' · Syncing'}
            </span>
            <span className="hidden sm:inline text-[11px] font-bold opacity-75">
              · {activeListingsCount} Listed
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-amber-500/25 border border-amber-400/55 text-amber-950 dark:text-amber-200 text-xs font-black flex items-center gap-1.5 shadow-lg">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-mono tabular-nums">{wallet.coins.toLocaleString()} Coins</span>
          </div>

          <button
            type="button"
            onClick={() => {
              warpToMyStand();
              setActiveModal({ kind: 'my_stand' });
            }}
            className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-indigo-500/35 hover:bg-indigo-500/50 border border-indigo-300/70 text-xs font-black text-indigo-950 dark:text-white flex items-center gap-1.5 shadow-lg transition cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>My Stand #{(myStand?.standIndex ?? 0) + 1}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveModal({ kind: 'buyback' });
            }}
            className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/60 text-xs font-black text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5 shadow-lg transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Sell for 75%</span>
          </button>
        </div>
      </header>

      {/* Center Notice Toast */}
      {(notice || blockedHint) && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-md w-[92%] pointer-events-auto">
          <div
            className={`px-4 py-2.5 rounded-2xl backdrop-blur-2xl border shadow-xl text-xs font-bold flex items-center justify-between gap-2 ${
              blockedHint
                ? 'bg-amber-500/25 border-amber-400/60 text-amber-950 dark:text-amber-100'
                : notice?.ok
                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-950 dark:text-emerald-100'
                : 'bg-rose-500/25 border-rose-400/60 text-rose-950 dark:text-rose-100'
            }`}
          >
            <span>{blockedHint || notice?.text}</span>
            {notice && !blockedHint && (
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {!notice && !blockedHint && isValidCubeSkinDataUrl(avatar.customSkinImg) && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 max-w-md w-[92%] pointer-events-none">
          <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-amber-500/20 border border-amber-400/50 shadow-xl text-[11px] font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
            <span>Custom cube skin is hidden in Pet Market multiplayer — showing your Cube Color instead.</span>
          </div>
        </div>
      )}

      {/* Nearby Stand / Buyback Context Prompt */}
      {nearbyTarget && !activeModal && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={handleInteract}
            className="px-5 py-3 rounded-2xl backdrop-blur-2xl bg-white/55 hover:bg-white/75 dark:bg-slate-900/65 dark:hover:bg-slate-900/80 border border-white/80 dark:border-white/25 shadow-2xl flex items-center gap-3 cursor-pointer transition"
          >
            {nearbyTarget.kind === 'buyback' ? (
              <>
                <Coins className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-black">
                  Open 75% Coin Buyback Counter [E]
                </span>
              </>
            ) : nearbyTarget.stand.ownerId === myProfile.id ? (
              <>
                <Store className="w-4 h-4 text-indigo-500" />
                <span className="text-xs font-black">
                  {nearbyTarget.isBehindOwn
                    ? 'Behind Your Stand · Manage Listings [E]'
                    : 'Manage Your Stand [E]'}
                </span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4 text-sky-500" />
                <span className="text-xs font-black">
                  Browse {nearbyTarget.stand.ownerName}&apos;s Stand ({nearbyTarget.stand.listings.length} pets) [E]
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Bottom Left Controls Legend & Mobile D-Pad */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-col gap-2 pointer-events-none">
        <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-2xl backdrop-blur-2xl bg-white/40 dark:bg-slate-900/45 border border-white/70 dark:border-white/20 text-[11px] font-bold shadow-lg">
          <span>Move: WASD / Arrows · Open Stand: Walk close + E or Click stand · Walk behind your own stand anytime</span>
        </div>

        {/* Touch D-Pad for mobile / tablet */}
        <div className="md:hidden pointer-events-auto grid grid-cols-3 gap-1 w-28 p-1.5 rounded-2xl backdrop-blur-2xl bg-white/40 dark:bg-slate-900/50 border border-white/70 dark:border-white/20 shadow-lg">
          <div />
          <button
            type="button"
            onPointerDown={() => (touchDirRef.current = { dx: 0, dy: -1 })}
            onPointerUp={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            className="p-2 rounded-xl bg-white/45 dark:bg-white/10 flex items-center justify-center"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (touchDirRef.current = { dx: -1, dy: 0 })}
            onPointerUp={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            className="p-2 rounded-xl bg-white/45 dark:bg-white/10 flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => (touchDirRef.current = { dx: 0, dy: 1 })}
            onPointerUp={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            className="p-2 rounded-xl bg-white/45 dark:bg-white/10 flex items-center justify-center"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => (touchDirRef.current = { dx: 1, dy: 0 })}
            onPointerUp={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            onPointerLeave={() => (touchDirRef.current = { dx: 0, dy: 0 })}
            className="p-2 rounded-xl bg-white/45 dark:bg-white/10 flex items-center justify-center"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Stand Directory Pill (Bottom Right) */}
      <div className="hidden lg:flex absolute bottom-4 right-4 z-20 items-center gap-2 px-3 py-2 rounded-2xl backdrop-blur-2xl bg-white/40 dark:bg-slate-900/45 border border-white/70 dark:border-white/20 text-[11px] font-bold shadow-lg">
        <Users className="w-3.5 h-3.5 text-sky-500" />
        <span>Single Shared Global Market · {stands.length} Assigned Stands</span>
      </div>

      {/* MODAL 1: MY ASSIGNED STAND MANAGEMENT */}
      {activeModal?.kind === 'my_stand' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl backdrop-blur-2xl bg-white/65 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/60 dark:border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-2xl backdrop-blur-md bg-indigo-500/25 border border-indigo-400/50 text-indigo-700 dark:text-indigo-200">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black">
                    Your Stand #{(myStand?.standIndex ?? 0) + 1}
                  </h2>
                  <p className="text-xs opacity-75">
                    Set custom coin prices for any pet, or sell pets back for 75% coins
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-2 rounded-2xl backdrop-blur-md bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-6">
              {/* Currently Listed Pets */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black flex items-center gap-2">
                    <Tag className="w-4 h-4 text-amber-500" />
                    <span>Pets For Sale on Your Stand ({myStand?.listings.length || 0})</span>
                  </h3>
                </div>

                {!myStand || myStand.listings.length === 0 ? (
                  <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 text-center text-xs font-bold opacity-80">
                    Nothing listed on your stand yet. Pick any pet from your storage below and set a coin price!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {myStand.listings.map((listing) => {
                      const def = getPetById(listing.petId);
                      if (!def) return null;
                      const busy = busyKey === `unlist:${listing.listingId}`;
                      return (
                        <div
                          key={listing.listingId}
                          className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20">
                              <PetVisual petId={def.id} size={44} animate={true} />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-black truncate">{def.name}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-md border text-[9px] font-black ${
                                    RARITY_BADGE_STYLES[def.rarityLabel]
                                  }`}
                                >
                                  {def.rarityLabel}
                                </span>
                              </div>
                              <div className="text-xs font-black text-amber-700 dark:text-amber-300 flex items-center gap-1">
                                <Coins className="w-3.5 h-3.5" />
                                <span>{listing.price.toLocaleString()} Coins</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUnlistPet(listing)}
                            className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-xs font-black text-rose-900 dark:text-rose-200 cursor-pointer disabled:opacity-50"
                          >
                            {busy ? 'Removing...' : 'Take Down'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Put Owned Pets Up For Sale */}
              <section className="space-y-3">
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Package className="w-4 h-4 text-indigo-500" />
                  <span>Your Pet Storage ({wallet.ownedPets.length})</span>
                </h3>

                {wallet.ownedPets.length === 0 ? (
                  <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 text-center text-xs font-bold opacity-80">
                    No pets left in your storage to list.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {wallet.ownedPets.map((inst) => {
                      const def = getPetById(inst.petId);
                      if (!def) return null;
                      const egg = getEggById(def.eggId);
                      const defaultSuggested = egg ? Math.max(10, egg.cost) : 50;
                      const priceStr = priceInputs[inst.instanceId] ?? String(defaultSuggested);
                      const refundVal = getPetSellBackValue(def.id);
                      const listingBusy = busyKey === `list:${inst.instanceId}`;
                      const sellBusy = busyKey === `sell75:${inst.instanceId}`;
                      const confirmingSell = confirmQuickSellId === inst.instanceId;

                      return (
                        <div
                          key={inst.instanceId}
                          className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 space-y-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-1.5 rounded-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                              <PetVisual petId={def.id} size={46} animate={true} />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black truncate">{def.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${
                                    RARITY_BADGE_STYLES[def.rarityLabel]
                                  }`}
                                >
                                  {def.rarityLabel}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-bold opacity-80">
                                <span className="inline-flex items-center gap-1">
                                  <Sword className="w-3 h-3 text-rose-500" />
                                  STR {def.strength}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Heart className="w-3 h-3 text-emerald-500" />
                                  HP {def.maxHp}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/50 dark:border-white/10">
                            <div className="flex items-center gap-1.5 flex-1 min-w-[140px]">
                              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <input
                                type="number"
                                min={1}
                                max={999999999}
                                value={priceStr}
                                onChange={(e) =>
                                  setPriceInputs((prev) => ({
                                    ...prev,
                                    [inst.instanceId]: e.target.value,
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/75 dark:bg-slate-950/55 border border-white/85 dark:border-white/20 text-xs font-black focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                placeholder="Price"
                              />
                            </div>

                            <button
                              type="button"
                              disabled={listingBusy || sellBusy}
                              onClick={() => handleListPet(inst.instanceId, inst.petId)}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-50"
                            >
                              {listingBusy ? 'Listing...' : 'List at Stand'}
                            </button>

                            <button
                              type="button"
                              disabled={listingBusy || sellBusy}
                              onClick={() => handleQuickSell75(inst.instanceId)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer disabled:opacity-50 transition ${
                                confirmingSell
                                  ? 'bg-amber-500 text-white border-amber-300'
                                  : 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/55 text-amber-900 dark:text-amber-200'
                              }`}
                            >
                              {sellBusy
                                ? 'Selling...'
                                : confirmingSell
                                ? `Confirm +${refundVal}c`
                                : `75% Sell (+${refundVal}c)`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: BROWSE ANOTHER PLAYER'S STAND */}
      {activeModal?.kind === 'browse_stand' && activeBrowseStand && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md">
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-3xl backdrop-blur-2xl bg-white/65 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/60 dark:border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AvatarRenderer avatar={activeBrowseStand.ownerAvatar} size={42} />
                <div>
                  <h2 className="text-base font-black">
                    {activeBrowseStand.ownerName}&apos;s Stand #{activeBrowseStand.standIndex + 1}
                  </h2>
                  <p className="text-xs opacity-75">
                    {activeBrowseStand.listings.length} pet
                    {activeBrowseStand.listings.length === 1 ? '' : 's'} available to buy
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-2 rounded-2xl backdrop-blur-md bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              {activeBrowseStand.listings.length === 0 ? (
                <div className="p-10 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 text-center text-sm font-bold opacity-80">
                  This stand has no pets for sale right now. Check back later!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeBrowseStand.listings.map((listing) => {
                    const def = getPetById(listing.petId);
                    if (!def) return null;
                    const canAfford = wallet.coins >= listing.price;
                    const busy = busyKey === `buy:${listing.listingId}`;
                    return (
                      <div
                        key={listing.listingId}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 flex flex-col justify-between gap-3 shadow-md"
                      >
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                            <PetVisual petId={def.id} size={54} animate={true} />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-black truncate">{def.name}</h3>
                              <span
                                className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${
                                  RARITY_BADGE_STYLES[def.rarityLabel]
                                }`}
                              >
                                {def.rarityLabel}
                              </span>
                            </div>
                            <p className="text-[11px] opacity-80 line-clamp-2">{def.description}</p>
                            <div className="flex items-center gap-3 pt-1 text-[11px] font-bold">
                              <span className="inline-flex items-center gap-1">
                                <Sword className="w-3 h-3 text-rose-500" />
                                STR {def.strength}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Heart className="w-3 h-3 text-emerald-500" />
                                HP {def.maxHp}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/50 dark:border-white/10">
                          <div className="text-sm font-black text-amber-700 dark:text-amber-300 flex items-center gap-1">
                            <Coins className="w-4 h-4 text-amber-500" />
                            <span>{listing.price.toLocaleString()}</span>
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford || busy}
                            onClick={() => handleBuyPet(activeBrowseStand, listing)}
                            className={`px-4 py-2 rounded-xl text-xs font-black shadow-sm transition ${
                              canAfford
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                                : 'bg-white/40 dark:bg-white/10 border border-white/60 dark:border-white/15 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            {busy
                              ? 'Buying...'
                              : canAfford
                              ? 'Buy Pet'
                              : `Need ${(listing.price - wallet.coins).toLocaleString()} more`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: 75% COIN BUYBACK COUNTER */}
      {activeModal?.kind === 'buyback' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md">
          <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-3xl backdrop-blur-2xl bg-white/65 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/60 dark:border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-2xl backdrop-blur-md bg-amber-500/25 border border-amber-400/50 text-amber-700 dark:text-amber-200">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black">75% Coin Buyback Counter</h2>
                  <p className="text-xs opacity-75">
                    Instantly sell any pet back for 75% of its egg coin cost
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmQuickSellId(null);
                  setActiveModal(null);
                }}
                className="p-2 rounded-2xl backdrop-blur-md bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              {wallet.ownedPets.length === 0 ? (
                <div className="p-10 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 text-center text-sm font-bold opacity-80">
                  You have no pets in your storage to sell.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {wallet.ownedPets.map((inst) => {
                    const def = getPetById(inst.petId);
                    if (!def) return null;
                    const egg = getEggById(def.eggId);
                    const refundVal = getPetSellBackValue(def.id);
                    const sellBusy = busyKey === `sell75:${inst.instanceId}`;
                    const confirmingSell = confirmQuickSellId === inst.instanceId;

                    return (
                      <div
                        key={inst.instanceId}
                        className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-1.5 rounded-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 shrink-0">
                            <PetVisual petId={def.id} size={46} animate={true} />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-black truncate">{def.name}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded-md border text-[9px] font-black ${
                                  RARITY_BADGE_STYLES[def.rarityLabel]
                                }`}
                              >
                                {def.rarityLabel}
                              </span>
                            </div>
                            <div className="text-[11px] font-bold opacity-75">
                              {egg ? `${egg.name} (${egg.cost}c)` : 'Pet'} · 75% back
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={sellBusy}
                          onClick={() => handleQuickSell75(inst.instanceId)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-black border shrink-0 cursor-pointer transition ${
                            confirmingSell
                              ? 'bg-emerald-600 text-white border-emerald-300 shadow-md'
                              : 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/60 text-amber-950 dark:text-amber-200'
                          }`}
                        >
                          {sellBusy ? (
                            'Selling...'
                          ) : confirmingSell ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              Confirm +{refundVal}c
                            </span>
                          ) : (
                            `Sell +${refundVal}c`
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
