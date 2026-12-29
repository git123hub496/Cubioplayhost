import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  Cloud,
  Coins,
  Gift,
  Lock,
  PawPrint,
  Sparkles,
  X,
} from 'lucide-react';
import {
  claimCubiofestDay,
  CUBIOFEST_DAYS,
  CubiofestDayGift,
  getCubiofestStatus,
  isCubiofestDayUnlocked,
  syncCubiofestClaimsFromCloud,
} from '../services/cubiofestService';
import { getPetById } from '../services/petCatalog';
import { sounds } from '../services/sound';

interface CubiofestModalProps {
  onClose: () => void;
}

type UnwrapPhase = 'idle' | 'shaking' | 'pop' | 'opened';

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  alpha: number;
}

const MYSTERY_BOX_COLOR = '#6b21a8';
const MYSTERY_RIBBON_COLOR = '#facc15';
const MYSTERY_GLOW_COLOR = '#c084fc';

export const CubiofestModal: React.FC<CubiofestModalProps> = ({ onClose }) => {
  const [status, setStatus] = useState(() => getCubiofestStatus());
  const [syncingCloud, setSyncingCloud] = useState(false);

  const initialDay = useMemo(() => {
    if (status.isActiveWindow && status.currentEventDay >= 1) {
      const firstUnclaimed = CUBIOFEST_DAYS.find(
        (d) => d.day <= status.currentEventDay && !status.claimedDays.includes(d.day)
      );
      if (firstUnclaimed) return firstUnclaimed.day;
      return Math.min(12, status.currentEventDay);
    }
    return 1;
  }, [status.isActiveWindow, status.currentEventDay, status.claimedDays]);

  const [selectedDay, setSelectedDay] = useState<number>(initialDay);
  const [phase, setPhase] = useState<UnwrapPhase>('idle');
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<ConfettiPiece[]>([]);

  useEffect(() => {
    const sync = () => setStatus(getCubiofestStatus());
    window.addEventListener('cag_cubiofest_update', sync);

    let active = true;
    setSyncingCloud(true);
    void syncCubiofestClaimsFromCloud().finally(() => {
      if (!active) return;
      setStatus(getCubiofestStatus());
      setSyncingCloud(false);
    });

    return () => {
      active = false;
      window.removeEventListener('cag_cubiofest_update', sync);
    };
  }, []);

  const currentGift: CubiofestDayGift = useMemo(
    () => CUBIOFEST_DAYS.find((d) => d.day === selectedDay) || CUBIOFEST_DAYS[0],
    [selectedDay]
  );

  const unlocked = isCubiofestDayUnlocked(currentGift.day);
  const alreadyClaimed = status.claimedDays.includes(currentGift.day);
  const isRevealed = alreadyClaimed && phase === 'opened';
  const petDef = isRevealed && currentGift.petId ? getPetById(currentGift.petId) : undefined;

  useEffect(() => {
    setClaimMessage(null);
    setPhase(status.claimedDays.includes(selectedDay) ? 'opened' : 'idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay]);

  useEffect(() => {
    if (alreadyClaimed && phase === 'idle') {
      setPhase('opened');
    }
  }, [alreadyClaimed, phase]);

  // Confetti particle animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const list = confettiRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16;
        p.vx *= 0.99;
        p.rot += p.vRot;
        p.alpha -= 0.008;
        if (p.alpha <= 0 || p.y > canvas.height + 24) {
          list.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
        ctx.restore();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const spawnBurst = (gift: CubiofestDayGift) => {
    const canvas = canvasRef.current;
    const cx = canvas ? canvas.width / 2 : 180;
    const cy = canvas ? canvas.height / 2 - 12 : 130;
    const colors = [
      gift.ribbonColor,
      gift.glowColor,
      '#facc15',
      '#c084fc',
      '#ffffff',
      '#fb7185',
    ];
    for (let i = 0; i < 64; i++) {
      const ang = (Math.PI * 2 * i) / 64 + (Math.random() - 0.5) * 0.25;
      const spd = 2.4 + Math.random() * 5.8;
      confettiRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.4,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.24,
        color: colors[i % colors.length],
        alpha: 1,
      });
    }
  };

  const handleOpenPresent = async () => {
    if (phase !== 'idle' || claiming || alreadyClaimed) return;
    if (!unlocked) {
      sounds.playClick();
      setClaimMessage(`Opens on ${currentGift.dateLabel} (Cubio Event: Oct 13 - Oct 25).`);
      return;
    }

    setClaimMessage(null);
    setClaiming(true);
    sounds.playClick();
    setPhase('shaking');

    window.setTimeout(() => {
      setPhase('pop');
      spawnBurst(currentGift);
      sounds.playCoin?.();
    }, 620);

    window.setTimeout(async () => {
      const res = await claimCubiofestDay(currentGift.day);
      setStatus(getCubiofestStatus());
      setClaiming(false);
      if (res.ok && res.gift) {
        setPhase('opened');
        sounds.playVictory?.();
        setClaimMessage(
          `Opened Day ${currentGift.day}: +${res.gift.coins} Coins${
            res.petName ? ` + ${res.petName}` : ''
          }${res.gift.cosmeticKey ? ` + ${res.gift.title}` : ''}${
            res.cloudSaved ? ' · Saved to cloud' : ''
          }`
        );
      } else {
        setPhase('idle');
        if (res.error) setClaimMessage(res.error);
      }
    }, 1020);
  };

  const countdownLabel = status.isActiveWindow
    ? `Day ${status.currentEventDay} of 12 Active (Oct 13 - Oct 25)`
    : status.isEventEnded
    ? `Closed until next Oct 13 · ${status.daysUntilStart} ${status.daysUntilStart === 1 ? 'day' : 'days'} away`
    : `Opens Oct 13 · ${status.daysUntilStart} ${status.daysUntilStart === 1 ? 'day' : 'days'} away`;

  const displayBoxColor = isRevealed ? currentGift.boxColor : MYSTERY_BOX_COLOR;
  const displayRibbonColor = isRevealed ? currentGift.ribbonColor : MYSTERY_RIBBON_COLOR;
  const displayGlowColor = isRevealed ? currentGift.glowColor : MYSTERY_GLOW_COLOR;

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 backdrop-blur-2xl bg-slate-950/70"
      onClick={onClose}
    >
      <style>{`
        @keyframes cubiofestShake {
          0%, 100% { transform: translate(0, 0) rotate(0deg) scale(1); }
          15% { transform: translate(-5px, -3px) rotate(-5deg) scale(1.03); }
          30% { transform: translate(5px, -4px) rotate(5deg) scale(1.05); }
          45% { transform: translate(-6px, 2px) rotate(-6deg) scale(1.06); }
          60% { transform: translate(6px, -3px) rotate(6deg) scale(1.08); }
          75% { transform: translate(-4px, -5px) rotate(-4deg) scale(1.1); }
          90% { transform: translate(3px, 1px) rotate(3deg) scale(1.12); }
        }
        @keyframes cubiofestLidFly {
          0% { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
          100% { transform: translateY(-68px) translateX(18px) rotate(18deg) scale(0.92); opacity: 0.15; }
        }
        @keyframes cubiofestFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
      `}</style>

      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-purple-950/75 border border-yellow-300/35 shadow-2xl text-white p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/20">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-yellow-400/25 border border-yellow-200/50 flex items-center justify-center shadow-lg">
              <Gift className="w-5 h-5 text-yellow-200" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black tracking-tight">12 Days of Cubiofest</h2>
                <span className="px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-yellow-400/20 border border-yellow-200/45 text-[11px] font-bold text-yellow-100">
                  Oct 13 - Oct 25
                </span>
              </div>
              <p className="text-xs text-white/85 flex items-center gap-1.5 mt-0.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{countdownLabel}</span>
              </p>
              <p className="text-[11px] text-purple-200 mt-0.5">
                This is a time when the Devs will add lots of things.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            aria-label="Close"
            className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/30 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-column layout: Mystery Gift Stage + Calendar Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Interactive Mystery Box Stage */}
          <div className="lg:col-span-6 rounded-3xl backdrop-blur-2xl bg-white/10 border border-white/25 p-5 flex flex-col items-center justify-between relative overflow-hidden min-h-[340px]">
            <canvas
              ref={canvasRef}
              width={420}
              height={320}
              className="pointer-events-none absolute inset-0 w-full h-full z-20"
            />

            <div className="w-full flex items-center justify-between gap-2 z-10">
              <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/15 border border-white/25 text-xs font-bold">
                Day {currentGift.day} · {currentGift.dateLabel}
              </span>
              <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-yellow-400/20 border border-yellow-200/40 text-xs font-bold text-yellow-100">
                {isRevealed ? currentGift.rarityLabel : 'Mystery'}
              </span>
            </div>

            {/* Interactive Gift Box */}
            <div className="relative flex flex-col items-center justify-center my-4 z-10 w-full">
              <div
                className="w-44 h-44 rounded-full blur-2xl opacity-45 transition-all duration-500 absolute"
                style={{
                  backgroundColor: displayGlowColor,
                  transform:
                    phase === 'opened'
                      ? 'scale(1.35)'
                      : phase === 'pop'
                      ? 'scale(1.5)'
                      : 'scale(0.95)',
                }}
              />

              {!isRevealed ? (
                <button
                  type="button"
                  onClick={handleOpenPresent}
                  disabled={claiming || phase !== 'idle'}
                  className="relative group cursor-pointer focus:outline-none my-2 disabled:cursor-default"
                  style={{
                    animation:
                      phase === 'shaking'
                        ? 'cubiofestShake 0.58s ease-in-out infinite'
                        : phase === 'idle' && unlocked
                        ? 'cubiofestFloat 3s ease-in-out infinite'
                        : undefined,
                  }}
                >
                  {/* Lid & Bow */}
                  <div
                    className="relative mx-auto transition-all duration-500"
                    style={
                      phase === 'pop'
                        ? { animation: 'cubiofestLidFly 0.45s ease-out forwards' }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-center -mb-1">
                      <div
                        className="w-8 h-5 rounded-full border-4 -mr-1.5 rotate-[-18deg]"
                        style={{
                          borderColor: displayRibbonColor,
                          backgroundColor: 'rgba(255,255,255,0.18)',
                        }}
                      />
                      <div
                        className="w-4 h-4 rounded-full z-10 shadow"
                        style={{ backgroundColor: displayRibbonColor }}
                      />
                      <div
                        className="w-8 h-5 rounded-full border-4 -ml-1.5 rotate-[18deg]"
                        style={{
                          borderColor: displayRibbonColor,
                          backgroundColor: 'rgba(255,255,255,0.18)',
                        }}
                      />
                    </div>
                    <div
                      className="w-36 h-8 rounded-2xl border border-white/60 shadow-xl relative overflow-hidden"
                      style={{ backgroundColor: displayBoxColor }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-b from-white/30 to-transparent" />
                      <div
                        className="w-6 h-full mx-auto opacity-95"
                        style={{ backgroundColor: displayRibbonColor }}
                      />
                    </div>
                  </div>

                  {/* Base Cube */}
                  <div
                    className="w-32 h-28 mx-auto -mt-1 rounded-b-2xl border border-white/55 shadow-2xl relative overflow-hidden flex items-center justify-center"
                    style={{ backgroundColor: displayBoxColor }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/35" />
                    <div
                      className="w-6 h-full absolute inset-y-0 left-1/2 -translate-x-1/2 opacity-95"
                      style={{ backgroundColor: displayRibbonColor }}
                    />
                    <div
                      className="h-5 w-full absolute inset-x-0 top-1/2 -translate-y-1/2 opacity-90"
                      style={{ backgroundColor: displayRibbonColor }}
                    />
                    <div className="relative z-10 w-10 h-10 rounded-xl backdrop-blur-md bg-black/35 border border-white/45 flex items-center justify-center shadow">
                      {unlocked ? (
                        <Sparkles className="w-5 h-5 text-yellow-200" />
                      ) : (
                        <Lock className="w-4 h-4 text-white/90" />
                      )}
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-bold text-white/85">
                    {unlocked ? 'Mystery Present — Tap to open' : 'Locked Mystery Present'}
                  </p>
                </button>
              ) : (
                <div className="relative w-full max-w-xs rounded-3xl backdrop-blur-2xl bg-white/20 border border-white/50 p-5 text-center space-y-3 shadow-2xl">
                  <div className="w-14 h-14 mx-auto rounded-2xl backdrop-blur-xl bg-white/25 border border-white/50 flex items-center justify-center shadow-lg">
                    {petDef ? (
                      <PawPrint className="w-7 h-7 text-white" />
                    ) : currentGift.cosmeticKey ? (
                      <Sparkles className="w-7 h-7 text-yellow-200" />
                    ) : (
                      <Coins className="w-7 h-7 text-yellow-200" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-black">{currentGift.title}</h3>
                    <p className="text-xs text-white/85 mt-0.5">{currentGift.subtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <span className="px-2.5 py-1 rounded-xl bg-amber-500/35 border border-amber-200/50 text-xs font-bold flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      <span>+{currentGift.coins} Coins</span>
                    </span>
                    {petDef && (
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-500/35 border border-emerald-200/50 text-xs font-bold flex items-center gap-1">
                        <PawPrint className="w-3.5 h-3.5" />
                        <span>{petDef.name}</span>
                      </span>
                    )}
                    {currentGift.cosmeticKey && (
                      <span className="px-2.5 py-1 rounded-xl bg-purple-400/30 border border-purple-200/55 text-xs font-bold">
                        {currentGift.cosmeticKind === 'hat' ? 'Hat Unlocked' : 'Trail Unlocked'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Action Footer */}
            <div className="w-full space-y-2 z-10">
              {claimMessage && (
                <div className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/15 border border-white/30 text-xs font-semibold text-center">
                  {claimMessage}
                </div>
              )}

              {!isRevealed ? (
                unlocked ? (
                  <button
                    type="button"
                    disabled={claiming || phase !== 'idle'}
                    onClick={handleOpenPresent}
                    className="w-full py-3 rounded-2xl backdrop-blur-xl bg-yellow-400 hover:bg-yellow-300 text-purple-950 border border-yellow-200 text-sm font-black shadow-lg transition cursor-pointer disabled:opacity-60"
                  >
                    {phase === 'shaking'
                      ? 'Unwrapping Ribbon...'
                      : phase === 'pop'
                      ? 'Opening Present...'
                      : `Open Day ${currentGift.day} Mystery Gift`}
                  </button>
                ) : (
                  <div className="w-full py-3 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/25 text-xs font-bold text-center text-white/80 flex items-center justify-center gap-2">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Opens on {currentGift.dateLabel} (Oct 13 - Oct 25)</span>
                  </div>
                )
              ) : (
                <div className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-emerald-500/25 border border-emerald-200/40 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Opened and saved to your account</span>
                </div>
              )}
            </div>
          </div>

          {/* 12 Days Grid */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                12 Mystery Gifts
              </span>
              <span className="text-xs text-white/80 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {syncingCloud ? 'Syncing...' : `${status.claimedDays.length} / 12 Opened`}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CUBIOFEST_DAYS.map((item) => {
                const isSelected = item.day === currentGift.day;
                const isUnlocked = isCubiofestDayUnlocked(item.day);
                const isClaimed = status.claimedDays.includes(item.day);
                return (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSelectedDay(item.day);
                    }}
                    className={`rounded-2xl backdrop-blur-xl p-3 text-left transition cursor-pointer border flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-white/30 border-yellow-200 shadow-lg'
                        : isClaimed
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-200/40'
                        : isUnlocked
                        ? 'bg-purple-500/35 hover:bg-purple-500/45 border-yellow-200/50'
                        : 'bg-white/10 hover:bg-white/20 border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black">Day {item.day}</span>
                      {isClaimed ? (
                        <span className="w-5 h-5 rounded-full bg-emerald-500/80 flex items-center justify-center">
                          <Check className="w-3 h-3 text-white" />
                        </span>
                      ) : isUnlocked ? (
                        <span className="w-5 h-5 rounded-full bg-yellow-400/90 flex items-center justify-center">
                          <Gift className="w-3 h-3 text-purple-950" />
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center">
                          <Lock className="w-3 h-3 text-white/80" />
                        </span>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-bold truncate">{item.dateLabel}</p>
                      <p className="text-[10px] text-white/75 truncate">
                        {isClaimed ? item.title : isUnlocked ? 'Mystery' : 'Locked'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
