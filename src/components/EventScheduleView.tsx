import React, { useEffect, useRef } from 'react';
import { Calendar, CheckCircle2, Clock, Lock, Power } from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { sounds } from '../services/sound';
import {
  ScheduledEventProp,
  ScheduledEventStatus,
  setEventDisabledByUser,
  useEventSchedule,
} from '../services/eventScheduleService';
import { drawPumpkin, drawJackOLantern } from '../services/halloweenDecorations';
import {
  drawSnowman,
  drawChristmasPresent,
  drawChristmasTree,
  drawCandyCane,
} from '../services/christmasDecorations';
import {
  drawTurkey,
  drawCornucopia,
  drawPumpkinPie,
  drawHayBale,
} from '../services/thanksgivingDecorations';
import {
  drawGhostLantern,
  drawCauldron,
  drawCherryBlossom,
  drawBunny,
  drawRainbowEgg,
  drawPicnicBasket,
  drawMapleTree,
  drawLeafPile,
  drawAcorn,
  drawScarecrow,
  drawBalloon,
  drawBdayCake,
  drawPartyStar,
  drawGiftBanner,
} from '../services/seasonalDecorations';

interface EventScheduleViewProps {
  onBack: () => void;
}

const PropCanvasPreview: React.FC<{ prop: ScheduledEventProp }> = ({ prop }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const bottomY = h - 7;

    switch (prop.type) {
      case 'pumpkin':
        drawPumpkin(ctx, cx, bottomY, 32);
        break;
      case 'jackolantern':
        drawJackOLantern(ctx, cx, bottomY, 32, 0.8);
        break;
      case 'ghostlantern':
        drawGhostLantern(ctx, cx, bottomY, 30, 0.4);
        break;
      case 'cauldron':
        drawCauldron(ctx, cx, bottomY, 36, 0.8);
        break;
      case 'snowman':
        drawSnowman(ctx, cx, bottomY, 26);
        break;
      case 'present':
        drawChristmasPresent(ctx, cx, bottomY, 30);
        break;
      case 'christmastree':
        drawChristmasTree(ctx, cx, bottomY, 44);
        break;
      case 'candycane':
        drawCandyCane(ctx, cx, bottomY, 38);
        break;
      case 'turkey':
        drawTurkey(ctx, cx, bottomY, 34);
        break;
      case 'cornucopia':
        drawCornucopia(ctx, cx, bottomY, 38);
        break;
      case 'pumpkinpie':
        drawPumpkinPie(ctx, cx, bottomY, 32);
        break;
      case 'haybale':
        drawHayBale(ctx, cx, bottomY, 38, 30);
        break;
      case 'cherryblossom':
        drawCherryBlossom(ctx, cx, bottomY, 38, 44);
        break;
      case 'bunny':
        drawBunny(ctx, cx, bottomY, 30, 0.3);
        break;
      case 'rainbowegg':
        drawRainbowEgg(ctx, cx, bottomY, 30, 0.5);
        break;
      case 'picnicbasket':
        drawPicnicBasket(ctx, cx, bottomY, 38, 30);
        break;
      case 'mapletree':
        drawMapleTree(ctx, cx, bottomY, 38, 44);
        break;
      case 'leafpile':
        drawLeafPile(ctx, cx, bottomY, 42, 24);
        break;
      case 'acorn':
        drawAcorn(ctx, cx, bottomY, 30, 0.4);
        break;
      case 'scarecrow':
        drawScarecrow(ctx, cx, bottomY, 34, 44);
        break;
      case 'balloon':
        drawBalloon(ctx, cx, bottomY, 28, 46, 0.3);
        break;
      case 'bdaycake':
        drawBdayCake(ctx, cx, bottomY, 38, 40, 0.6);
        break;
      case 'partystar':
        drawPartyStar(ctx, cx, bottomY, 32, 0.4);
        break;
      case 'giftbanner':
        drawGiftBanner(ctx, cx, bottomY, 48, 28);
        break;
      default:
        break;
    }
  }, [prop.type]);

  return (
    <canvas
      ref={canvasRef}
      width={56}
      height={56}
      className="w-12 h-12 shrink-0"
      aria-label={prop.name}
    />
  );
};

function getStatusBadge(entry: ScheduledEventStatus): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  if (entry.isActive) {
    return {
      label: `Live · ${entry.daysLeft}d left`,
      className:
        'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-500/40',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    };
  }
  if (entry.isInWindow && entry.isDisabledByUser) {
    return {
      label: 'Disabled in Settings',
      className:
        'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40',
      icon: <Power className="w-3.5 h-3.5" />,
    };
  }
  return {
    label: `Closed · Starts in ${entry.daysUntilStart}d`,
    className:
      'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/35',
    icon: <Lock className="w-3.5 h-3.5" />,
  };
}

