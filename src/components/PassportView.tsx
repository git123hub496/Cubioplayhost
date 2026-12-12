import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Award,
  Blocks,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  Globe,
  Heart,
  IdCard,
  Layers,
  Package,
  Palette,
  PawPrint,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Snowflake,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { DancingAvatar } from './DancingAvatar';
import { AvatarCustomizer } from './AvatarCustomizer';
import { MapThumbnail } from './MapThumbnail';
import { PetVisual } from './PetVisual';
import { BtTag, Cubiomas2026Tag, OfficialTag } from './OfficialTag';
import { formatRecordTimeMs } from '../services/mapStorage';
import { getPetById } from '../services/petCatalog';
import { useAdvancedPluginsEnabled } from '../services/pluginService';
import {
  PassportData,
  PassportPlayedMapItem,
  PassportRankedMap,
  fetchPassportData,
} from '../services/passportService';
import { sounds } from '../services/sound';

interface PassportViewProps {
  avatar: AvatarConfig;
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onPlayMap: (map: GameMap) => void;
  onEditMap: (map: GameMap) => void;
  onPlayWorld: (world: GameWorld) => void;
  onCreateMap: () => void;
  onOpenExplore: () => void;
  onOpenPets: () => void;
  onBack: () => void;
}

type BookmarkId = 'cover' | 'spotlights' | 'created' | 'played' | 'records' | 'pets';
type CreatedSort = 'best' | 'plays' | 'likes' | 'clears' | 'newest';
type PlayedSort = 'most_played' | 'recent' | 'fastest' | 'clears';

interface BookSpread {
  id: string;
  bookmarkId: BookmarkId;
  title: string;
  subLabel?: string;
  sliceStart?: number;
  sliceEnd?: number;
}

const BOOKMARK_DEFS: {
  id: BookmarkId;
  label: string;
  ribbonClass: string;
  textClass: string;
}[] = [
  { id: 'cover', label: 'Cover & Stats', ribbonClass: 'from-rose-500/85 to-red-700/85', textClass: 'text-white' },
  { id: 'spotlights', label: 'Top Maps', ribbonClass: 'from-emerald-500/85 to-emerald-800/85', textClass: 'text-white' },
  { id: 'created', label: 'By You', ribbonClass: 'from-amber-400/90 to-orange-600/90', textClass: 'text-slate-950' },
  { id: 'played', label: 'Maps Played', ribbonClass: 'from-rose-400/85 to-rose-700/85', textClass: 'text-white' },
  { id: 'records', label: 'Records & Worlds', ribbonClass: 'from-emerald-400/85 to-teal-700/85', textClass: 'text-slate-950' },
  { id: 'pets', label: 'Pets & Pages', ribbonClass: 'from-white/85 to-emerald-200/85', textClass: 'text-slate-900' },
];

const SNOW_PARTICLES = [
  { id: 0, left: '5%', size: 6, duration: '8.2s', delay: '-1.3s', crystal: false },
  { id: 1, left: '12%', size: 12, duration: '9.8s', delay: '-4.2s', crystal: true },
  { id: 2, left: '20%', size: 5, duration: '7.4s', delay: '-2.6s', crystal: false },
  { id: 3, left: '28%', size: 11, duration: '9.1s', delay: '-0.9s', crystal: true },
  { id: 4, left: '36%', size: 6, duration: '7.9s', delay: '-5.1s', crystal: false },
  { id: 5, left: '44%', size: 12, duration: '10.2s', delay: '-3.0s', crystal: true },
  { id: 6, left: '54%', size: 5, duration: '7.1s', delay: '-1.8s', crystal: false },
  { id: 7, left: '63%', size: 11, duration: '8.9s', delay: '-4.7s', crystal: true },
  { id: 8, left: '72%', size: 6, duration: '7.5s', delay: '-2.1s', crystal: false },
  { id: 9, left: '80%', size: 12, duration: '9.4s', delay: '-0.5s', crystal: true },
  { id: 10, left: '88%', size: 5, duration: '8.0s', delay: '-3.9s', crystal: false },
  { id: 11, left: '95%', size: 10, duration: '8.6s', delay: '-5.8s', crystal: true },
];

const MAPS_PER_SPREAD = 6;

