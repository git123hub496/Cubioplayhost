import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  Coins,
  Gift,
  Lock,
  PawPrint,
  Snowflake,
  Sparkles,
  X,
} from 'lucide-react';
import {
  claimCubiofestDay,
  CUBIOFEST_DAYS,
  CubiofestDayGift,
  getCubiofestStatus,
  isCubiofestDayUnlocked,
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

export const CubiofestModal: React.FC<CubiofestModalProps> = ({ onClose }) => {
  const [status, setStatus] = useState(() => getCubiofestStatus());
  const initialDay = useMemo(() => {
    if (status.currentEventDay >= 1) {
      const firstUnclaimed = CUBIOFEST_DAYS.find(
        (d) => d.day <= status.currentEventDay && !status.claimedDays.includes(d.day)
      );
      if (firstUnclaimed) return firstUnclaimed.day;
      return Math.min(12, status.currentEventDay);
    }
    return 1;
  }, [status]);

  const [selectedDay, setSelectedDay] = useState<number>(initialDay);
  const [phase, setPhase] = useState<UnwrapPhase>('idle');
  const [isPreviewRun, setIsPreviewRun] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<ConfettiPiece[]>([]);

  useEffect(() => {
    const sync = () => setStatus(getCubiofestStatus());
    window.addEventListener('cag_cubiofest_update', sync);
    return () => window.removeEventListener('cag_cubiofest_update', sync);
  }, []);

  const currentGift: CubiofestDayGift = useMemo(
    () => CUBIOFEST_DAYS.find((d) => d.day === selectedDay) || CUBIOFEST_DAYS[0],
    [selectedDay]
  );

  const unlocked = isCubiofestDayUnlocked(currentGift.day);
  const alreadyClaimed = status.claimedDays.includes(currentGift.day);
  const petDef = currentGift.petId ? getPetById(currentGift.petId) : undefined;

  useEffect(() => {
    setPhase(alreadyClaimed ? 'opened' : 'idle');
    setIsPreviewRun(false);
    setClaimMessage(null);
  }, [selectedDay, alreadyClaimed]);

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
      '#ffffff',
      '#fde047',
      '#38bdf8',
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

  const runUnwrapSequence = async (previewOnly: boolean) => {
    if (phase === 'shaking' || phase === 'pop' || claiming) return;
    setClaimMessage(null);
    setIsPreviewRun(previewOnly);
    sounds.playClick();
    setPhase('shaking');

    window.setTimeout(() => {
      setPhase('pop');
      spawnBurst(currentGift);
      sounds.playCoin?.();
    }, 620);

    window.setTimeout(async () => {
      setPhase('opened');
      sounds.playVictory?.();
      if (!previewOnly && unlocked && !alreadyClaimed) {
        setClaiming(true);
        const res = await claimCubiofestDay(currentGift.day);
        setClaiming(false);
        setStatus(getCubiofestStatus());
        if (res.ok) {
          setClaimMessage(
            `Claimed Day ${currentGift.day}: +${currentGift.coins} Coins${
              res.petName ? ` + ${res.petName}` : ''
            }${currentGift.cosmeticKey ? ` + ${currentGift.title}` : ''}`
          );
        } else if (res.error) {
          setClaimMessage(res.error);
        }
      } else if (previewOnly) {
        setClaimMessage(
          `Preview mode only. Return on ${currentGift.dateLabel} to claim Day ${currentGift.day}.`
        );
      }
    }, 1020);
  };

  const countdownLabel = status.isActiveWindow
    ? `Day ${status.currentEventDay} of 12 Active (Dec 14 - Dec 25)`
    : status.isPostChristmas
    ? 'All 12 Days Unlocked (Dec 14 - Dec 25)'
    : `Starts Dec 14 · ${status.daysUntilStart} ${status.daysUntilStart === 1 ? 'day' : 'days'} away`;

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 backdrop-blur-2xl bg-slate-950/65"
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
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-white/15 dark:bg-slate-950/60 border border-white/40 dark:border-white/20 shadow-2xl text-white p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/20">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-rose-500/35 border border-white/40 flex items-center justify-center shadow-lg">
              <Gift className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black tracking-tight">12 Days of Cubiofest</h2>
                <span className="px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-[#7dd3fc]/25 border border-[#7dd3fc]/50 text-[11px] font-bold text-[#e0f2fe] flex items-center gap-1">
                  <Snowflake className="w-3 h-3" />
                  <span>Dec 14 - Dec 25</span>
                </span>
              </div>
              <p className="text-xs text-white/80 flex items-center gap-1.5 mt-0.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{countdownLabel}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/30 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-column layout: Gift Stage + Calendar Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Interactive Present Box Unwrapping Stage */}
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
              <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-amber-400/25 border border-amber-200/40 text-xs font-bold text-amber-100">
                {currentGift.rarityLabel}
              </span>
            </div>

            {/* Interactive Gift Box */}
            <div className="relative flex flex-col items-center justify-center my-4 z-10 w-full">
              {/* Glow aura */}
              <div
                className="w-44 h-44 rounded-full blur-2xl opacity-45 transition-all duration-500 absolute"
                style={{
                  backgroundColor: currentGift.glowColor,
                  transform: phase === 'opened' ? 'scale(1.35)' : phase === 'pop' ? 'scale(1.5)' : 'scale(0.95)',
                }}
              />

              {phase !== 'opened' ? (
                <button
                  type="button"
                  onClick={() => runUnwrapSequence(!unlocked)}
                  className="relative group cursor-pointer focus:outline-none my-2"
                  style={{
                    animation:
                      phase === 'shaking'
                        ? 'cubiofestShake 0.58s ease-in-out infinite'
                        : phase === 'idle'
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
                    {/* Bow loops */}
                    <div className="flex items-center justify-center -mb-1">
                      <div
                        className="w-8 h-5 rounded-full border-4 -mr-1.5 rotate-[-18deg]"
                        style={{ borderColor: currentGift.ribbonColor, backgroundColor: 'rgba(255,255,255,0.18)' }}
                      />
                      <div
                        className="w-4 h-4 rounded-full z-10 shadow"
                        style={{ backgroundColor: currentGift.ribbonColor }}
                      />
                      <div
                        className="w-8 h-5 rounded-full border-4 -ml-1.5 rotate-[18deg]"
                        style={{ borderColor: currentGift.ribbonColor, backgroundColor: 'rgba(255,255,255,0.18)' }}
                      />
                    </div>
                    {/* Lid Bar */}
                    <div
                      className="w-36 h-8 rounded-2xl border border-white/60 shadow-xl relative overflow-hidden"
                      style={{ backgroundColor: currentGift.boxColor }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-b from-white/30 to-transparent" />
                      <div
                        className="w-6 h-full mx-auto opacity-95"
                        style={{ backgroundColor: currentGift.ribbonColor }}
                      />
                    </div>
                  </div>

                  {/* Base Cube */}
                  <div
                    className="w-32 h-28 mx-auto -mt-1 rounded-b-2xl border border-white/55 shadow-2xl relative overflow-hidden flex items-center justify-center"
                    style={{ backgroundColor: currentGift.boxColor }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/35" />
                    <div
                      className="w-6 h-full absolute inset-y-0 left-1/2 -translate-x-1/2 opacity-95"
                      style={{ backgroundColor: currentGift.ribbonColor }}
                    />
                    <div
                      className="h-5 w-full absolute inset-x-0 top-1/2 -translate-y-1/2 opacity-90"
                      style={{ backgroundColor: currentGift.ribbonColor }}
                    />
                    <div className="relative z-10 w-10 h-10 rounded-xl backdrop-blur-md bg-black/30 border border-white/45 flex items-center justify-center shadow">
                      {unlocked ? (
                        <Sparkles className="w-5 h-5 text-white" />
                      ) : (
                        <Lock className="w-4 h-4 text-white/90" />
                      )}
                    </div>
                  </div>
                </button>
              ) : (
                <div className="relative w-full max-w-xs rounded-3xl backdrop-blur-2xl bg-white/20 border border-white/50 p-5 text-center space-y-3 shadow-2xl">
                  <div className="w-14 h-14 mx-auto rounded-2xl backdrop-blur-xl bg-white/25 border border-white/50 flex items-center justify-center shadow-lg">
                    {petDef ? (
                      <PawPrint className="w-7 h-7 text-white" />
                    ) : currentGift.cosmeticKey ? (
                      <Sparkles className="w-7 h-7 text-amber-200" />
                    ) : (
                      <Coins className="w-7 h-7 text-amber-200" />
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
                      <span className="px-2.5 py-1 rounded-xl bg-[#7dd3fc]/30 border border-[#7dd3fc]/55 text-xs font-bold">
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

              {phase !== 'opened' ? (
                unlocked ? (
                  <button
                    type="button"
                    disabled={claiming || phase !== 'idle'}
                    onClick={() => runUnwrapSequence(false)}
                    className="w-full py-3 rounded-2xl backdrop-blur-xl bg-rose-500/80 hover:bg-rose-500 border border-white/50 text-sm font-black shadow-lg transition cursor-pointer disabled:opacity-60"
                  >
                    {phase === 'shaking'
                      ? 'Unwrapping Ribbon...'
                      : phase === 'pop'
                      ? 'Opening Present...'
                      : 'Open Day ' + currentGift.day + ' Present'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={phase !== 'idle'}
                    onClick={() => runUnwrapSequence(true)}
                    className="w-full py-3 rounded-2xl backdrop-blur-xl bg-white/20 hover:bg-white/30 border border-white/40 text-xs font-bold shadow transition cursor-pointer disabled:opacity-60"
                  >
                    {phase === 'shaking'
                      ? 'Unwrapping Preview...'
                      : `Unlocks ${currentGift.dateLabel} — Preview Animation`}
                  </button>
                )
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex-1 py-2.5 rounded-2xl backdrop-blur-xl bg-white/15 border border-white/30 text-xs font-bold text-center">
                    {isPreviewRun
                      ? `Preview Finished · Unlocks ${currentGift.dateLabel}`
                      : 'Gift Claimed'}
                  </div>
                  <button
                    type="button"
                    onClick={() => runUnwrapSequence(!unlocked || alreadyClaimed)}
                    className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/20 hover:bg-white/30 border border-white/40 text-xs font-bold transition cursor-pointer"
                  >
                    Replay
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 12 Days Grid */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-white/75">
                Daily Countdown Presents
              </span>
              <span className="text-xs text-white/75">
                {status.claimedDays.length} / 12 Claimed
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
                        ? 'bg-white/30 border-white shadow-lg'
                        : isClaimed
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-200/40'
                        : isUnlocked
                        ? 'bg-rose-500/25 hover:bg-rose-500/35 border-rose-200/45'
                        : 'bg-white/10 hover:bg-white/20 border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black">Day {item.day}</span>
                      {isClaimed ? (
                        <span className="w-5 h-5 rounded-full bg-emerald-500/75 flex items-center justify-center">
                          <Check className="w-3 h-3 text-white" />
                        </span>
                      ) : isUnlocked ? (
                        <span className="w-5 h-5 rounded-full bg-rose-500/75 flex items-center justify-center">
                          <Gift className="w-3 h-3 text-white" />
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center">
                          <Lock className="w-3 h-3 text-white/80" />
                        </span>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-bold truncate">{item.dateLabel}</p>
                      <p className="text-[10px] text-white/75 truncate">{item.title}</p>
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
