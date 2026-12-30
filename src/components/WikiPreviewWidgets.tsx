import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Apple,
  Award,
  BookOpen,
  Calendar,
  Check,
  Coins,
  Compass,
  Copy,
  Cpu,
  Crown,
  Download,
  ExternalLink,
  Film,
  Flame,
  Gamepad2,
  Globe,
  Hammer,
  History,
  Layers,
  Link2,
  Map as MapIcon,
  MessageSquare,
  Monitor,
  Music,
  Package,
  Palette,
  PawPrint,
  Puzzle,
  RefreshCw,
  Rocket,
  Search,
  Server,
  Shield,
  Skull,
  Smartphone,
  Sparkles,
  Store,
  Terminal,
  Trees,
  Trophy,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  GameMap,
  LeaderboardEntry,
  ThemeType,
} from '../types';
import {
  WIKI_CATEGORIES,
  WikiCategoryId,
  WikiPageEntry,
  tokenizeWikiLinks,
} from '../services/wikiService';
import { CORE_PALETTE_CATEGORIES, ELEMENT_PALETTE } from '../services/elementCatalog';
import { OFFICIAL_EXTENSIONS } from '../services/extensionService';
import {
  BUILTIN_CHRISTMAS_ADDON,
  BUILTIN_HALLOWEEN_ADDON,
  BUILTIN_THANKSGIVING_ADDON,
} from '../services/addonService';
import { CUBIO_DEFAULT_AVATAR, ZUBIO_DEFAULT_AVATAR } from '../services/cubioService';
import { resolveSingleThemePalette } from '../services/themeRenderer';
import { VERSION_HISTORY, VersionEntry } from './VersionLogModal';
import { ElementThumbnail } from './ElementThumbnail';
import { AvatarRenderer } from './AvatarRenderer';
import { DancingAvatar } from './DancingAvatar';
import { CubioTrailerCard } from './CubioTrailerCard';
import { CUBIOFEST_DAYS } from '../services/cubiofestService';
import { DAILY_REWARD_SCHEDULE, EGG_CATALOG, PET_CATALOG } from '../services/petCatalog';
import { FEED_CATEGORIES } from '../services/myFeedService';
import { BIOME_LABELS } from '../services/survivalWorldGen';
import { SURVIVAL_RULE_INFO } from '../services/survivalService';
import { ZUBIO_WORLD_NODES } from '../services/zubioCampaign';
import { fetchLeaderboardEntries, sortLeaderboardEntries } from '../services/leaderboardService';
import { fetchAllExploreMaps, formatRecordTimeMs } from '../services/mapStorage';

const GLASS_CARD =
  'rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/45 border border-white/60 dark:border-white/15 shadow-lg';
const GLASS_SUBCARD =
  'rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/55 dark:border-white/15';

const BUILTIN_THEME_NAMES: ThemeType[] = [
  'Grassland',
  'Volcano',
  'Cyber',
  'Underground',
  'Halloween',
  'Christmas',
  'Thanksgiving',
  'Cosmic',
  'New World',
  'Paper',
  'Retro',
  'Moon Light Hills',
];

const THEME_NOTES: Record<string, string> = {
  Grassland: 'Sunny sky gradients, fluffy clouds, rolling hills, green grass tops, and wooden platforms.',
  Volcano: 'Glowing magma horizons, ember particles, volcanic spires, obsidian dirt, and glowing orange grass rims.',
  Cyber: 'Deep midnight grid, neon cyan celestial star, city skyline silhouettes, and laser-lit platforms.',
  Underground:
    'Cavern backdrop accented with sparse glowing multi-color crystals embedded in the grass and dirt, tall glowing crystal spike trees, and crumble tiles that shatter into glowing crystal shards when they fall.',
  Halloween: 'Moonlit violet-orange night sky, eerie spores, spooky hills, and carved jack-o-lantern hues.',
  Christmas: 'Frosted winter twilight, falling snow particles, snowdrift hills, icy rim grass, and festive red/green accents.',
  Thanksgiving: 'Golden harvest dusk, falling autumn leaves, amber dunes, warm chestnut earth, and pilgrim gold.',
  Cosmic: 'Deep space nebula, ringed planet, stardust sky, and iridescent astral platforms.',
  'New World': 'Atmospheric turquoise sky, crisp modern silhouettes, emerald turf, and clean brushed stone.',
  Paper: 'Hand-sketched white notebook paper lines, charcoal outlines, and monochrome ink shading (Cubio PaperWhite).',
  Retro: '8-bit arcade pixel palette, blocky dithering, high-contrast sky bands, and vintage cartridge charm (Cubio Retro).',
  'Moon Light Hills':
    'Developer Theme (for game devs Adrian_ & Cubio): cartoony dark night sky with a crescent moon, parallax snow mountains and flower-dotted hills moving continuously across the map, wavy earth strata, riveted steel platforms, bold black outlines on everything, and interactive spring-physics grass blades that sway in the wind and flatten underfoot.',
};

const QUICK_PREVIEW_THEMES: ThemeType[] = [
  'Grassland',
  'Underground',
  'Volcano',
  'Cyber',
  'Christmas',
  'Paper',
  'Retro',
  'Moon Light Hills',
];

// ============================================================================
// Bright-Orange Wiki Cross-Link Text Renderer
// ============================================================================

