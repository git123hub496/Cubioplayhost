import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Flame,
  Gamepad2,
  IdCard,
  Layers,
  PawPrint,
  Play,
  Plus,
  Snowflake,
  Trophy,
  Zap,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { DancingAvatar } from './DancingAvatar';
import { MapThumbnail } from './MapThumbnail';
import { PetVisual } from './PetVisual';
import { BtTag, Cubiomas2026Tag, OfficialTag } from './OfficialTag';
import { formatRecordTimeMs } from '../services/mapStorage';
import { PassportData, fetchPassportData } from '../services/passportService';
import { sounds } from '../services/sound';

interface ChristmasPassportWidgetProps {
  avatar: AvatarConfig;
  onOpenPassport: () => void;
  onPlayMap: (map: GameMap) => void;
  onCreateMap: () => void;
  onOpenExplore: () => void;
}

const BOOKMARKS = [
  { id: 0, label: 'Identity', ribbonClass: 'from-rose-500/80 to-red-700/80', textClass: 'text-white' },
  { id: 1, label: 'Best Maps', ribbonClass: 'from-emerald-500/80 to-emerald-800/80', textClass: 'text-white' },
  { id: 2, label: 'Most Played', ribbonClass: 'from-amber-400/85 to-orange-600/85', textClass: 'text-slate-950' },
  { id: 3, label: 'All Stats', ribbonClass: 'from-white/80 to-emerald-200/75', textClass: 'text-slate-900' },
];

const TOTAL_PAGES = BOOKMARKS.length;

const SNOW_PARTICLES = [
  { id: 0, left: '4%', size: 6, duration: '7.2s', delay: '-1.1s', crystal: false },
  { id: 1, left: '10%', size: 11, duration: '9.1s', delay: '-4.2s', crystal: true },
  { id: 2, left: '17%', size: 5, duration: '6.8s', delay: '-2.5s', crystal: false },
  { id: 3, left: '24%', size: 10, duration: '8.4s', delay: '-0.8s', crystal: true },
  { id: 4, left: '31%', size: 5, duration: '7.6s', delay: '-5.4s', crystal: false },
  { id: 5, left: '38%', size: 7, duration: '6.9s', delay: '-3.0s', crystal: false },
  { id: 6, left: '46%', size: 12, duration: '9.4s', delay: '-1.8s', crystal: true },
  { id: 7, left: '53%', size: 5, duration: '7.1s', delay: '-4.9s', crystal: false },
  { id: 8, left: '61%', size: 10, duration: '8.7s', delay: '-2.1s', crystal: true },
  { id: 9, left: '68%', size: 6, duration: '6.5s', delay: '-0.4s', crystal: false },
  { id: 10, left: '75%', size: 11, duration: '9.0s', delay: '-3.7s', crystal: true },
  { id: 11, left: '82%', size: 5, duration: '7.4s', delay: '-6.0s', crystal: false },
  { id: 12, left: '89%', size: 10, duration: '8.2s', delay: '-1.4s', crystal: true },
  { id: 13, left: '95%', size: 6, duration: '7.8s', delay: '-4.5s', crystal: false },
];

function formatTraitLabel(raw?: string): string {
  if (!raw || raw === 'none') return 'None';
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeHex(hex?: string): string {
  if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim();
  }
  return '#f97316';
}