function formatRelativeDate(iso?: string): string {
  if (!iso) return 'Recorded';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return 'Recorded';
  const diffMs = Date.now() - ts;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTraitLabel(raw?: string): string {
  if (!raw || raw === 'none') return 'None';
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeTintHex(hex?: string): string {
  if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim();
  }
  return '#f97316';
}

export const PassportView: React.FC<PassportViewProps> = ({
  avatar,
  onUpdateAvatar,
  onPlayMap,
  onEditMap,
  onPlayWorld,
  onCreateMap,
  onOpenExplore,
  onOpenPets,
  onBack,
}) => {
  const [data, setData] = useState<PassportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [spreadIndex, setSpreadIndex] = useState<number>(0);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);
  const [flipNonce, setFlipNonce] = useState<number>(0);
  const [createdSearch, setCreatedSearch] = useState('');
  const [createdSort, setCreatedSort] = useState<CreatedSort>('best');
  const [playedSearch, setPlayedSearch] = useState('');
  const [playedSort, setPlayedSort] = useState<PlayedSort>('most_played');
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const flipTimerRef = useRef<number | null>(null);

  const advancedPluginsEnabled = useAdvancedPluginsEnabled();

  const loadPassport = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const next = await fetchPassportData(forceRefresh);
      setData(next);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPassport(false);
  }, [loadPassport, avatar.name, avatar.color, avatar.hat, avatar.eyeStyle, avatar.trail]);

  useEffect(() => {
    const onMapsUpdated = () => {
      void loadPassport(false);
    };
    window.addEventListener('cag_maps_updated', onMapsUpdated);
    return () => {
      window.removeEventListener('cag_maps_updated', onMapsUpdated);
    };
  }, [loadPassport]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  const displayName = (avatar.name || data?.identity.username || 'Player').trim() || 'Player';
  const accentHex = normalizeTintHex(avatar.color);

  const filteredCreatedMaps = useMemo<PassportRankedMap[]>(() => {
    if (!data) return [];
    const q = createdSearch.trim().toLowerCase();
    const list = data.myMaps.filter((item) => {
      if (!q) return true;
      return (
        item.map.title.toLowerCase().includes(q) ||
        (item.map.theme || '').toLowerCase().includes(q) ||
        (item.map.difficulty || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (createdSort === 'plays') return (b.map.playCount || 0) - (a.map.playCount || 0);
      if (createdSort === 'likes') return (b.map.likesCount || 0) - (a.map.likesCount || 0);
      if (createdSort === 'clears') return (b.map.clearCount || 0) - (a.map.clearCount || 0);
      if (createdSort === 'newest') {
        const tb = b.map.createdAt ? new Date(b.map.createdAt).getTime() : 0;
        const ta = a.map.createdAt ? new Date(a.map.createdAt).getTime() : 0;
        return tb - ta;
      }
      return b.performanceScore - a.performanceScore;
    });
  }, [data, createdSearch, createdSort]);

  const filteredPlayedMaps = useMemo<PassportPlayedMapItem[]>(() => {
    if (!data) return [];
    const q = playedSearch.trim().toLowerCase();
    const list = data.playedMaps.filter((item) => {
      if (!q) return true;
      return (
        item.map.title.toLowerCase().includes(q) ||
        (item.map.authorName || '').toLowerCase().includes(q) ||
        (item.map.theme || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (playedSort === 'most_played') {
        if (b.record.playsCount !== a.record.playsCount) {
          return b.record.playsCount - a.record.playsCount;
        }
        return b.record.clearsCount - a.record.clearsCount;
      }
      if (playedSort === 'clears') {
        if (b.record.clearsCount !== a.record.clearsCount) {
          return b.record.clearsCount - a.record.clearsCount;
        }
        return b.record.playsCount - a.record.playsCount;
      }
      if (playedSort === 'fastest') {
        const ta = a.record.bestTimeMs > 0 ? a.record.bestTimeMs : Number.MAX_SAFE_INTEGER;
        const tb = b.record.bestTimeMs > 0 ? b.record.bestTimeMs : Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        return b.record.playsCount - a.record.playsCount;
      }
      const tb = b.record.lastPlayedAt ? new Date(b.record.lastPlayedAt).getTime() : 0;
      const ta = a.record.lastPlayedAt ? new Date(a.record.lastPlayedAt).getTime() : 0;
      return tb - ta;
    });
  }, [data, playedSearch, playedSort]);

  const bookSpreads = useMemo<BookSpread[]>(() => {
    const spreads: BookSpread[] = [
      { id: 'cover', bookmarkId: 'cover', title: 'Cover & Stats Ledger' },
      { id: 'spotlights', bookmarkId: 'spotlights', title: 'Best Performing & Most Played' },
    ];

    const createdSheets = Math.max(1, Math.ceil(filteredCreatedMaps.length / MAPS_PER_SPREAD));
    for (let i = 0; i < createdSheets; i++) {
      spreads.push({
        id: `created_${i}`,
        bookmarkId: 'created',
        title: `Maps By ${displayName}`,
        subLabel: createdSheets > 1 ? `Sheet ${i + 1} of ${createdSheets}` : undefined,
        sliceStart: i * MAPS_PER_SPREAD,
        sliceEnd: (i + 1) * MAPS_PER_SPREAD,
      });
    }

    const playedSheets = Math.max(1, Math.ceil(filteredPlayedMaps.length / MAPS_PER_SPREAD));
    for (let i = 0; i < playedSheets; i++) {
      spreads.push({
        id: `played_${i}`,
        bookmarkId: 'played',
        title: `Maps Played by ${displayName}`,
        subLabel: playedSheets > 1 ? `Sheet ${i + 1} of ${playedSheets}` : undefined,
        sliceStart: i * MAPS_PER_SPREAD,
        sliceEnd: (i + 1) * MAPS_PER_SPREAD,
      });
    }

    spreads.push({
      id: 'records',
      bookmarkId: 'records',
      title: 'World Records, Worlds & Creations',
    });

    spreads.push({
      id: 'pets',
      bookmarkId: 'pets',
      title: 'Pets, Wallet & Most Visited Pages',
    });

    return spreads;
  }, [filteredCreatedMaps.length, filteredPlayedMaps.length, displayName]);

  const safeSpreadIndex = Math.min(spreadIndex, Math.max(0, bookSpreads.length - 1));
  const currentSpread = bookSpreads[safeSpreadIndex] || bookSpreads[0];

  const turnToSpread = useCallback(
    (targetIdx: number, direction: 'next' | 'prev') => {
      if (bookSpreads.length === 0) return;
      sounds.playClick();
      const total = bookSpreads.length;
      const wrapped = ((targetIdx % total) + total) % total;
      if (wrapped === safeSpreadIndex) return;
      setSpreadIndex(wrapped);
      setFlipDirection(direction);
      setFlipNonce((n) => n + 1);
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = window.setTimeout(() => {
        setFlipDirection(null);
      }, 480);
    },
    [bookSpreads.length, safeSpreadIndex]
  );

  const handlePrevSpread = useCallback(() => {
    turnToSpread(safeSpreadIndex - 1, 'prev');
  }, [safeSpreadIndex, turnToSpread]);

  const handleNextSpread = useCallback(() => {
    turnToSpread(safeSpreadIndex + 1, 'next');
  }, [safeSpreadIndex, turnToSpread]);

  const jumpToBookmark = useCallback(
    (bmId: BookmarkId) => {
      const idx = bookSpreads.findIndex((s) => s.bookmarkId === bmId);
      if (idx < 0) return;
      turnToSpread(idx, idx >= safeSpreadIndex ? 'next' : 'prev');
    },
    [bookSpreads, safeSpreadIndex, turnToSpread]
  );

  // Keyboard Left/Right Arrow support for book turning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCustomizer) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevSpread();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextSpread();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrevSpread, handleNextSpread, showCustomizer]);

  const ownedPetSummary = useMemo(() => {
    if (!data) return [];
    const counts = new Map<string, { petId: string; count: number }>();
    for (const inst of data.wallet.ownedPets) {
      const existing = counts.get(inst.petId);
      if (existing) existing.count += 1;
      else counts.set(inst.petId, { petId: inst.petId, count: 1 });
    }
    return Array.from(counts.values());
  }, [data]);

  const handleCopyPassportLink = () => {
    sounds.playClick();
    const url = typeof window !== 'undefined' ? `${window.location.origin}/passport` : '/passport';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const glassSubtle =
    'rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.07] border border-white/55 dark:border-white/15';
  const glassInteractive =
    'rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 transition cursor-pointer';

  const headerRight = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopyPassportLink}
        className={`${glassInteractive} px-3 py-2 text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100`}
        title="Copy /passport link"
      >
        {copiedLink ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">/passport</span>
          </>
        )}
      </button>

      <button
        type="button"
        disabled={refreshing}
        onClick={() => {
          sounds.playClick();
          void loadPassport(true);
        }}
        className={`${glassInteractive} px-3 py-2 text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100 disabled:opacity-60`}
        title="Refresh passport stats"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
        <span className="hidden sm:inline">{refreshing ? 'Syncing' : 'Refresh'}</span>
      </button>
    </div>
  );

  const pageAnimClass =
    flipDirection === 'next'
      ? 'cag-passport-flip-next'
      : flipDirection === 'prev'
      ? 'cag-passport-flip-prev'
      : '';

  const pageSliceStart = currentSpread.sliceStart ?? 0;
  const pageSliceEnd = currentSpread.sliceEnd ?? MAPS_PER_SPREAD;
  const createdPageItems = filteredCreatedMaps.slice(pageSliceStart, pageSliceEnd);
  const playedPageItems = filteredPlayedMaps.slice(pageSliceStart, pageSliceEnd);

  return (
    <FullScreenGlassShell
      title={`${displayName}'s Cubio Passport`}
      subtitle="Personal holiday passport book"
      icon={<IdCard className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />}
      onBack={onBack}
      backLabel="Home"
      headerRight={headerRight}
      maxWidthClass="max-w-6xl"
    >
      <div className="pt-4 pb-8">
        {/* Bookmarks Coming Out of the Top Edge of the Passport Book */}
        <div
          className="relative z-20 flex flex-wrap items-end justify-between gap-2 px-4 sm:px-14 -mb-1"
          aria-label="Passport book bookmarks"
        >
          <div className="flex flex-wrap items-end gap-1.5 sm:gap-2">
            {BOOKMARK_DEFS.map((bm) => {
              const isActive = currentSpread.bookmarkId === bm.id;
              return (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => jumpToBookmark(bm.id)}
                  className={`px-3 sm:px-4 pt-2 pb-2.5 rounded-t-xl backdrop-blur-xl bg-gradient-to-b ${bm.ribbonClass} ${bm.textClass} border border-b-0 border-white/65 text-xs font-black tracking-tight shadow-md transition-transform duration-200 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? '-translate-y-2 shadow-lg'
                      : 'translate-y-0.5 opacity-85 hover:-translate-y-0.5 hover:opacity-100'
                  }`}
                >
                  {bm.label}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2 pb-2 text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
            <span>
              Page {safeSpreadIndex + 1} of {bookSpreads.length}
            </span>
          </div>
        </div>

        {/* Physical Open Passport Book Frame with Left & Right Flip Arrows */}
        <div className="relative flex items-center gap-2 sm:gap-3">
          {/* Left Page Arrow */}
          <button
            type="button"
            onClick={handlePrevSpread}
            aria-label="Previous passport book page"
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl backdrop-blur-2xl bg-white/45 hover:bg-white/70 dark:bg-white/12 dark:hover:bg-white/25 border border-white/75 dark:border-white/25 flex items-center justify-center shadow-lg active:scale-95 transition cursor-pointer shrink-0 z-30"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Outer Frosted Christmas Book Cover */}
          <div
            className="relative flex-1 min-w-0 rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.08] border border-white/65 dark:border-white/25 shadow-2xl overflow-hidden"
            style={{
              backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0.24) 0%, rgba(16,185,129,0.12) 48%, rgba(225,29,72,0.10) 100%), radial-gradient(circle at 12% 16%, ${accentHex}24 0%, transparent 48%)`,
            }}
          >
            {/* Stacked Paper Page Edges */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 left-1.5 w-2 rounded-l-2xl border-l-2 border-white/55 dark:border-white/25 bg-white/25 dark:bg-white/5"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 right-1.5 w-2 rounded-r-2xl border-r-2 border-white/55 dark:border-white/25 bg-white/25 dark:bg-white/5"
            />

            {/* Falling Snow Inside Book Scene */}
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden z-0"
              aria-hidden="true"
            >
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
                      className="text-white/90 drop-shadow-[0_0_5px_rgba(255,255,255,0.75)]"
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
              className="pointer-events-none absolute inset-x-0 bottom-0 h-32 sm:h-36 overflow-hidden z-0"
              aria-hidden="true"
            >
              <svg viewBox="0 0 1200 170" preserveAspectRatio="none" className="w-full h-full">
                <path
                  d="M0,170 L0,142 Q210,115 410,136 T820,128 T1200,138 L1200,170 Z"
                  fill="rgba(255,255,255,0.28)"
                />
                <g transform="translate(24, 24)">
                  <rect x="28" y="96" width="10" height="24" rx="2" fill="#78350f" fillOpacity="0.7" />
                  <polygon points="33,10 6,54 60,54" fill="#065f46" fillOpacity="0.82" />
                  <polygon points="33,34 2,80 64,80" fill="#047857" fillOpacity="0.86" />
                  <polygon points="33,56 -2,104 68,104" fill="#059669" fillOpacity="0.9" />
                  <polygon points="33,10 19,32 28,28 33,35 39,28 47,32" fill="#ffffff" fillOpacity="0.92" />
                  <polygon points="33,2 35,7 41,7 36,10 38,15 33,12 28,15 30,10 25,7 31,7" fill="#fbbf24" />
                  <circle cx="24" cy="64" r="3" fill="#f43f5e" />
                  <circle cx="44" cy="74" r="3" fill="#fbbf24" />
                  <circle cx="28" cy="92" r="3" fill="#fbbf24" />
                </g>
                <g transform="translate(90, 56) scale(0.72)">
                  <polygon points="33,12 6,56 60,56" fill="#064e3b" fillOpacity="0.78" />
                  <polygon points="33,36 2,82 64,82" fill="#065f46" fillOpacity="0.82" />
                  <polygon points="33,58 0,104 66,104" fill="#047857" fillOpacity="0.86" />
                  <polygon points="33,12 20,33 33,36 46,33" fill="#ffffff" fillOpacity="0.88" />
                </g>
                <g transform="translate(1054, 52) scale(0.76)">
                  <polygon points="33,12 6,56 60,56" fill="#064e3b" fillOpacity="0.78" />
                  <polygon points="33,36 2,82 64,82" fill="#065f46" fillOpacity="0.82" />
                  <polygon points="33,58 0,104 66,104" fill="#047857" fillOpacity="0.86" />
                  <polygon points="33,12 20,33 33,36 46,33" fill="#ffffff" fillOpacity="0.88" />
                </g>
                <g transform="translate(1108, 22)">
                  <rect x="28" y="96" width="10" height="24" rx="2" fill="#78350f" fillOpacity="0.7" />
                  <polygon points="33,10 6,54 60,54" fill="#065f46" fillOpacity="0.84" />
                  <polygon points="33,34 2,80 64,80" fill="#047857" fillOpacity="0.88" />
                  <polygon points="33,56 -2,104 68,104" fill="#059669" fillOpacity="0.92" />
                  <polygon points="33,10 19,32 28,28 33,35 39,28 47,32" fill="#ffffff" fillOpacity="0.94" />
                  <polygon points="33,2 35,7 41,7 36,10 38,15 33,12 28,15 30,10 25,7 31,7" fill="#fbbf24" />
                  <circle cx="42" cy="64" r="3" fill="#f43f5e" />
                  <circle cx="22" cy="74" r="3" fill="#fbbf24" />
                  <circle cx="38" cy="90" r="3" fill="#fbbf24" />
                </g>
                <path
                  d="M0,170 L0,149 Q190,132 380,147 T760,144 T1200,148 L1200,170 Z"
                  fill="rgba(255,255,255,0.48)"
                />
              </svg>
            </div>

            {/* 3D Animated Open Book Pages */}
            <div className="relative z-10 p-4 sm:p-6" style={{ perspective: '1400px' }}>
              {flipDirection && (
                <div
                  key={`sheet-${flipNonce}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-4 sm:inset-6 z-30 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/15 border border-white/75 dark:border-white/30 shadow-2xl ${
                    flipDirection === 'next' ? 'cag-passport-sheet-next' : 'cag-passport-sheet-prev'
                  }`}
                />
              )}

              {loading && !data ? (
                <div className="rounded-2xl backdrop-blur-2xl bg-white/32 dark:bg-white/[0.08] border border-white/60 dark:border-white/20 p-12 text-center space-y-3 min-h-[460px] flex flex-col items-center justify-center">
                  <RefreshCw className="w-7 h-7 animate-spin text-emerald-700 dark:text-emerald-300" />
                  <div className="text-sm font-bold">
                    Opening {displayName}&apos;s Cubio Passport...
                  </div>
                </div>
              ) : data ? (
                <div
                  key={`spread-${currentSpread.id}-${flipNonce}`}
                  className={`relative rounded-2xl backdrop-blur-2xl bg-white/32 dark:bg-white/[0.09] border border-white/65 dark:border-white/25 p-5 sm:p-7 shadow-xl min-h-[470px] flex flex-col justify-between overflow-hidden ${pageAnimClass}`}
                >
                  {/* Center Book Binding Spine Shadow & Top Ribbon Knot */}
                  <div
                    aria-hidden="true"
                    className="hidden lg:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 bg-gradient-to-r from-transparent via-black/[0.09] dark:via-black/35 to-transparent"
                  />

                  {/* Top Book Page Header */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/45 dark:border-white/15">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-emerald-900/80 dark:text-emerald-200/85">
                        {displayName}&apos;s Cubio Passport · Holiday Book
                      </div>
                      <h2 className="text-lg sm:text-xl font-black tracking-tight">
                        {currentSpread.title}
                        {currentSpread.subLabel ? ` · ${currentSpread.subLabel}` : ''}
                      </h2>
                    </div>

                    <div className="text-xs font-bold tabular-nums opacity-75">
                      Sheet {safeSpreadIndex + 1} / {bookSpreads.length}
                    </div>
                  </div>

                  {/* SPREAD 1: COVER & STATS LEDGER */}
                  {currentSpread.bookmarkId === 'cover' && (
                    <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 py-4 flex-1 items-center">
                      {/* Left Book Page: Personal Identity */}
                      <div className="space-y-5">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                          <div
                            className="p-3.5 rounded-3xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/75 dark:border-white/25 shadow-sm shrink-0"
                            style={{ boxShadow: `0 10px 30px ${accentHex}2a` }}
                          >
                            <DancingAvatar avatar={avatar} size={82} showMusicNotes />
                          </div>

                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-2xl font-black tracking-tight truncate">
                                Welcome back, {displayName}
                              </h3>
                              {data.identity.isOfficialCubio && <OfficialTag size="sm" variant="cubio" />}
                              {data.identity.isOfficialZubio && <OfficialTag size="sm" variant="zubio" />}
                              {data.identity.isBt && <BtTag size="sm" />}
                              {data.identity.hasCubiomas2026 && <Cubiomas2026Tag size="sm" />}
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-200 font-semibold">
                              {data.identity.isLocal ? 'Local Account Storage' : 'Cloud Synced Passport'} ·{' '}
                              Updated {formatRelativeDate(data.loadedAt)}
                            </p>
                          </div>
                        </div>

                        <div className={`${glassSubtle} p-4 space-y-2`}>
                          <div className="text-xs font-black uppercase tracking-wider opacity-70">
                            Avatar Details
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="opacity-70">Body Color:</span>{' '}
                              <span className="font-black">
                                {avatar.customSkinImg ? 'Custom Skin' : accentHex.toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <span className="opacity-70">Eyes:</span>{' '}
                              <span className="font-black">{formatTraitLabel(avatar.eyeStyle)}</span>
                            </div>
                            <div>
                              <span className="opacity-70">Hat:</span>{' '}
                              <span className="font-black">{formatTraitLabel(avatar.hat)}</span>
                            </div>
                            <div>
                              <span className="opacity-70">Trail:</span>{' '}
                              <span className="font-black">{formatTraitLabel(avatar.trail)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setShowCustomizer(true);
                            }}
                            className={`${glassInteractive} px-4 py-2.5 text-xs font-black flex items-center gap-2`}
                          >
                            <Palette className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                            <span>Customize Avatar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onCreateMap();
                            }}
                            className="px-4 py-2.5 rounded-2xl bg-emerald-600/85 hover:bg-emerald-600 border border-white/50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Create Map</span>
                          </button>
                        </div>
                      </div>

                      {/* Right Book Page: Complete Stats Ledger */}
                      <div className="space-y-3 lg:pl-4">
                        <div className="text-xs font-black uppercase tracking-wider opacity-75">
                          Complete Passport Stats
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          <div className={`${glassSubtle} p-3`}>
                            <div className="text-[11px] font-bold opacity-75">Maps Created</div>
                            <div className="text-xl font-black tabular-nums">
                              {data.stats.mapsCreatedCount}
                            </div>
                            <div className="text-[10px] opacity-70 tabular-nums">
                              {data.stats.verifiedMapsCreatedCount} verified
                            </div>
                          </div>
                          <div className={`${glassSubtle} p-3`}>
                            <div className="text-[11px] font-bold opacity-75">Plays Received</div>
                            <div className="text-xl font-black tabular-nums">
                              {data.stats.totalPlaysOnMyMaps.toLocaleString()}
                            </div>
                            <div className="text-[10px] opacity-70 tabular-nums">
                              {data.stats.totalClearsOnMyMaps} clears ({data.stats.avgClearRateOnMyMapsPct}%)
                            </div>
                          </div>
                          <div className={`${glassSubtle} p-3`}>
                            <div className="text-[11px] font-bold opacity-75">Likes Received</div>
                            <div className="text-xl font-black tabular-nums">
                              {data.stats.totalLikesOnMyMaps.toLocaleString()}
                            </div>
                            <div className="text-[10px] opacity-70">All your maps</div>
                          </div>
                          <div className={`${glassSubtle} p-3`}>
                            <div className="text-[11px] font-bold opacity-75">Maps Played</div>
                            <div className="text-xl font-black tabular-nums">
                              {data.stats.uniqueMapsPlayedCount}
                            </div>
                            <div className="text-[10px] opacity-70 tabular-nums">
                              {data.stats.totalPlayRuns} runs · {data.stats.profileMapsCleared} clears
                            </div>
                          </div>
                          <div className={`${glassSubtle} p-3`}>
                            <div className="text-[11px] font-bold opacity-75">World Records</div>
                            <div className="text-xl font-black tabular-nums">
                              {data.stats.worldRecordsCount}
                            </div>
                            <div className="text-[10px] opacity-70 tabular-nums">
                              {data.stats.standardWorldRecordsCount} std · {data.stats.petWorldRecordsCount} pet
                            </div>
                          </div>
                          <div className={`${glassSubtle} p-3`}>
                            <div className="text-[11px] font-bold opacity-75">Coins &amp; Pets</div>
                            <div className="text-xl font-black tabular-nums">
                              {data.stats.coins.toLocaleString()}
                            </div>
                            <div className="text-[10px] opacity-70 tabular-nums">
                              {data.stats.ownedPetsCount} pets · {data.stats.worldsCreatedCount} worlds
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SPREAD 2: BEST PERFORMING MAPS (LEFT) & MOST PLAYED MAPS (RIGHT) */}
                  {currentSpread.bookmarkId === 'spotlights' && (
                    <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 py-4 flex-1">
                      {/* Left Page */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Flame className="w-4 h-4 text-rose-600 dark:text-rose-300" />
                            <h3 className="text-sm font-black">Your Best Performing Maps</h3>
                          </div>
                          <span className="text-xs font-bold opacity-70 tabular-nums">
                            Top {Math.min(4, data.bestPerformingMaps.length)}
                          </span>
                        </div>

                        {data.bestPerformingMaps.length === 0 ? (
                          <div className={`${glassSubtle} p-6 text-center space-y-2.5`}>
                            <p className="text-xs font-semibold opacity-80">
                              No maps created yet.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onCreateMap();
                              }}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
                            >
                              Open Map Editor
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {data.bestPerformingMaps.slice(0, 4).map((item, idx) => (
                              <div
                                key={item.map.id}
                                className={`${glassSubtle} p-2.5 flex items-center justify-between gap-2.5`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-5 text-center text-xs font-black tabular-nums opacity-75 shrink-0">
                                    #{idx + 1}
                                  </span>
                                  <div className="w-16 h-11 rounded-xl overflow-hidden border border-white/55 dark:border-white/20 shrink-0">
                                    <MapThumbnail map={item.map} compact className="w-full h-full" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-black truncate">{item.map.title}</div>
                                    <div className="text-[11px] opacity-75 tabular-nums truncate">
                                      {item.map.playCount || 0} plays · {item.map.clearCount || 0} clears ·{' '}
                                      {item.map.likesCount || 0} likes
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onEditMap(item.map);
                                    }}
                                    className={`${glassInteractive} p-1.5`}
                                    title="Edit map"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onPlayMap(item.map);
                                    }}
                                    className="p-1.5 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white cursor-pointer"
                                    title="Play map"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right Page */}
                      <div className="space-y-3 lg:pl-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                            <h3 className="text-sm font-black">Maps You Played the Most</h3>
                          </div>
                          <span className="text-xs font-bold opacity-70 tabular-nums">
                            {data.stats.totalPlayRuns} total runs
                          </span>
                        </div>

                        {data.mostPlayedMaps.length === 0 ? (
                          <div className={`${glassSubtle} p-6 text-center space-y-2.5`}>
                            <p className="text-xs font-semibold opacity-80">
                              Play any map to populate your most-played favorites.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onOpenExplore();
                              }}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
                            >
                              Browse Community Maps
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {data.mostPlayedMaps.slice(0, 4).map((item, idx) => (
                              <div
                                key={item.record.mapId}
                                className={`${glassSubtle} p-2.5 flex items-center justify-between gap-2.5`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-5 text-center text-xs font-black tabular-nums opacity-75 shrink-0">
                                    #{idx + 1}
                                  </span>
                                  <div className="w-16 h-11 rounded-xl overflow-hidden border border-white/55 dark:border-white/20 shrink-0">
                                    <MapThumbnail map={item.map} compact className="w-full h-full" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-black truncate">{item.map.title}</div>
                                    <div className="text-[11px] opacity-75 tabular-nums truncate">
                                      Played {item.record.playsCount}x · {item.record.clearsCount} clears
                                      {item.record.bestTimeMs > 0
                                        ? ` · PB ${formatRecordTimeMs(item.record.bestTimeMs)}`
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
                                  className="p-1.5 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white cursor-pointer shrink-0"
                                  title="Play map"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SPREAD 3+: ALL MAPS BY YOU (PAGINATED 3 PER PAGE = 6 PER SPREAD) */}
                  {currentSpread.bookmarkId === 'created' && (
                    <div className="relative z-10 space-y-3 py-3 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold opacity-75 tabular-nums">
                          {filteredCreatedMaps.length} map{filteredCreatedMaps.length === 1 ? '' : 's'}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={createdSearch}
                              onChange={(e) => {
                                setCreatedSearch(e.target.value);
                                setSpreadIndex(
                                  bookSpreads.findIndex((s) => s.bookmarkId === 'created') || 2
                                );
                              }}
                              placeholder="Filter your maps..."
                              className="pl-8 pr-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-semibold focus:outline-none"
                            />
                          </div>
                          <select
                            value={createdSort}
                            onChange={(e) => setCreatedSort(e.target.value as CreatedSort)}
                            className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-bold focus:outline-none cursor-pointer"
                          >
                            <option value="best">Best Performing</option>
                            <option value="plays">Most Plays</option>
                            <option value="likes">Most Likes</option>
                            <option value="clears">Most Clears</option>
                            <option value="newest">Newest</option>
                          </select>
                        </div>
                      </div>

                      {createdPageItems.length === 0 ? (
                        <div className={`${glassSubtle} p-8 text-center space-y-2.5`}>
                          <p className="text-xs font-bold opacity-80">No maps found.</p>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onCreateMap();
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
                          >
                            Create a Map
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">
                          <div className="space-y-2.5">
                            {createdPageItems.slice(0, 3).map((item) => (
                              <div
                                key={item.map.id}
                                className={`${glassSubtle} p-3 flex items-center justify-between gap-3`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-20 h-12 rounded-xl overflow-hidden border border-white/60 dark:border-white/20 shrink-0">
                                    <MapThumbnail map={item.map} compact className="w-full h-full" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-black truncate">{item.map.title}</div>
                                    <div className="text-[11px] opacity-75 truncate">
                                      {item.map.difficulty || 'Normal'} · {item.map.theme || 'Grassland'} ·{' '}
                                      {item.map.verified ? 'Verified' : 'Draft'}
                                    </div>
                                    <div className="text-[11px] font-bold tabular-nums opacity-85">
                                      {item.map.playCount || 0} plays · {item.map.clearCount || 0} clears ·{' '}
                                      {item.map.likesCount || 0} likes
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onEditMap(item.map);
                                    }}
                                    className={`${glassInteractive} p-2`}
                                    title="Edit"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onPlayMap(item.map);
                                    }}
                                    className="p-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white cursor-pointer"
                                    title="Play"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-2.5 lg:pl-4">
                            {createdPageItems.slice(3, 6).map((item) => (
                              <div
                                key={item.map.id}
                                className={`${glassSubtle} p-3 flex items-center justify-between gap-3`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-20 h-12 rounded-xl overflow-hidden border border-white/60 dark:border-white/20 shrink-0">
                                    <MapThumbnail map={item.map} compact className="w-full h-full" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-black truncate">{item.map.title}</div>
                                    <div className="text-[11px] opacity-75 truncate">
                                      {item.map.difficulty || 'Normal'} · {item.map.theme || 'Grassland'} ·{' '}
                                      {item.map.verified ? 'Verified' : 'Draft'}
                                    </div>
                                    <div className="text-[11px] font-bold tabular-nums opacity-85">
                                      {item.map.playCount || 0} plays · {item.map.clearCount || 0} clears ·{' '}
                                      {item.map.likesCount || 0} likes
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onEditMap(item.map);
                                    }}
                                    className={`${glassInteractive} p-2`}
                                    title="Edit"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onPlayMap(item.map);
                                    }}
                                    className="p-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white cursor-pointer"
                                    title="Play"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SPREAD 4+: ALL MAPS PLAYED (PAGINATED 3 PER PAGE = 6 PER SPREAD) */}
                  {currentSpread.bookmarkId === 'played' && (
                    <div className="relative z-10 space-y-3 py-3 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold opacity-75 tabular-nums">
                          {filteredPlayedMaps.length} unique maps · {data.stats.totalPlayRuns} total
                          runs
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={playedSearch}
                              onChange={(e) => {
                                setPlayedSearch(e.target.value);
                                const idx = bookSpreads.findIndex((s) => s.bookmarkId === 'played');
                                if (idx >= 0) setSpreadIndex(idx);
                              }}
                              placeholder="Search played maps..."
                              className="pl-8 pr-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-semibold focus:outline-none"
                            />
                          </div>
                          <select
                            value={playedSort}
                            onChange={(e) => setPlayedSort(e.target.value as PlayedSort)}
                            className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-bold focus:outline-none cursor-pointer"
                          >
                            <option value="most_played">Most Played</option>
                            <option value="recent">Recently Played</option>
                            <option value="fastest">Fastest PB</option>
                            <option value="clears">Most Cleared</option>
                          </select>
                        </div>
                      </div>

                      {playedPageItems.length === 0 ? (
                        <div className={`${glassSubtle} p-8 text-center space-y-2.5`}>
                          <p className="text-xs font-bold opacity-80">No played maps recorded yet.</p>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onOpenExplore();
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
                          >
                            Explore Community Maps
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">
                          <div className="space-y-2.5">
                            {playedPageItems.slice(0, 3).map((item) => (
                              <div
                                key={item.record.mapId}
                                className={`${glassSubtle} p-3 flex items-center justify-between gap-3`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-20 h-12 rounded-xl overflow-hidden border border-white/60 dark:border-white/20 shrink-0">
                                    <MapThumbnail map={item.map} compact className="w-full h-full" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-black truncate">{item.map.title}</div>
                                    <div className="text-[11px] opacity-75 truncate">
                                      By {item.map.authorName || item.record.authorName || 'Creator'} ·{' '}
                                      {item.map.theme || item.record.mapTheme || 'Grassland'}
                                    </div>
                                    <div className="text-[11px] font-bold tabular-nums opacity-85">
                                      Played {item.record.playsCount}x · {item.record.clearsCount} clears
                                      {item.record.bestTimeMs > 0
                                        ? ` · PB ${formatRecordTimeMs(item.record.bestTimeMs)}`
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
                                  className="p-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white cursor-pointer shrink-0"
                                  title="Play"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-2.5 lg:pl-4">
                            {playedPageItems.slice(3, 6).map((item) => (
                              <div
                                key={item.record.mapId}
                                className={`${glassSubtle} p-3 flex items-center justify-between gap-3`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-20 h-12 rounded-xl overflow-hidden border border-white/60 dark:border-white/20 shrink-0">
                                    <MapThumbnail map={item.map} compact className="w-full h-full" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-black truncate">{item.map.title}</div>
                                    <div className="text-[11px] opacity-75 truncate">
                                      By {item.map.authorName || item.record.authorName || 'Creator'} ·{' '}
                                      {item.map.theme || item.record.mapTheme || 'Grassland'}
                                    </div>
                                    <div className="text-[11px] font-bold tabular-nums opacity-85">
                                      Played {item.record.playsCount}x · {item.record.clearsCount} clears
                                      {item.record.bestTimeMs > 0
                                        ? ` · PB ${formatRecordTimeMs(item.record.bestTimeMs)}`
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
                                  className="p-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white cursor-pointer shrink-0"
                                  title="Play"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SPREAD 5: WORLD RECORDS & CREATIONS */}
                  {currentSpread.bookmarkId === 'records' && (
                    <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 py-4 flex-1">
                      {/* Left Page: World Records & Worlds */}
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Crown className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                            <h3 className="text-sm font-black">
                              World Records Held ({data.worldRecordsHeld.length})
                            </h3>
                          </div>
                          {data.worldRecordsHeld.length === 0 ? (
                            <p className="text-xs opacity-75">
                              Beat the fastest verified run on any map to claim a World Record.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {data.worldRecordsHeld.slice(0, 3).map((wr) => (
                                <div
                                  key={wr.map.id}
                                  className={`${glassSubtle} px-3 py-2 flex items-center justify-between gap-2`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-black truncate">{wr.map.title}</div>
                                    <div className="text-[11px] opacity-75 tabular-nums">
                                      {wr.holdsStandardWr && wr.map.worldRecordTimeMs
                                        ? `Std ${formatRecordTimeMs(wr.map.worldRecordTimeMs)}`
                                        : ''}
                                      {wr.holdsStandardWr && wr.holdsPetWr ? ' · ' : ''}
                                      {wr.holdsPetWr && wr.map.petWorldRecordTimeMs
                                        ? `Pet ${formatRecordTimeMs(wr.map.petWorldRecordTimeMs)}`
                                        : ''}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onPlayMap(wr.map);
                                    }}
                                    className={`${glassInteractive} px-2.5 py-1 text-[11px] font-bold shrink-0`}
                                  >
                                    Play
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                            <h3 className="text-sm font-black">
                              Worlds Created ({data.myWorlds.length})
                            </h3>
                          </div>
                          {data.myWorlds.length === 0 ? (
                            <p className="text-xs opacity-75">No Worlds created yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {data.myWorlds.slice(0, 2).map((w) => (
                                <div
                                  key={w.id}
                                  className={`${glassSubtle} px-3 py-2 flex items-center justify-between gap-2`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-black truncate">{w.title}</div>
                                    <div className="text-[11px] opacity-75 tabular-nums">
                                      {w.levels.length} stages · {w.playCount || 0} plays
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      onPlayWorld(w);
                                    }}
                                    className={`${glassInteractive} px-2.5 py-1 text-[11px] font-bold shrink-0`}
                                  >
                                    Open
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Page: Add-Ons, Plugins & Party Stats */}
                      <div className="space-y-4 lg:pl-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Package className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                            <h3 className="text-sm font-black">
                              Add-Ons By {displayName} ({data.myAddons.length})
                            </h3>
                          </div>
                          {data.myAddons.length === 0 ? (
                            <p className="text-xs opacity-75">No published add-ons yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {data.myAddons.slice(0, 3).map((addon) => (
                                <div key={addon.id} className={`${glassSubtle} px-3 py-2`}>
                                  <div className="text-xs font-black truncate">{addon.title}</div>
                                  <div className="text-[11px] opacity-75 tabular-nums">
                                    {addon.elements.length} blocks · {addon.installCount} installs ·{' '}
                                    {addon.likesCount} likes
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {(advancedPluginsEnabled || data.myPlugins.length > 0) && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Blocks className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                              <h3 className="text-sm font-black">
                                Plugins Created ({data.myPlugins.length})
                              </h3>
                            </div>
                            {data.myPlugins.slice(0, 2).map((pl) => (
                              <div key={pl.id} className={`${glassSubtle} px-3 py-2`}>
                                <div className="text-xs font-black truncate">{pl.title}</div>
                                <div className="text-[11px] opacity-75 tabular-nums">
                                  {pl.items.length} items · {pl.installCount} installs
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className={`${glassSubtle} p-3`}>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-75">
                              <Swords className="w-3.5 h-3.5" />
                              <span>Parties Played</span>
                            </div>
                            <div className="text-lg font-black tabular-nums mt-0.5">
                              {data.stats.partiesPlayed}
                            </div>
                          </div>
                          <div className={`${glassSubtle} p-3`}>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-75">
                              <Award className="w-3.5 h-3.5" />
                              <span>Party Wins</span>
                            </div>
                            <div className="text-lg font-black tabular-nums mt-0.5">
                              {data.stats.partiesWon}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SPREAD 6: PETS, WALLET & MOST VISITED PAGES */}
                  {currentSpread.bookmarkId === 'pets' && (
                    <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 py-4 flex-1">
                      {/* Left Page: Wallet, Equipped Pets & Visited Pages */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Coins className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                            <h3 className="text-sm font-black">
                              {data.stats.coins.toLocaleString()} Coins ·{' '}
                              {data.stats.ownedPetsCount} Pets
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onOpenPets();
                            }}
                            className={`${glassInteractive} px-3 py-1.5 text-xs font-bold`}
                          >
                            Open Pets
                          </button>
                        </div>

                        {data.equippedPets.length > 0 && (
                          <div className="flex flex-wrap gap-2.5">
                            {data.equippedPets.map(({ instance, definition }) => (
                              <div
                                key={instance.instanceId}
                                className={`${glassSubtle} px-3 py-2 flex items-center gap-2.5`}
                              >
                                <PetVisual petId={definition.id} size={32} />
                                <div>
                                  <div className="text-xs font-black">{definition.name}</div>
                                  <div className="text-[10px] opacity-75">
                                    Equipped · {definition.rarityLabel}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                            <h3 className="text-sm font-black">Most Visited Pages</h3>
                          </div>
                          {data.topPages.length === 0 ? (
                            <p className="text-xs opacity-75">
                              Browse pages around the app to see your personal page activity here.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {data.topPages.slice(0, 4).map((pg) => (
                                <div
                                  key={pg.pageKey}
                                  className={`${glassSubtle} px-3 py-2 flex items-center justify-between gap-2`}
                                >
                                  <span className="text-xs font-black truncate">{pg.pageLabel}</span>
                                  <span className="text-[11px] font-bold tabular-nums opacity-80 shrink-0">
                                    {pg.totalViews}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Page: Owned Pet Compendium */}
                      <div className="space-y-3 lg:pl-4">
                        <div className="flex items-center gap-2">
                          <PawPrint className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                          <h3 className="text-sm font-black">
                            Pet Collection ({ownedPetSummary.length} species)
                          </h3>
                        </div>

                        {ownedPetSummary.length === 0 ? (
                          <div className={`${glassSubtle} p-6 text-center space-y-2.5`}>
                            <p className="text-xs font-semibold opacity-80">
                              No pets hatched yet.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onOpenPets();
                              }}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
                            >
                              Hatch First Pet
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2.5">
                            {ownedPetSummary.slice(0, 8).map((entry) => {
                              const def = getPetById(entry.petId);
                              if (!def) return null;
                              return (
                                <div
                                  key={entry.petId}
                                  className={`${glassSubtle} p-2.5 flex items-center gap-2.5`}
                                >
                                  <PetVisual petId={def.id} size={34} />
                                  <div className="min-w-0">
                                    <div className="text-xs font-black truncate">
                                      {def.name}
                                      {entry.count > 1 ? ` x${entry.count}` : ''}
                                    </div>
                                    <div className="text-[10px] opacity-75">
                                      {def.rarityLabel} · {def.strength} STR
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

                  {/* Bottom Page Footer Navigation Hint */}
                  <div className="relative z-10 flex items-center justify-between pt-3 border-t border-white/40 dark:border-white/15 text-[11px] font-bold opacity-75">
                    <span>
                      {safeSpreadIndex === 0
                        ? 'Use arrows or bookmarks above to flip pages'
                        : `Section: ${
                            BOOKMARK_DEFS.find((b) => b.id === currentSpread.bookmarkId)?.label ||
                            'Passport'
                          }`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {bookSpreads.map((sp, idx) => (
                        <button
                          key={sp.id}
                          type="button"
                          aria-label={`Turn to ${sp.title}`}
                          onClick={() =>
                            turnToSpread(idx, idx >= safeSpreadIndex ? 'next' : 'prev')
                          }
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === safeSpreadIndex
                              ? 'w-5 bg-emerald-600 dark:bg-emerald-400'
                              : 'w-2 bg-slate-700/35 hover:bg-slate-800/65 dark:bg-white/35 dark:hover:bg-white/65'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Page Arrow */}
          <button
            type="button"
            onClick={handleNextSpread}
            aria-label="Next passport book page"
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl backdrop-blur-2xl bg-white/45 hover:bg-white/70 dark:bg-white/12 dark:hover:bg-white/25 border border-white/75 dark:border-white/25 flex items-center justify-center shadow-lg active:scale-95 transition cursor-pointer shrink-0 z-30"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Hanging Ribbon Bookmark Tail Peeking Out the Bottom Spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none flex justify-center -mt-1 relative z-20"
        >
          <svg width="30" height="26" viewBox="0 0 26 22" className="drop-shadow-md">
            <polygon
              points="3,0 23,0 23,21 13,14 3,21"
              fill="rgba(225, 29, 72, 0.88)"
              stroke="rgba(255,255,255,0.7)"
              strokeWidth="1.2"
            />
            <line x1="13" y1="0" x2="13" y2="14" stroke="rgba(251, 191, 36, 0.75)" strokeWidth="1.5" />
          </svg>
        </div>
      </div>

      {/* Inline Avatar Customizer Modal */}
      {showCustomizer && (
        <AvatarCustomizer
          avatar={avatar}
          onChange={onUpdateAvatar}
          onClose={() => setShowCustomizer(false)}
          zIndexClass="z-[70]"
        />
      )}
    </FullScreenGlassShell>
  );
};