export const WikiRichText: React.FC<{
  text: string;
  currentSlug?: string;
  onNavigate: (slug: string) => void;
  className?: string;
}> = ({ text, currentSlug, onNavigate, className = '' }) => {
  const tokens = useMemo(() => tokenizeWikiLinks(text, currentSlug), [text, currentSlug]);

  return (
    <span className={className}>
      {tokens.map((tok, idx) =>
        tok.type === 'link' && tok.targetSlug ? (
          <a
            key={`${tok.targetSlug}-${idx}`}
            href={`/wiki/${tok.targetSlug}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(tok.targetSlug!);
            }}
            className="font-black text-[#ff6b00] dark:text-[#ff8533] hover:text-[#ff944d] underline decoration-[#ff6b00]/70 decoration-2 underline-offset-2 transition-colors cursor-pointer"
          >
            {tok.value}
          </a>
        ) : (
          <React.Fragment key={idx}>{tok.value}</React.Fragment>
        )
      )}
    </span>
  );
};

// ============================================================================
// Custom Vector Icons for Special Space / Rainbow Items
// ============================================================================

export const CustomWikiArtworkSvg: React.FC<{
  id: NonNullable<WikiPageEntry['customVisualId']>;
  size?: number;
}> = ({ id, size = 40 }) => {
  switch (id) {
    case 'rainbow-block':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 drop-shadow">
          <defs>
            <linearGradient id="rbBlockGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="22%" stopColor="#f59e0b" />
              <stop offset="44%" stopColor="#eab308" />
              <stop offset="65%" stopColor="#22c55e" />
              <stop offset="82%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="52" height="52" rx="12" fill="url(#rbBlockGrad)" stroke="#ffffff" strokeWidth="3" />
          <rect x="14" y="14" width="36" height="14" rx="6" fill="rgba(255,255,255,0.35)" />
          <path d="M22 40 L32 28 L42 40 Z" fill="rgba(255,255,255,0.65)" />
        </svg>
      );
    case 'rainbow-coin':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 drop-shadow">
          <defs>
            <linearGradient id="rbCoinGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="35%" stopColor="#facc15" />
              <stop offset="68%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="24" fill="url(#rbCoinGrad)" stroke="#ffffff" strokeWidth="3" />
          <circle cx="32" cy="32" r="16" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2.5" />
          <rect x="28" y="21" width="8" height="22" rx="4" fill="#ffffff" />
        </svg>
      );
    case 'blueboin':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 drop-shadow">
          <defs>
            <radialGradient id="blueboinGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="55%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="24" fill="url(#blueboinGrad)" stroke="#e0f2fe" strokeWidth="3" />
          <path d="M32 16 L43 32 L32 48 L21 32 Z" fill="#ffffff" fillOpacity="0.88" />
          <circle cx="32" cy="32" r="5" fill="#0284c7" />
        </svg>
      );
    case 'rocket-thruster':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 drop-shadow">
          <path d="M32 6 C44 18 46 34 42 46 L22 46 C18 34 20 18 32 6 Z" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="32" cy="25" r="6" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
          <path d="M22 36 L12 46 L22 46 Z" fill="#ef4444" />
          <path d="M42 36 L52 46 L42 46 Z" fill="#ef4444" />
          <path d="M26 46 L32 60 L38 46 Z" fill="#f97316" />
          <path d="M29 46 L32 55 L35 46 Z" fill="#fde047" />
        </svg>
      );
    case 'alien-drone':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 drop-shadow">
          <ellipse cx="32" cy="26" rx="14" ry="12" fill="#86efac" stroke="#166534" strokeWidth="2.5" />
          <ellipse cx="32" cy="34" rx="26" ry="9" fill="#94a3b8" stroke="#1e293b" strokeWidth="2.5" />
          <circle cx="18" cy="34" r="3" fill="#22d3ee" />
          <circle cx="32" cy="35" r="3" fill="#f43f5e" />
          <circle cx="46" cy="34" r="3" fill="#22d3ee" />
          <path d="M26 24 A6 6 0 0 1 38 24" stroke="#ffffff" strokeWidth="2" fill="none" />
        </svg>
      );
    case 'fuel-cell':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 drop-shadow">
          <rect x="18" y="12" width="28" height="44" rx="7" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
          <rect x="26" y="6" width="12" height="6" rx="2" fill="#94a3b8" />
          <rect x="23" y="22" width="18" height="28" rx="4" fill="#22d3ee" />
          <path d="M34 25 L26 37 H32 L30 47 L38 35 H32 Z" fill="#fef08a" />
        </svg>
      );
  }
};

// ============================================================================
// Category Icon Resolver (Zero Emojis)
// ============================================================================

function getSpecialIcon(page: WikiPageEntry): React.ReactNode {
  const iconCls = 'w-5 h-5';
  const slug = page.slug;
  if (slug === 'cubio-paperwhite') return <BookOpen className={iconCls} />;
  if (slug === 'cubio-new-world') return <Compass className={iconCls} />;
  if (slug === 'cubio-retro') return <Gamepad2 className={iconCls} />;
  if (slug === 'modes' || slug === 'game-modes') return <Layers className={iconCls} />;
  if (slug === 'project-stitch') return <Sparkles className={iconCls} />;
  if (slug === 'cubiomas-2026' || slug === '12-days-of-cubiofest') return <Calendar className={iconCls} />;
  if (slug === 'mini-mashups') return <Zap className={iconCls} />;
  if (slug === 'addons') return <Package className={iconCls} />;
  if (slug === 'plugins') return <Wrench className={iconCls} />;
  if (slug === 'extensions') return <Puzzle className={iconCls} />;
  if (slug === 'cubio-parental-service') return <Shield className={iconCls} />;
  if (slug === 'pets') return <PawPrint className={iconCls} />;
  if (slug === 'pet-market') return <Store className={iconCls} />;
  if (slug === 'survive') return <Trees className={iconCls} />;
  if (slug === 'cubio-servers') return <Server className={iconCls} />;
  if (slug === 'download-cubio') return <Download className={iconCls} />;
  if (slug === 'sound-editor') return <Music className={iconCls} />;
  if (slug === 'version-history') return <History className={iconCls} />;
  if (slug === 'tutorial') return <BookOpen className={iconCls} />;
  if (slug === 'cubio-chat') return <MessageSquare className={iconCls} />;
  if (slug === 'cubio-links' || slug === 'other-links') return <Link2 className={iconCls} />;
  if (slug === 'my-cubio-feed') return <Flame className={iconCls} />;
  if (slug === 'themes') return <Palette className={iconCls} />;
  if (slug === 'level-editor') return <Hammer className={iconCls} />;
  if (slug === 'cubio-ai') return <Cpu className={iconCls} />;
  if (slug === 'cubio-beta') return <Rocket className={iconCls} />;
  if (slug === 'trailer') return <Film className={iconCls} />;
  if (slug === 'merge-accounts' || slug === 'transfer-maps') return <RefreshCw className={iconCls} />;
  if (slug === 'parties' || slug === 'rooms') return <Users className={iconCls} />;
  if (slug === 'cubio-search') return <Search className={iconCls} />;
  if (slug === 'coins') return <Coins className={iconCls} />;
  if (slug === 'world-records' || slug === 'pet-world-records') return <Trophy className={iconCls} />;
  if (slug === 'death-animation') return <Skull className={iconCls} />;
  if (slug === 'the-forums') return <Globe className={iconCls} />;

  const catMeta = WIKI_CATEGORIES.find((c) => c.id === page.category);
  if (catMeta?.id === 'hazards-enemies') return <Flame className={iconCls} />;
  if (catMeta?.id === 'gameplay-goals') return <Award className={iconCls} />;
  return <MapIcon className={iconCls} />;
}

export const WikiItemIcon: React.FC<{
  page: WikiPageEntry;
  size?: number;
}> = ({ page, size = 40 }) => {
  if (page.elementType) {
    return (
      <div
        className="rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/15 flex items-center justify-center shrink-0 shadow-sm overflow-hidden"
        style={{ width: size, height: size }}
      >
        <ElementThumbnail type={page.elementType} size={Math.max(22, size - 8)} />
      </div>
    );
  }

  if (page.characterId === 'cubio') {
    return (
      <div
        className="rounded-xl backdrop-blur-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center shrink-0 shadow-sm"
        style={{ width: size, height: size }}
      >
        <AvatarRenderer avatar={CUBIO_DEFAULT_AVATAR} size={Math.round(size * 0.7)} />
      </div>
    );
  }

  if (page.characterId === 'zubio') {
    return (
      <div
        className="rounded-xl backdrop-blur-xl bg-purple-500/20 border border-purple-400/50 flex items-center justify-center shrink-0 shadow-sm"
        style={{ width: size, height: size }}
      >
        <AvatarRenderer avatar={ZUBIO_DEFAULT_AVATAR} size={Math.round(size * 0.7)} />
      </div>
    );
  }

  if (page.characterId === 'twin') {
    const mini = Math.max(14, Math.round(size * 0.42));
    return (
      <div
        className="rounded-xl backdrop-blur-xl bg-gradient-to-br from-orange-500/25 to-purple-500/25 border border-white/60 dark:border-white/20 flex items-center justify-center gap-0.5 shrink-0 shadow-sm px-1"
        style={{ width: size, height: size }}
      >
        <AvatarRenderer avatar={CUBIO_DEFAULT_AVATAR} size={mini} />
        <AvatarRenderer avatar={ZUBIO_DEFAULT_AVATAR} size={mini} />
      </div>
    );
  }

  if (page.customVisualId) {
    return (
      <div
        className="rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/15 flex items-center justify-center shrink-0 shadow-sm"
        style={{ width: size, height: size }}
      >
        <CustomWikiArtworkSvg id={page.customVisualId} size={Math.round(size * 0.78)} />
      </div>
    );
  }

  const catColor = WIKI_CATEGORIES.find((c) => c.id === page.category)?.accentColor || '#f97316';
  return (
    <div
      className="rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/15 flex items-center justify-center shrink-0 shadow-sm text-slate-900 dark:text-white"
      style={{
        width: size,
        height: size,
        boxShadow: `inset 0 0 14px ${catColor}33`,
      }}
    >
      {getSpecialIcon(page)}
    </div>
  );
};

// ============================================================================
// Live World Records & Pet World Records Stat Widgets
// ============================================================================

const LiveWorldRecordsWidget: React.FC<{
  mode: 'world' | 'pet';
  onOpenAppRoute?: (path: string) => void;
}> = ({ mode, onOpenAppRoute }) => {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [maps, setMaps] = useState<GameMap[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const loadData = async (force = false) => {
    setLoading(true);
    try {
      const [lb, allMaps] = await Promise.all([
        fetchLeaderboardEntries(force).catch(() => []),
        fetchAllExploreMaps(force).catch(() => []),
      ]);
      setEntries(lb);
      setMaps(allMaps);
      setLastUpdated(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(false);
  }, [mode]);

  if (mode === 'world') {
    const verifiedMaps = maps.filter((m) => m.verified);
    const wrMaps = maps
      .filter((m) => typeof m.worldRecordTimeMs === 'number' && m.worldRecordTimeMs > 0)
      .sort((a, b) => (a.worldRecordTimeMs || 0) - (b.worldRecordTimeMs || 0));
    const holders = sortLeaderboardEntries(entries, 'worldRecords').slice(0, 12);
    const fastestMs = wrMaps[0]?.worldRecordTimeMs;

    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-400/40">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">Live World Record Stats</h3>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lastUpdated ? `Synced at ${lastUpdated}` : 'Loading live Firestore leaderboard telemetry...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData(true)}
              className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-black text-slate-800 dark:text-white hover:bg-white/75 dark:hover:bg-white/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {onOpenAppRoute && (
              <button
                type="button"
                onClick={() => onOpenAppRoute('/leaderboards')}
                className="px-3 py-1.5 rounded-xl bg-[#ff6b00] hover:bg-[#ff8533] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow"
              >
                Open Leaderboards
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={`${GLASS_SUBCARD} p-3`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Verified Maps
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {loading ? '...' : verifiedMaps.length}
            </div>
          </div>
          <div className={`${GLASS_SUBCARD} p-3`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Active WRs
            </div>
            <div className="text-2xl font-black text-[#ff6b00] dark:text-[#ff8533] mt-0.5">
              {loading ? '...' : wrMaps.length}
            </div>
          </div>
          <div className={`${GLASS_SUBCARD} p-3`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              WR Holders
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {loading ? '...' : sortLeaderboardEntries(entries, 'worldRecords').length}
            </div>
          </div>
          <div className={`${GLASS_SUBCARD} p-3`}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Fastest Clear
            </div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-300 mt-0.5">
              {loading ? '...' : fastestMs ? formatRecordTimeMs(fastestMs) : 'N/A'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`${GLASS_SUBCARD} p-4 space-y-2.5`}>
            <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" /> Top World Record Holders
            </div>
            {loading ? (
              <p className="text-xs font-semibold opacity-70">Fetching holders...</p>
            ) : holders.length === 0 ? (
              <p className="text-xs font-semibold opacity-70">No live World Records recorded yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {holders.map((h, i) => (
                  <div
                    key={h.playerId}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/35 dark:bg-white/5 border border-white/40 dark:border-white/10 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 text-center font-black text-slate-600 dark:text-slate-300">#{i + 1}</span>
                      <AvatarRenderer avatar={h.avatar} size={22} />
                      <span className="font-black text-slate-900 dark:text-white truncate">{h.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {h.bestWorldRecordMs ? (
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          Best {formatRecordTimeMs(h.bestWorldRecordMs)}
                        </span>
                      ) : null}
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-200 font-black">
                        {h.worldRecordsCount} WR
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`${GLASS_SUBCARD} p-4 space-y-2.5`}>
            <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-sky-500" /> Fastest Map World Records
            </div>
            {loading ? (
              <p className="text-xs font-semibold opacity-70">Fetching records...</p>
            ) : wrMaps.length === 0 ? (
              <p className="text-xs font-semibold opacity-70">No verified map records found yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {wrMaps.slice(0, 12).map((m, i) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/35 dark:bg-white/5 border border-white/40 dark:border-white/10 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-slate-900 dark:text-white truncate">
                        #{i + 1} {m.title}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                        Holder: {m.worldRecordHolderName || 'Player'}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 font-black shrink-0">
                      {formatRecordTimeMs(m.worldRecordTimeMs || 0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Pet World Records live view
  const petWrMaps = maps
    .filter((m) => typeof m.petWorldRecordTimeMs === 'number' && m.petWorldRecordTimeMs > 0)
    .sort((a, b) => (a.petWorldRecordTimeMs || 0) - (b.petWorldRecordTimeMs || 0));

  const petHoldersMap = new Map<string, { name: string; count: number; fastestMs: number; pets: string }>();
  for (const m of petWrMaps) {
    const holderName = (m.petWorldRecordHolderName || 'Player').trim();
    const key = holderName.toLowerCase();
    const t = m.petWorldRecordTimeMs || 0;
    const prev = petHoldersMap.get(key);
    if (!prev) {
      petHoldersMap.set(key, {
        name: holderName,
        count: 1,
        fastestMs: t,
        pets: m.petWorldRecordPetsLabel || 'Equipped Pets',
      });
    } else {
      prev.count += 1;
      if (t > 0 && t < prev.fastestMs) prev.fastestMs = t;
    }
  }
  const topPetHolders = Array.from(petHoldersMap.values()).sort(
    (a, b) => b.count - a.count || a.fastestMs - b.fastestMs
  );

  return (
    <div className={`${GLASS_CARD} p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-400/40">
            <PawPrint className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">Live Pet World Record Stats</h3>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {lastUpdated ? `Synced at ${lastUpdated}` : 'Loading live Firestore Pet World Records...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-black text-slate-800 dark:text-white hover:bg-white/75 dark:hover:bg-white/20 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {onOpenAppRoute && (
            <button
              type="button"
              onClick={() => onOpenAppRoute('/leaderboards')}
              className="px-3 py-1.5 rounded-xl bg-[#ff6b00] hover:bg-[#ff8533] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              Open Leaderboards
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className={`${GLASS_SUBCARD} p-3`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Maps with Pet WRs
          </div>
          <div className="text-2xl font-black text-[#ff6b00] dark:text-[#ff8533] mt-0.5">
            {loading ? '...' : petWrMaps.length}
          </div>
        </div>
        <div className={`${GLASS_SUBCARD} p-3`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Pet WR Holders
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
            {loading ? '...' : topPetHolders.length}
          </div>
        </div>
        <div className={`${GLASS_SUBCARD} p-3 col-span-2 sm:col-span-1`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Fastest Pet Clear
          </div>
          <div className="text-xl font-black text-purple-600 dark:text-purple-300 mt-0.5">
            {loading
              ? '...'
              : petWrMaps[0]?.petWorldRecordTimeMs
              ? formatRecordTimeMs(petWrMaps[0].petWorldRecordTimeMs)
              : 'N/A'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${GLASS_SUBCARD} p-4 space-y-2.5`}>
          <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-purple-500" /> Top Pet Record Holders
          </div>
          {loading ? (
            <p className="text-xs font-semibold opacity-70">Fetching holders...</p>
          ) : topPetHolders.length === 0 ? (
            <p className="text-xs font-semibold opacity-70">No Pet World Records recorded yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {topPetHolders.slice(0, 12).map((h, i) => (
                <div
                  key={h.name + i}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/35 dark:bg-white/5 border border-white/40 dark:border-white/10 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-black text-slate-900 dark:text-white truncate">
                      #{i + 1} {h.name}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                      Best: {formatRecordTimeMs(h.fastestMs)}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-700 dark:text-purple-200 font-black shrink-0">
                    {h.count} Pet WR
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${GLASS_SUBCARD} p-4 space-y-2.5`}>
          <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <PawPrint className="w-4 h-4 text-pink-500" /> Fastest Pet-Assisted Runs
          </div>
          {loading ? (
            <p className="text-xs font-semibold opacity-70">Fetching runs...</p>
          ) : petWrMaps.length === 0 ? (
            <p className="text-xs font-semibold opacity-70">Clear a map with pets equipped to claim the first Pet WR!</p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {petWrMaps.slice(0, 12).map((m, i) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/35 dark:bg-white/5 border border-white/40 dark:border-white/10 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-black text-slate-900 dark:text-white truncate">
                      #{i + 1} {m.title}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                      {m.petWorldRecordHolderName || 'Player'}
                      {m.petWorldRecordPetsLabel ? ` · Pets: ${m.petWorldRecordPetsLabel}` : ''}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-700 dark:text-purple-200 font-black shrink-0">
                    {formatRecordTimeMs(m.petWorldRecordTimeMs || 0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Download Helpers for Download Cubio Page
// ============================================================================

const CopyCommandButton: React.FC<{ command: string }> = ({ command }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input
        readOnly
        value={command}
        onFocus={(e) => e.currentTarget.select()}
        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900/75 text-white font-mono text-xs outline-none border border-white/20"
      />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(command);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          } catch {}
        }}
        className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
};

function downloadVersionManifest(v: VersionEntry): void {
  const payload = {
    app: 'Cubio',
    version: v.version,
    releaseDate: v.date,
    title: v.title,
    notes: v.items,
    webUrl: 'https://cubioplay.com',
    installers: {
      windows: 'https://cubioplay.com/downloads/Install-Cubio.bat',
      macos: 'https://cubioplay.com/downloads/install-cubio-mac.command',
      linux: 'https://cubioplay.com/downloads/install-cubio-linux.sh',
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cubio-${v.version.toLowerCase().replace(/[^a-z0-9.]+/g, '-')}-release.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// Main Visual Example & Dynamic Directory Renderer for Each Wiki Page
// ============================================================================

export const WikiVisualExample: React.FC<{
  page: WikiPageEntry;
  onNavigate: (slug: string) => void;
  onOpenAppRoute?: (path: string) => void;
}> = ({ page, onNavigate, onOpenAppRoute }) => {
  const [previewTheme, setPreviewTheme] = useState<ThemeType>(
    page.slug === 'crystal' || page.slug === 'underground' ? 'Underground' : 'Grassland'
  );

  // Reset default preview theme smoothly when changing item pages
  useEffect(() => {
    if (
      page.slug === 'snowman' ||
      page.slug === 'christmas-present' ||
      page.slug === 'christmas-tree' ||
      page.slug === 'candy-cane'
    ) {
      setPreviewTheme('Christmas');
    } else if (page.slug === 'pumpkin' || page.slug === 'jack-o-lantern') {
      setPreviewTheme('Halloween');
    } else if (
      page.slug === 'tom-turkey' ||
      page.slug === 'cornucopia' ||
      page.slug === 'pumpkin-pie' ||
      page.slug === 'hay-bale'
    ) {
      setPreviewTheme('Thanksgiving');
    } else if (page.slug === 'crumble-tile') {
      setPreviewTheme('Underground');
    } else {
      setPreviewTheme('Grassland');
    }
  }, [page.slug]);

  // 1. Element Live Preview Stage
  if (page.specialKind === 'element' && page.elementType) {
    const pal = resolveSingleThemePalette(previewTheme);
    const meta = ELEMENT_PALETTE.find((e) => e.type === page.elementType);
    const paletteCategoryLabel =
      CORE_PALETTE_CATEGORIES.find((c) => c.types.includes(page.elementType!))?.label ||
      WIKI_CATEGORIES.find((c) => c.id === page.category)?.title ||
      'Element';
    const isUnderground = previewTheme === 'Underground';

    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white">
              Interactive Visual Example
            </h3>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Preview how {page.title} renders inside different <WikiRichText text="Themes" currentSlug={page.slug} onNavigate={onNavigate} />.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PREVIEW_THEMES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPreviewTheme(t)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                  previewTheme === t
                    ? 'bg-[#ff6b00] text-white border-[#ff6b00] shadow'
                    : 'backdrop-blur-xl bg-white/45 dark:bg-white/10 text-slate-800 dark:text-slate-100 border-white/60 dark:border-white/15 hover:bg-white/70 dark:hover:bg-white/20'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Live Theme Scene Stage */}
        <div
          className="relative rounded-2xl overflow-hidden border border-white/50 dark:border-white/20 shadow-inner min-h-[175px] flex flex-col justify-between p-5"
          style={{
            background: `linear-gradient(180deg, ${pal.skyTop} 0%, ${pal.skyMid} 55%, ${pal.skyBottom} 100%)`,
          }}
        >
          {/* Celestial body */}
          {pal.celestialType !== 'none' && (
            <div
              className="absolute right-6 top-5 w-10 h-10 rounded-full opacity-80 pointer-events-none"
              style={{
                background: pal.celestialColor,
                boxShadow: `0 0 24px ${pal.celestialColor}`,
              }}
            />
          )}

          {/* Underground Crystal Accents when viewing Underground theme */}
          {isUnderground && (
            <div className="absolute inset-x-0 bottom-7 pointer-events-none flex justify-between px-8 opacity-90">
              <div
                className="w-3 h-7 rotate-[-8deg] rounded-t-sm"
                style={{
                  background: '#38bdf8',
                  boxShadow: '0 0 12px #38bdf8',
                  clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)',
                }}
              />
              <div
                className="w-2.5 h-5 rotate-[12deg]"
                style={{
                  background: '#e879f9',
                  boxShadow: '0 0 12px #e879f9',
                  clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)',
                }}
              />
              <div
                className="w-3.5 h-8 rotate-[6deg]"
                style={{
                  background: '#4ade80',
                  boxShadow: '0 0 12px #4ade80',
                  clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)',
                }}
              />
            </div>
          )}

          <div className="relative z-10 flex flex-wrap items-center gap-5 my-auto">
            <div className="p-3 rounded-2xl backdrop-blur-md bg-black/25 border border-white/25 shadow-xl">
              <ElementThumbnail type={page.elementType} size={84} themePalette={pal} />
            </div>

            <div className="rounded-2xl backdrop-blur-xl bg-black/45 border border-white/20 px-4 py-3 text-white space-y-1 max-w-md">
              <div className="text-sm font-black tracking-tight">{page.title}</div>
              <div className="text-xs font-semibold text-white/85">
                Theme: {previewTheme}
                {meta ? ` · Category: ${paletteCategoryLabel} · Default Size: ${meta.defaultW}x${meta.defaultH}px` : ''}
              </div>
              {isUnderground && (
                <div className="text-[11px] font-bold text-cyan-200">
                  Underground Note: Sparse glowing random-color crystals sprout across grass and dirt, trees become crystal spikes, and falling crumble tiles shatter into crystal shards.
                </div>
              )}
            </div>
          </div>

          {/* Ground Strip */}
          <div className="absolute inset-x-0 bottom-0 h-8 pointer-events-none">
            <div className="h-2.5 w-full" style={{ background: pal.grassTopColor }} />
            <div className="h-5.5 w-full" style={{ background: pal.groundColor }} />
          </div>
        </div>
      </div>
    );
  }

  // 2. Custom Space / Rainbow Artwork Showcase
  if (page.specialKind === 'custom-visual' && page.customVisualId) {
    return (
      <div className={`${GLASS_CARD} p-5`}>
        <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-3">
          Visual Example
        </div>
        <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-slate-900/80 via-indigo-950/75 to-slate-900/85 border border-white/25 p-6 flex flex-col sm:flex-row items-center gap-6 text-white">
          <div className="p-4 rounded-3xl backdrop-blur-xl bg-white/10 border border-white/25 shadow-2xl">
            <CustomWikiArtworkSvg id={page.customVisualId} size={96} />
          </div>
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="text-lg font-black">{page.title}</div>
            <div className="text-xs sm:text-sm font-semibold text-white/85 max-w-xl">
              <WikiRichText text={page.summary} currentSlug={page.slug} onNavigate={onNavigate} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Character Showcase (Cubio / Zubio / Cubio & Zubio)
  if (page.specialKind === 'character') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
          Character Example
        </div>
        <div className="rounded-2xl backdrop-blur-xl bg-gradient-to-br from-orange-500/20 via-amber-400/15 to-purple-500/25 border border-white/55 dark:border-white/20 p-6 flex flex-wrap items-center justify-center sm:justify-start gap-8">
          {(page.characterId === 'cubio' || page.characterId === 'twin') && (
            <div className="flex flex-col items-center gap-2">
              <DancingAvatar avatar={CUBIO_DEFAULT_AVATAR} size={74} showMusicNotes rank={0} />
              <span className="text-xs font-black text-slate-900 dark:text-white">Cubio (#f97316)</span>
            </div>
          )}
          {(page.characterId === 'zubio' || page.characterId === 'twin') && (
            <div className="flex flex-col items-center gap-2">
              <DancingAvatar avatar={ZUBIO_DEFAULT_AVATAR} size={74} showMusicNotes rank={1} />
              <span className="text-xs font-black text-slate-900 dark:text-white">Zubio (#9333ea)</span>
            </div>
          )}
          <div className="flex-1 min-w-[220px] space-y-2">
            <div className="text-base font-black text-slate-900 dark:text-white">{page.title}</div>
            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
              <WikiRichText text={page.summary} currentSlug={page.slug} onNavigate={onNavigate} />
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 4. Campaign Showcase (Cubio PaperWhite, Cubio New World, Cubio Retro)
  if (page.specialKind === 'campaign') {
    const themeName: ThemeType =
      page.campaignId === 'paperwhite'
        ? 'Paper'
        : page.campaignId === 'retro'
        ? 'Retro'
        : 'New World';
    const pal = resolveSingleThemePalette(themeName);

    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
          Campaign Stage Visual Example
        </div>
        <div
          className="relative rounded-2xl overflow-hidden border border-white/50 dark:border-white/20 p-6 min-h-[150px] flex flex-col justify-between"
          style={{
            background: `linear-gradient(180deg, ${pal.skyTop} 0%, ${pal.skyMid} 55%, ${pal.skyBottom} 100%)`,
          }}
        >
          <div className="flex flex-wrap items-center gap-5 relative z-10">
            <div className="p-3 rounded-2xl backdrop-blur-md bg-white/30 dark:bg-black/30 border border-white/40">
              <AvatarRenderer avatar={CUBIO_DEFAULT_AVATAR} size={52} />
            </div>
            <div className="p-2.5 rounded-2xl backdrop-blur-md bg-white/30 dark:bg-black/30 border border-white/40">
              <ElementThumbnail type="flag" size={48} themePalette={pal} />
            </div>
            <div className="rounded-2xl backdrop-blur-xl bg-black/50 border border-white/20 px-4 py-3 text-white max-w-md">
              <div className="text-sm font-black">{page.title}</div>
              <div className="text-xs font-semibold text-white/85 mt-0.5">
                Signature Theme: {themeName}
              </div>
            </div>
          </div>
          <div className="h-3 mt-4 rounded-full overflow-hidden flex border border-white/30">
            <div className="w-1/2" style={{ background: pal.grassTopColor }} />
            <div className="w-1/2" style={{ background: pal.platformColor }} />
          </div>
        </div>
      </div>
    );
  }

  // 5. Trailer Video Embed
  if (page.specialKind === 'trailer') {
    return (
      <div className="space-y-3">
        <CubioTrailerCard variant="settings" />
      </div>
    );
  }

  // 6. Cubio Beta Legacy Archive
  if (page.specialKind === 'cubio-beta') {
    return (
      <div className={`${GLASS_CARD} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-lg shrink-0">
            <Rocket className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">Cubio Beta (Original Early Builds Archive)</h3>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Old legacy code from when Cubio was first made, hosted on GitHub (not a beta of Version 7.0)
            </p>
            <p className="text-[11px] font-mono text-[#ff6b00] dark:text-[#ff8533] mt-0.5">
              https://git123hub496.github.io/CubioBeta/
            </p>
          </div>
        </div>
        <a
          href="https://git123hub496.github.io/CubioBeta/"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-2.5 rounded-2xl bg-[#ff6b00] hover:bg-[#ff8533] text-white text-sm font-black inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer shrink-0"
        >
          <ExternalLink className="w-4 h-4" /> Open Cubio Beta
        </a>
      </div>
    );
  }

  // 7. All Themes Visual Gallery
  if (page.specialKind === 'themes-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Every Built-In Theme & Visual Appearance
          </h3>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Live palette previews for all {BUILTIN_THEME_NAMES.length} built-in themes in the{' '}
            <WikiRichText text="Level Editor" currentSlug={page.slug} onNavigate={onNavigate} />.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {BUILTIN_THEME_NAMES.map((name) => {
            const pal = resolveSingleThemePalette(name);
            const isUg = name === 'Underground';
            return (
              <div
                key={name}
                className={`${GLASS_SUBCARD} overflow-hidden flex flex-col`}
              >
                <div
                  className="relative h-24 p-3 flex items-end justify-between border-b border-white/30"
                  style={{
                    background: `linear-gradient(180deg, ${pal.skyTop} 0%, ${pal.skyMid} 60%, ${pal.skyBottom} 100%)`,
                  }}
                >
                  {pal.celestialType !== 'none' && (
                    <div
                      className="absolute right-3 top-2.5 w-6 h-6 rounded-full"
                      style={{ background: pal.celestialColor, boxShadow: `0 0 12px ${pal.celestialColor}` }}
                    />
                  )}
                  <div className="relative z-10 px-2.5 py-1 rounded-xl bg-black/50 text-white text-xs font-black backdrop-blur-md">
                    {name}
                  </div>
                  <div className="relative z-10 flex items-center gap-1.5">
                    {isUg && (
                      <div className="flex items-end gap-1 mr-1">
                        <span className="w-2 h-4 inline-block bg-cyan-400 shadow-[0_0_8px_#22d3ee]" style={{ clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)' }} />
                        <span className="w-2 h-5 inline-block bg-fuchsia-400 shadow-[0_0_8px_#e879f9]" style={{ clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)' }} />
                        <span className="w-2 h-3.5 inline-block bg-lime-400 shadow-[0_0_8px_#a3e635]" style={{ clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)' }} />
                      </div>
                    )}
                    <ElementThumbnail type="grass" size={28} themePalette={pal} />
                    <ElementThumbnail type="platform" size={28} themePalette={pal} />
                  </div>
                </div>

                <div className="p-3.5 space-y-2 flex-1">
                  <div className="flex items-center gap-1.5">
                    {[pal.skyTop, pal.grassTopColor, pal.groundColor, pal.platformColor, pal.accentColor].map(
                      (col, i) => (
                        <span
                          key={i}
                          className="w-4 h-4 rounded-full border border-white/60 shadow-sm"
                          style={{ background: col }}
                          title={col}
                        />
                      )
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                    <WikiRichText
                      text={THEME_NOTES[name] || ''}
                      currentSlug={page.slug}
                      onNavigate={onNavigate}
                    />
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 8. Game Modes & Modes Breakdown
  if (page.specialKind === 'gamemodes-list') {
    const levelModes = [
      {
        name: 'Classic',
        id: 'classic',
        whatItDoes: 'Standard platformer rules: reach the Checkered Flag, Portal, or finish line with no forced timer or coin-gate.',
      },
      {
        name: 'Coin Vault Hunt',
        id: 'coin_hunt',
        whatItDoes: 'Collect every Coin in the stage to unlock the Coin Vault before finishing.',
      },
      {
        name: 'Speed Trial',
        id: 'speed_trial',
        whatItDoes: 'Strict countdown timer enforced — cross the Checkered Flag before the clock hits zero.',
      },
      {
        name: 'One-Life Hardcore',
        id: 'hardcore',
        whatItDoes: 'Instant full-stage restart on any hazard or enemy hit; Checkpoints do not save.',
      },
      {
        name: 'Low Gravity',
        id: 'low_gravity',
        whatItDoes: 'Lunar physics giving higher, floatier jumps and slow descents across wide aerial gaps.',
      },
    ];

    const platformModes = [
      {
        title: 'Project Stitch',
        desc: 'Endless seamless medley linking randomized verified courses flush together in fresh random order every run.',
      },
      {
        title: 'Survive',
        desc: 'Open-world sandbox across 14 biomes with mining, crafting, day/night cycles, cooking, and Boss Enemy encounters.',
      },
      {
        title: 'Mini Mashups',
        desc: 'Fast shuffled playlists mixing short community challenges back-to-back.',
      },
      {
        title: 'Parties & Rooms',
        desc: 'Shared multiplayer lobbies for competing on the same map race or collaborating live.',
      },
      {
        title: 'Cubio & Zubio Campaigns',
        desc: 'Play Cubio PaperWhite, Cubio New World, Cubio Retro, or Zubio solo and twin split-screen worlds.',
      },
    ];

    return (
      <div className={`${GLASS_CARD} p-5 space-y-5`}>
        <div className="space-y-3">
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Level Editor Game Modes (What Each Mode Does)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {levelModes.map((m) => (
              <div key={m.id} className={`${GLASS_SUBCARD} p-3.5 space-y-1`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-slate-900 dark:text-white">{m.name}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                    {m.id}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  <WikiRichText text={m.whatItDoes} currentSlug={page.slug} onNavigate={onNavigate} />
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Platform Play Modes
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {platformModes.map((pm) => (
              <div key={pm.title} className={`${GLASS_SUBCARD} p-3.5 space-y-1`}>
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  <WikiRichText text={pm.title} currentSlug={page.slug} onNavigate={onNavigate} />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  <WikiRichText text={pm.desc} currentSlug={page.slug} onNavigate={onNavigate} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 9. Official Extensions List
  if (page.specialKind === 'extensions-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Official Extensions Directory ({OFFICIAL_EXTENSIONS.length} Packs)
          </h3>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Click any orange item link below to open its full Wiki page.
          </p>
        </div>
        <div className="space-y-4">
          {OFFICIAL_EXTENSIONS.map((ext) => (
            <div key={ext.id} className={`${GLASS_SUBCARD} p-4 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-base font-black text-slate-900 dark:text-white">{ext.title}</div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    v{ext.version} · Powered by <WikiRichText text="Cubio AI" currentSlug={page.slug} onNavigate={onNavigate} /> ({ext.aiModel})
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/15 text-[11px] font-black text-slate-800 dark:text-white">
                  {ext.items.length} Elements
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                <WikiRichText text={ext.summary} currentSlug={page.slug} onNavigate={onNavigate} />
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ext.items.map((item) => (
                  <div
                    key={item.type}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/45 dark:bg-white/5 border border-white/50 dark:border-white/10"
                  >
                    <ElementThumbnail type={item.type} size={34} />
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">
                        <WikiRichText text={item.label} currentSlug={page.slug} onNavigate={onNavigate} />
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 line-clamp-1">
                        {item.defaultW}x{item.defaultH}px
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 10. Download Cubio — All Platforms + All Downloadable Versions
  if (page.specialKind === 'downloads-list') {
    const installers = [
      {
        title: 'Windows (10 & 11)',
        file: 'Install-Cubio.bat',
        href: '/downloads/Install-Cubio.bat',
        icon: <Monitor className="w-5 h-5" />,
        note: 'Double-click Install-Cubio.bat to install Cubio on your Desktop and Start Menu (uses Chrome or Edge).',
      },
      {
        title: 'macOS (10.13+)',
        file: 'install-cubio-mac.command',
        href: '/downloads/install-cubio-mac.command',
        icon: <Apple className="w-5 h-5" />,
        curl: 'curl -fsSL https://cubioplay.com/downloads/install-cubio-mac.command | bash',
        note: 'Downloads the installer script or installs straight into ~/Applications via Terminal.',
      },
      {
        title: 'Linux Desktop',
        file: 'install-cubio-linux.sh',
        href: '/downloads/install-cubio-linux.sh',
        icon: <Terminal className="w-5 h-5" />,
        curl: 'curl -fsSL https://cubioplay.com/downloads/install-cubio-linux.sh | bash',
        note: 'Installs a standalone Cubio launcher in your local app menu without sudo.',
      },
      {
        title: 'Android (APK)',
        file: 'Cubio-debug.apk',
        href: '/downloads/Cubio-debug.apk',
        icon: <Smartphone className="w-5 h-5" />,
        note: 'Direct Android debug APK build (~21 MB). Open on your Android device and allow installing unknown apps when prompted.',
      },
    ];

    return (
      <div className={`${GLASS_CARD} p-5 space-y-5`}>
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Download Cubio Installers (All Platforms)
          </h3>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Download directly from this Wiki page or visit the dedicated Download screen.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {installers.map((inst) => (
            <div key={inst.file} className={`${GLASS_SUBCARD} p-4 space-y-3 flex flex-col justify-between`}>
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-sky-500 text-white shadow">{inst.icon}</div>
                  <div className="font-black text-sm text-slate-900 dark:text-white">{inst.title}</div>
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  {inst.note}
                </p>
                {inst.curl && <CopyCommandButton command={inst.curl} />}
              </div>
              <a
                href={inst.href}
                download={inst.file}
                className="w-full py-2.5 px-4 rounded-xl bg-[#ff6b00] hover:bg-[#ff8533] text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download {inst.file}
              </a>
            </div>
          ))}
        </div>

        <div className="space-y-2.5">
          <h4 className="text-sm font-black text-slate-900 dark:text-white">
            All Cubio Versions & Release Downloads
          </h4>
          <div className="space-y-2">
            {VERSION_HISTORY.map((ver) => (
              <div
                key={ver.version}
                className={`${GLASS_SUBCARD} p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-slate-900 dark:text-white">{ver.version}</span>
                    {ver.current && (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 text-[10px] font-black">
                        Latest
                      </span>
                    )}
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ver.date}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{ver.title}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href="/downloads/Install-Cubio.bat"
                    download={`Cubio-${ver.version.replace(/\s+/g, '-')}-Win.bat`}
                    className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Win
                  </a>
                  <a
                    href="/downloads/install-cubio-mac.command"
                    download={`Cubio-${ver.version.replace(/\s+/g, '-')}-Mac.command`}
                    className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Mac
                  </a>
                  <a
                    href="/downloads/install-cubio-linux.sh"
                    download={`Cubio-${ver.version.replace(/\s+/g, '-')}-Linux.sh`}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Linux
                  </a>
                  {ver.current && (
                    <a
                      href="/downloads/Cubio-debug.apk"
                      download="Cubio-debug.apk"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> APK
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => downloadVersionManifest(ver)}
                    className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/20 text-slate-900 dark:text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/75 dark:hover:bg-white/20"
                  >
                    Release Info
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 11. Version History Full Timeline
  if (page.specialKind === 'versions-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="text-base font-black text-slate-900 dark:text-white">
          Chronological Release Log ({VERSION_HISTORY.length} Updates)
        </div>
        <div className="space-y-3">
          {VERSION_HISTORY.map((ver) => (
            <div key={ver.version} className={`${GLASS_SUBCARD} p-4 space-y-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900 dark:text-white">{ver.version}</span>
                  {ver.current && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 text-[10px] font-black">
                      Current
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{ver.date}</span>
              </div>
              <div className="text-sm font-black text-[#ff6b00] dark:text-[#ff8533]">{ver.title}</div>
              <ul className="space-y-1.5 list-disc pl-5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {ver.items.map((item, idx) => (
                  <li key={idx}>
                    <WikiRichText text={item} currentSlug={page.slug} onNavigate={onNavigate} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 12. Live World Records & Pet World Records
  if (page.specialKind === 'world-records-live') {
    return <LiveWorldRecordsWidget mode="world" onOpenAppRoute={onOpenAppRoute} />;
  }
  if (page.specialKind === 'pet-records-live') {
    return <LiveWorldRecordsWidget mode="pet" onOpenAppRoute={onOpenAppRoute} />;
  }

  // 13. 12 Days of Cubiofest
  if (page.specialKind === 'cubiofest-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-base font-black text-slate-900 dark:text-white">
          12 Days of Cubiofest Mystery Calendar (Oct 13 – Oct 25)
        </div>
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          This is a time when the Devs will add lots of things. What is inside each box stays a mystery until you open it during the event, and your opens save to the cloud.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CUBIOFEST_DAYS.map((day) => (
            <div key={day.day} className={`${GLASS_SUBCARD} p-3.5 space-y-1.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-purple-700 dark:text-yellow-300">
                  Day {day.day} · {day.dateLabel}
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-white/50 dark:bg-white/10">
                  Mystery
                </span>
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white">Mystery Gift</div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Open on {day.dateLabel} (through Oct 25) to reveal what is inside.
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 14. Addons Directory
  if (page.specialKind === 'addons-list') {
    const packs = [BUILTIN_THANKSGIVING_ADDON, BUILTIN_HALLOWEEN_ADDON, BUILTIN_CHRISTMAS_ADDON];
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="text-base font-black text-slate-900 dark:text-white">
          Built-In Seasonal & Theme Addons
        </div>
        <div className="space-y-3">
          {packs.map((pack) => (
            <div key={pack.id} className={`${GLASS_SUBCARD} p-4 space-y-2.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black text-slate-900 dark:text-white">{pack.title}</div>
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {pack.elements.length} Blocks · {pack.hats.length} Hats · {pack.colors.length} Colors
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{pack.description}</p>
              <div className="flex flex-wrap gap-2">
                {pack.elements.map((el) => (
                  <div
                    key={el.id}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/45 dark:bg-white/5 border border-white/50 dark:border-white/10 text-xs font-black"
                  >
                    <ElementThumbnail type={el.id} size={22} />
                    <WikiRichText text={el.name} currentSlug={page.slug} onNavigate={onNavigate} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 15. Pets & Eggs Catalog Summary
  if (page.specialKind === 'pets-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-base font-black text-slate-900 dark:text-white">
            Egg Tiers & Companion Roster ({PET_CATALOG.length} Pets Total)
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {EGG_CATALOG.map((egg) => (
            <div key={egg.id} className={`${GLASS_SUBCARD} p-3.5 space-y-1.5`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-4 h-4 rounded-full border border-white shadow"
                    style={{ background: egg.primaryColor }}
                  />
                  <span className="text-sm font-black text-slate-900 dark:text-white">{egg.name}</span>
                </div>
                <span className="text-xs font-black text-amber-600 dark:text-amber-300">
                  {egg.cost} Coins
                </span>
              </div>
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Theme: {egg.themeName} · {egg.petIds.length} Companions
                {egg.isSecret ? ' · Secret Egg' : ''}
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{egg.description}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 16. My Cubio Feed Categories
  if (page.specialKind === 'feed-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-base font-black text-slate-900 dark:text-white">My Cubio Feed Sections</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {FEED_CATEGORIES.map((cat) => (
            <div key={cat.id} className={`${GLASS_SUBCARD} p-3.5 space-y-1`}>
              <div className="text-sm font-black text-slate-900 dark:text-white">{cat.label}</div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{cat.subtitle}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 17. Coins & Daily Rewards
  if (page.specialKind === 'coins-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-base font-black text-slate-900 dark:text-white">
          7-Day Daily Login Reward Schedule
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {DAILY_REWARD_SCHEDULE.map((step) => (
            <div key={step.day} className={`${GLASS_SUBCARD} p-3 text-center space-y-1`}>
              <div className="text-[11px] font-black text-[#ff6b00] dark:text-[#ff8533]">Day {step.day}</div>
              <div className="text-xs font-black text-slate-900 dark:text-white">{step.label}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 18. Survive Biomes & Rules
  if (page.specialKind === 'survive-list') {
    const biomes = Object.entries(BIOME_LABELS);
    const rules = Object.entries(SURVIVAL_RULE_INFO);
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="space-y-2">
          <div className="text-base font-black text-slate-900 dark:text-white">
            14 Survival Biomes
          </div>
          <div className="flex flex-wrap gap-2">
            {biomes.map(([id, info]) => (
              <span
                key={id}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/15 text-xs font-black text-slate-800 dark:text-white inline-flex items-center gap-1.5"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/70"
                  style={{ background: info.accent }}
                />
                {info.name}
              </span>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-sm font-black text-slate-900 dark:text-white">World Rules</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {rules.map(([key, info]) => (
              <div key={key} className={`${GLASS_SUBCARD} p-3 space-y-0.5`}>
                <div className="text-xs font-black text-slate-900 dark:text-white">{info.label}</div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{info.description}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 19. Level Editor Palette Overview
  if (page.specialKind === 'editor-list') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-4`}>
        <div className="text-base font-black text-slate-900 dark:text-white">
          Level Editor Palette Categories ({ELEMENT_PALETTE.length} Built-In Elements)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CORE_PALETTE_CATEGORIES.map((cat) => {
            const items = ELEMENT_PALETTE.filter((el) => cat.types.includes(el.type));
            return (
              <div key={cat.id} className={`${GLASS_SUBCARD} p-3.5 space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900 dark:text-white">{cat.label}</span>
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {items.length} items
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((el) => (
                    <span
                      key={el.type}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white/45 dark:bg-white/5 border border-white/50 dark:border-white/10 text-[11px] font-bold"
                    >
                      <ElementThumbnail type={el.type} size={18} />
                      <WikiRichText text={el.label} currentSlug={page.slug} onNavigate={onNavigate} />
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 20. Other Links & Cubio Links
  if (page.specialKind === 'other-links') {
    const externalMirrors = [
      { label: 'Main Portal', url: 'https://cubioplay.com' },
      { label: 'Vercel Mirror', url: 'https://cubioplay.vercel.app' },
      { label: 'LevelCraft Studio', url: 'https://levelcraft.ai.studio' },
      { label: 'Render Mirror', url: 'https://cubioplay.onrender.com/' },
      { label: 'Netlify Mirror', url: 'https://cubioplay.netlify.app/' },
      { label: 'Cubio Beta', url: 'https://git123hub496.github.io/CubioBeta/' },
    ];
    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-base font-black text-slate-900 dark:text-white">
          Official Cubio Domains & External Portals
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {externalMirrors.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`${GLASS_SUBCARD} p-3.5 flex items-center justify-between gap-2 hover:bg-white/60 dark:hover:bg-white/15 transition-colors cursor-pointer`}
            >
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 dark:text-white">{link.label}</div>
                <div className="text-[11px] font-semibold text-[#ff6b00] dark:text-[#ff8533] truncate">
                  {link.url}
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-300" />
            </a>
          ))}
        </div>
      </div>
    );
  }

  // 21. Zubio Campaign Nodes Preview when viewing Zubio page
  if (page.slug === 'zubio') {
    return (
      <div className={`${GLASS_CARD} p-5 space-y-3`}>
        <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
          Zubio 10-Stage World Map Example
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ZUBIO_WORLD_NODES.map((node) => (
            <div key={node.stage} className={`${GLASS_SUBCARD} p-3 flex items-center justify-between gap-2`}>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                  Stage {node.stage}: {node.placeTitle}
                </div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                  {node.landmark} · {node.theme} ({node.difficulty})
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};