export const ChristmasPassportWidget: React.FC<ChristmasPassportWidgetProps> = ({
  avatar,
  onOpenPassport,
  onPlayMap,
  onCreateMap,
  onOpenExplore,
}) => {
  const [data, setData] = useState<PassportData | null>(null);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);
  const [flipNonce, setFlipNonce] = useState<number>(0);
  const flipTimerRef = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const result = await fetchPassportData(false);
      setData(result);
    } catch {}
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, avatar.name, avatar.color, avatar.hat, avatar.eyeStyle, avatar.trail]);

  useEffect(() => {
    const onMapsUpdated = () => {
      void loadData();
    };
    window.addEventListener('cag_maps_updated', onMapsUpdated);
    return () => {
      window.removeEventListener('cag_maps_updated', onMapsUpdated);
    };
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) {
        window.clearTimeout(flipTimerRef.current);
      }
    };
  }, []);

  const triggerFlip = useCallback(
    (nextIdx: number, direction: 'next' | 'prev') => {
      sounds.playClick();
      const wrapped = ((nextIdx % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES;
      if (wrapped === pageIndex) return;
      setPageIndex(wrapped);
      setFlipDirection(direction);
      setFlipNonce((n) => n + 1);
      if (flipTimerRef.current) {
        window.clearTimeout(flipTimerRef.current);
      }
      flipTimerRef.current = window.setTimeout(() => {
        setFlipDirection(null);
      }, 480);
    },
    [pageIndex]
  );

  const handlePrevPage = () => triggerFlip(pageIndex - 1, 'prev');
  const handleNextPage = () => triggerFlip(pageIndex + 1, 'next');

  const displayName = (avatar.name || data?.identity.username || 'Player').trim() || 'Player';
  const accentHex = normalizeHex(avatar.color);

  const bestMaps = useMemo(() => data?.bestPerformingMaps.slice(0, 3) || [], [data]);
  const mostPlayed = useMemo(() => data?.mostPlayedMaps.slice(0, 3) || [], [data]);

  const pageAnimClass =
    flipDirection === 'next'
      ? 'cag-passport-flip-next'
      : flipDirection === 'prev'
      ? 'cag-passport-flip-prev'
      : '';

  return (
    <div className="relative pt-7">
      {/* Ribbon Bookmarks Sticking Out Above the Book Jacket */}
      <div
        className="relative z-20 flex items-end justify-between px-4 sm:px-8 -mb-1 pointer-events-none"
        aria-label="Passport bookmarks"
      >
        <div className="flex items-end gap-1.5 sm:gap-2 pointer-events-auto">
          {BOOKMARKS.map((bm) => {
            const isActive = bm.id === pageIndex;
            return (
              <button
                key={bm.id}
                type="button"
                onClick={() => triggerFlip(bm.id, bm.id > pageIndex ? 'next' : 'prev')}
                className={`relative px-3 sm:px-4 pt-2 pb-2.5 rounded-t-xl backdrop-blur-xl bg-gradient-to-b ${bm.ribbonClass} ${bm.textClass} border border-b-0 border-white/65 text-[11px] font-black tracking-tight shadow-md transition-transform duration-200 cursor-pointer whitespace-nowrap ${
                  isActive ? '-translate-y-2 shadow-lg' : 'translate-y-0.5 opacity-85 hover:-translate-y-0.5 hover:opacity-100'
                }`}
              >
                <span>{bm.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            onOpenPassport();
          }}
          className="pointer-events-auto px-3 sm:px-3.5 pt-2 pb-2.5 rounded-t-xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-white/15 dark:hover:bg-white/25 border border-b-0 border-white/65 dark:border-white/25 text-[11px] font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer whitespace-nowrap"
        >
          <span>Open Full Book</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>

      {/* Physical Frosted Glass Book Shell with Stacked Page Edges & Hanging Spine Tassel */}
      <section
        aria-label="My Cubio Passport Holiday Book"
        className="relative rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.08] border border-white/65 dark:border-white/25 shadow-xl overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(16,185,129,0.12) 48%, rgba(225,29,72,0.10) 100%), radial-gradient(circle at 14% 18%, ${accentHex}26 0%, transparent 48%)`,
        }}
      >
        {/* Subtle Stacked Book Page Layers Left/Right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-3 left-1.5 w-1.5 rounded-l-xl border-l border-white/45 dark:border-white/20 bg-white/20 dark:bg-white/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-3 right-1.5 w-1.5 rounded-r-xl border-r border-white/45 dark:border-white/20 bg-white/20 dark:bg-white/5"
        />

        {/* Christmas Snowfall Layer */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-0" aria-hidden="true">
          {SNOW_PARTICLES.map((flake) => (
            <div
              key={flake.id}
              className="cag-snow-fall absolute -top-4"
              style={
                {
                  left: flake.left,
                  '--snow-duration': flake.duration,
                  '--snow-delay': flake.delay,
                } as React.CSSProperties
              }
            >
              {flake.crystal ? (
                <Snowflake
                  style={{ width: flake.size, height: flake.size }}
                  className="text-white/90 drop-shadow-[0_0_4px_rgba(255,255,255,0.75)]"
                />
              ) : (
                <span
                  style={{ width: flake.size, height: flake.size }}
                  className="block rounded-full bg-white/85 shadow-[0_0_6px_rgba(255,255,255,0.85)]"
                />
              )}
            </div>
          ))}
        </div>

        {/* Christmas Pine Trees & Snowdrifts Backdrop */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-32 overflow-hidden z-0"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1200 160"
            preserveAspectRatio="none"
            className="w-full h-full opacity-90"
          >
            <path
              d="M0,160 L0,134 Q180,108 360,128 T740,122 T1060,130 L1200,118 L1200,160 Z"
              fill="rgba(255,255,255,0.28)"
            />

            {/* Left Pine Tree Cluster */}
            <g transform="translate(26, 22)">
              <rect x="28" y="96" width="10" height="24" rx="2" fill="#78350f" fillOpacity="0.7" />
              <polygon points="33,10 6,54 60,54" fill="#065f46" fillOpacity="0.82" />
              <polygon points="33,34 2,80 64,80" fill="#047857" fillOpacity="0.86" />
              <polygon points="33,56 -2,104 68,104" fill="#059669" fillOpacity="0.9" />
              <polygon points="33,10 19,32 28,28 33,35 39,28 47,32" fill="#ffffff" fillOpacity="0.92" />
              <polygon points="33,2 35,7 41,7 36,10 38,15 33,12 28,15 30,10 25,7 31,7" fill="#fbbf24" />
              <circle cx="23" cy="64" r="3" fill="#f43f5e" />
              <circle cx="44" cy="72" r="3" fill="#fbbf24" />
              <circle cx="29" cy="90" r="3" fill="#fbbf24" />
              <circle cx="48" cy="94" r="3" fill="#f43f5e" />
            </g>

            <g transform="translate(88, 52) scale(0.74)">
              <rect x="28" y="96" width="10" height="24" rx="2" fill="#78350f" fillOpacity="0.65" />
              <polygon points="33,12 6,56 60,56" fill="#064e3b" fillOpacity="0.78" />
              <polygon points="33,36 2,82 64,82" fill="#065f46" fillOpacity="0.82" />
              <polygon points="33,58 0,104 66,104" fill="#047857" fillOpacity="0.86" />
              <polygon points="33,12 20,33 28,30 33,36 38,30 46,33" fill="#ffffff" fillOpacity="0.88" />
              <circle cx="38" cy="68" r="3" fill="#f43f5e" />
              <circle cx="24" cy="88" r="3" fill="#fbbf24" />
            </g>

            {/* Center mini snowy pines */}
            <g transform="translate(560, 74) scale(0.55)" opacity="0.62">
              <polygon points="33,12 6,58 60,58" fill="#065f46" />
              <polygon points="33,40 2,92 64,92" fill="#047857" />
              <polygon points="33,12 20,35 33,31 46,35" fill="#ffffff" fillOpacity="0.9" />
            </g>

            {/* Right Pine Tree Cluster */}
            <g transform="translate(1055, 48) scale(0.78)">
              <rect x="28" y="96" width="10" height="24" rx="2" fill="#78350f" fillOpacity="0.65" />
              <polygon points="33,12 6,56 60,56" fill="#064e3b" fillOpacity="0.78" />
              <polygon points="33,36 2,82 64,82" fill="#065f46" fillOpacity="0.82" />
              <polygon points="33,58 0,104 66,104" fill="#047857" fillOpacity="0.86" />
              <polygon points="33,12 20,33 28,30 33,36 38,30 46,33" fill="#ffffff" fillOpacity="0.88" />
              <circle cx="26" cy="70" r="3" fill="#fbbf24" />
              <circle cx="42" cy="86" r="3" fill="#f43f5e" />
            </g>

            <g transform="translate(1108, 18)">
              <rect x="28" y="96" width="10" height="24" rx="2" fill="#78350f" fillOpacity="0.7" />
              <polygon points="33,10 6,54 60,54" fill="#065f46" fillOpacity="0.84" />
              <polygon points="33,34 2,80 64,80" fill="#047857" fillOpacity="0.88" />
              <polygon points="33,56 -2,104 68,104" fill="#059669" fillOpacity="0.92" />
              <polygon points="33,10 19,32 28,28 33,35 39,28 47,32" fill="#ffffff" fillOpacity="0.94" />
              <polygon points="33,2 35,7 41,7 36,10 38,15 33,12 28,15 30,10 25,7 31,7" fill="#fbbf24" />
              <circle cx="42" cy="64" r="3" fill="#f43f5e" />
              <circle cx="22" cy="74" r="3" fill="#fbbf24" />
              <circle cx="38" cy="90" r="3" fill="#fbbf24" />
              <circle cx="19" cy="95" r="3" fill="#f43f5e" />
            </g>

            <path
              d="M0,160 L0,142 Q160,126 320,140 T640,138 T960,136 T1200,142 L1200,160 Z"
              fill="rgba(255,255,255,0.46)"
            />
          </svg>
        </div>

        {/* Main Book Header & Open Page Spread */}
        <div className="relative z-10 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/70 dark:border-white/25 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-sm shrink-0">
                <IdCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-black uppercase tracking-wider text-emerald-900/80 dark:text-emerald-200/85 truncate">
                  My Cubio Passport · Holiday Edition
                </div>
                <h2 className="text-sm sm:text-base font-black tracking-tight truncate">
                  {displayName} — {BOOKMARKS[pageIndex].label}
                </h2>
              </div>
            </div>

            <div className="text-xs font-bold tabular-nums opacity-75">
              Page {pageIndex + 1} of {TOTAL_PAGES}
            </div>
          </div>

          {/* Interactive 3D Page-Flip Book Spread with Left & Right Arrows */}
          <div className="relative flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handlePrevPage}
              aria-label="Previous passport page"
              title="Previous page"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/12 dark:hover:bg-white/22 border border-white/70 dark:border-white/25 flex items-center justify-center shadow-md active:scale-95 transition cursor-pointer shrink-0 z-20"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="relative flex-1 min-w-0" style={{ perspective: '1400px' }}>
              {flipDirection && (
                <div
                  key={`sheet-${flipNonce}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-20 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/15 border border-white/70 dark:border-white/30 shadow-xl ${
                    flipDirection === 'next' ? 'cag-passport-sheet-next' : 'cag-passport-sheet-prev'
                  }`}
                />
              )}

              <div
                key={`page-${pageIndex}-${flipNonce}`}
                className={`relative rounded-2xl backdrop-blur-2xl bg-white/32 dark:bg-white/[0.09] border border-white/65 dark:border-white/25 p-4 sm:p-5 shadow-md min-h-[168px] flex flex-col justify-center overflow-hidden ${pageAnimClass}`}
              >
                {/* Center Book Spine Shadow Crease on Desktop */}
                <div
                  aria-hidden="true"
                  className="hidden md:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 bg-gradient-to-r from-transparent via-black/[0.07] dark:via-black/30 to-transparent"
                />

                {/* PAGE 1: IDENTITY & PERSONAL COVER SPREAD */}
                {pageIndex === 0 && (
                  <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/75 dark:border-white/25 shadow-sm shrink-0"
                        style={{ boxShadow: `0 6px 24px ${accentHex}29` }}
                      >
                        <DancingAvatar avatar={avatar} size={64} showMusicNotes />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-black tracking-tight truncate">
                            Welcome, {displayName}
                          </h3>
                          {data?.identity.isOfficialCubio && <OfficialTag size="xs" variant="cubio" />}
                          {data?.identity.isOfficialZubio && <OfficialTag size="xs" variant="zubio" />}
                          {data?.identity.isBt && <BtTag size="xs" />}
                          {data?.identity.hasCubiomas2026 && <Cubiomas2026Tag size="xs" />}
                        </div>
                        <p className="text-xs opacity-80 truncate">
                          {avatar.customSkinImg ? 'Custom Skin' : accentHex.toUpperCase()} · Eyes{' '}
                          {formatTraitLabel(avatar.eyeStyle)} · Hat {formatTraitLabel(avatar.hat)}
                        </p>
                        <p className="text-[11px] font-semibold opacity-70 truncate">
                          Trail {formatTraitLabel(avatar.trail)} · Click bookmarks or arrows to turn
                          pages
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5 md:pl-3">
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 px-3 py-2 text-center">
                        <div className="text-lg font-black tabular-nums leading-tight">
                          {data?.stats.mapsCreatedCount ?? 0}
                        </div>
                        <div className="text-[10px] font-bold opacity-75">Created</div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 px-3 py-2 text-center">
                        <div className="text-lg font-black tabular-nums leading-tight">
                          {data?.stats.totalPlaysOnMyMaps ?? 0}
                        </div>
                        <div className="text-[10px] font-bold opacity-75">Map Plays</div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 px-3 py-2 text-center">
                        <div className="text-lg font-black tabular-nums leading-tight">
                          {data?.stats.uniqueMapsPlayedCount ?? 0}
                        </div>
                        <div className="text-[10px] font-bold opacity-75">Played</div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 px-3 py-2 text-center">
                        <div className="text-lg font-black tabular-nums leading-tight">
                          {data?.stats.worldRecordsCount ?? 0}
                        </div>
                        <div className="text-[10px] font-bold opacity-75">Records</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* PAGE 2: YOUR BEST PERFORMING MAPS */}
                {pageIndex === 1 && (
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-rose-600 dark:text-rose-300" />
                        <h3 className="text-sm font-black tracking-tight">
                          Your Best Performing Maps
                        </h3>
                      </div>
                      <span className="text-xs font-bold opacity-75 tabular-nums">
                        {data?.stats.mapsCreatedCount ?? 0} maps by {displayName}
                      </span>
                    </div>

                    {bestMaps.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/50 dark:border-white/15 p-4">
                        <p className="text-xs font-semibold opacity-80">
                          You have not saved or published any maps yet. Build one to see your top
                          performing courses here.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            onCreateMap();
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create Map</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {bestMaps.map((item, idx) => (
                          <div
                            key={item.map.id}
                            className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5 flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xs font-black tabular-nums opacity-75 shrink-0">
                                #{idx + 1}
                              </span>
                              <div className="w-14 h-10 rounded-lg overflow-hidden border border-white/55 dark:border-white/20 shrink-0">
                                <MapThumbnail map={item.map} compact className="w-full h-full" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black truncate">{item.map.title}</div>
                                <div className="text-[11px] opacity-75 tabular-nums truncate">
                                  {item.map.playCount || 0} plays · {item.map.likesCount || 0} likes
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onPlayMap(item.map);
                              }}
                              aria-label={`Play ${item.map.title}`}
                              className="p-2 rounded-lg bg-emerald-600/85 hover:bg-emerald-600 text-white transition cursor-pointer shrink-0"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* PAGE 3: MAPS YOU PLAYED THE MOST */}
                {pageIndex === 2 && (
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <h3 className="text-sm font-black tracking-tight">
                          Maps You Played the Most
                        </h3>
                      </div>
                      <span className="text-xs font-bold opacity-75 tabular-nums">
                        {data?.stats.uniqueMapsPlayedCount ?? 0} maps ·{' '}
                        {data?.stats.totalPlayRuns ?? 0} runs
                      </span>
                    </div>

                    {mostPlayed.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/50 dark:border-white/15 p-4">
                        <p className="text-xs font-semibold opacity-80">
                          Play any level to build your most-played list and personal best clear
                          times here.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            onOpenExplore();
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Community Maps</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {mostPlayed.map((item, idx) => (
                          <div
                            key={item.record.mapId}
                            className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5 flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xs font-black tabular-nums opacity-75 shrink-0">
                                #{idx + 1}
                              </span>
                              <div className="w-14 h-10 rounded-lg overflow-hidden border border-white/55 dark:border-white/20 shrink-0">
                                <MapThumbnail map={item.map} compact className="w-full h-full" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black truncate">{item.map.title}</div>
                                <div className="text-[11px] opacity-75 tabular-nums truncate">
                                  {item.record.playsCount}x · {item.record.clearsCount} clears
                                  {item.record.bestTimeMs > 0
                                    ? ` · ${formatRecordTimeMs(item.record.bestTimeMs)}`
                                    : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onPlayMap(item.map);
                              }}
                              aria-label={`Play ${item.map.title}`}
                              className="p-2 rounded-lg bg-emerald-600/85 hover:bg-emerald-600 text-white transition cursor-pointer shrink-0"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* PAGE 4: ALL STATS, WORLDS & PETS */}
                {pageIndex === 3 && (
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 flex-1">
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] font-bold opacity-75">
                          <Layers className="w-3 h-3" />
                          <span>Likes</span>
                        </div>
                        <div className="text-base font-black tabular-nums mt-0.5">
                          {data?.stats.totalLikesOnMyMaps ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] font-bold opacity-75">
                          <Gamepad2 className="w-3 h-3" />
                          <span>Clears</span>
                        </div>
                        <div className="text-base font-black tabular-nums mt-0.5">
                          {data?.stats.profileMapsCleared ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] font-bold opacity-75">
                          <Trophy className="w-3 h-3" />
                          <span>WRs</span>
                        </div>
                        <div className="text-base font-black tabular-nums mt-0.5">
                          {data?.stats.worldRecordsCount ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] font-bold opacity-75">
                          <Award className="w-3 h-3" />
                          <span>Worlds</span>
                        </div>
                        <div className="text-base font-black tabular-nums mt-0.5">
                          {data?.stats.worldsCreatedCount ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] font-bold opacity-75">
                          <PawPrint className="w-3 h-3" />
                          <span>Pets</span>
                        </div>
                        <div className="text-base font-black tabular-nums mt-0.5">
                          {data?.stats.ownedPetsCount ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 p-2.5">
                        <div className="text-[10px] font-bold opacity-75">Coins</div>
                        <div className="text-base font-black tabular-nums mt-0.5">
                          {data?.stats.coins ?? 0}
                        </div>
                      </div>
                    </div>

                    {data && data.equippedPets.length > 0 && (
                      <div className="flex items-center gap-2 shrink-0 md:pl-3">
                        {data.equippedPets.map(({ instance, definition }) => (
                          <div
                            key={instance.instanceId}
                            className="rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/60 dark:border-white/25 px-2.5 py-1.5 flex items-center gap-2"
                          >
                            <PetVisual petId={definition.id} size={28} />
                            <div className="text-xs font-black">{definition.name}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextPage}
              aria-label="Next passport page"
              title="Next page"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/12 dark:hover:bg-white/22 border border-white/70 dark:border-white/25 flex items-center justify-center shadow-md active:scale-95 transition cursor-pointer shrink-0 z-20"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Hanging Ribbon Bookmark Tail Peeking Out the Bottom Spine */}
      <div
        aria-hidden="true"
        className="pointer-events-none flex justify-center -mt-1 relative z-20"
      >
        <svg width="26" height="22" viewBox="0 0 26 22" className="drop-shadow-md">
          <polygon
            points="3,0 23,0 23,21 13,14 3,21"
            fill="rgba(225, 29, 72, 0.85)"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.2"
          />
          <line x1="13" y1="0" x2="13" y2="14" stroke="rgba(251, 191, 36, 0.7)" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
};