export const EventScheduleView: React.FC<EventScheduleViewProps> = ({ onBack }) => {
  const entries = useEventSchedule();

  // Sort live events first, then in-window disabled, then soonest upcoming
  const sortedEntries = [...entries].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.isInWindow !== b.isInWindow) return a.isInWindow ? -1 : 1;
    return a.daysUntilStart - b.daysUntilStart;
  });

  const liveCount = entries.filter((e) => e.isActive).length;
  const todayLabel = new Date().toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <FullScreenGlassShell
      title="Event Schedule"
      subtitle={`Today: ${todayLabel}`}
      badge={`${liveCount} Live`}
      icon={<Calendar className="w-5 h-5 text-amber-600 dark:text-amber-300" />}
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="rounded-3xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          Seasonal events turn on automatically during their dates and close when they end. You cannot create new maps with a closed event theme or props, while existing maps stay the same. You can turn active events off anytime here or in Settings.
        </div>

        <div className="grid grid-cols-1 gap-4">
          {sortedEntries.map((entry) => {
            const badge = getStatusBadge(entry);
            return (
              <div
                key={entry.id}
                className="rounded-3xl backdrop-blur-2xl bg-white/65 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full mt-1 border border-black/15 dark:border-white/40 shrink-0"
                      style={{ backgroundColor: entry.accentColor }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                          {entry.name}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.className}`}
                        >
                          {badge.icon}
                          <span>{badge.label}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {entry.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 opacity-70" />
                          <span>{entry.dateRangeLabel}</span>
                        </span>
                        <span className="opacity-70">{entry.ruleSummary}</span>
                        <span className="opacity-80">Theme: {entry.themeName}</span>
                      </div>
                    </div>
                  </div>

                  {entry.id === 'cubio' && (
                    <div className="w-full rounded-2xl overflow-hidden border border-purple-400/50 relative h-20 flex items-center justify-between px-4 bg-gradient-to-b from-[#3b0764] via-[#7e22ce] to-[#c084fc]">
                      {/* Yellow grass ground strip */}
                      <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-b from-[#facc15] to-[#a16207] border-t border-[#fef08a]" />
                      {/* Stars */}
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        viewBox="0 0 400 80"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <circle cx="32" cy="18" r="2.2" fill="#fef08a" />
                        <circle cx="95" cy="12" r="1.6" fill="#ffffff" />
                        <circle cx="165" cy="24" r="2" fill="#f9a8d4" />
                        <circle cx="240" cy="14" r="2.4" fill="#fef08a" />
                        <circle cx="310" cy="20" r="1.5" fill="#ffffff" />
                        <circle cx="370" cy="12" r="2" fill="#fef08a" />
                      </svg>
                      <div className="relative z-10 text-left">
                        <div className="text-xs font-black text-white drop-shadow">
                          Cubio Birthday Celebration · 12 Days of Cubiofest
                        </div>
                        <div className="text-[11px] font-semibold text-yellow-100 drop-shadow">
                          This is a time when the Devs will add lots of things.
                        </div>
                      </div>
                      {/* Balloons cluster */}
                      <svg
                        className="relative z-10 w-24 h-16 shrink-0"
                        viewBox="0 0 96 64"
                        aria-hidden="true"
                      >
                        <line x1="20" y1="30" x2="26" y2="58" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.2" />
                        <ellipse cx="20" cy="20" rx="9" ry="11" fill="#ec4899" />
                        <ellipse cx="17" cy="16" rx="2" ry="3.2" fill="#fbcfe8" />
                        <line x1="48" y1="24" x2="48" y2="58" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.2" />
                        <ellipse cx="48" cy="14" rx="10" ry="12" fill="#facc15" />
                        <ellipse cx="44" cy="10" rx="2.2" ry="3.4" fill="#fef9c3" />
                        <line x1="76" y1="32" x2="68" y2="58" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.2" />
                        <ellipse cx="76" cy="22" rx="9" ry="11" fill="#38bdf8" />
                        <ellipse cx="73" cy="18" rx="2" ry="3.2" fill="#e0f2fe" />
                      </svg>
                    </div>
                  )}

                  {entry.isInWindow && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setEventDisabledByUser(entry.id, !entry.isDisabledByUser);
                      }}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                        entry.isDisabledByUser
                          ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/45 text-emerald-900 dark:text-emerald-100'
                          : 'bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-slate-300/80 dark:border-white/25 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {entry.isDisabledByUser ? 'Enable Event' : 'Disable Event'}
                    </button>
                  )}
                </div>

                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Event Props (4)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {entry.props.map((prop) => (
                      <div
                        key={prop.type}
                        className="rounded-2xl bg-white/55 dark:bg-black/25 border border-white/70 dark:border-white/12 p-2.5 flex items-center gap-2.5"
                      >
                        <PropCanvasPreview prop={prop} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {prop.name}
                          </div>
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {prop.behavior}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
