import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Compass,
  Play,
  Layers,
  Globe,
  Package,
  Blocks,
  Trophy,
  Sparkles,
  Pencil,
  Check,
  Search,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Share2,
  RefreshCw,
  Loader2,
  User,
  X,
  Heart,
  Flag,
  Gift,
} from 'lucide-react';
import { PetGiftSection } from './PetGiftSection';
import { getPetWallet } from '../services/petService';
import {
  AvatarConfig,
  GameMap,
  GameWorld,
  PublishedAddon,
  PublishedPlugin,
} from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { DancingAvatar } from './DancingAvatar';
import { OfficialTag } from './OfficialTag';
import { ProfileModal } from './ProfileModal';
import {
  CUBIO_DEFAULT_AVATAR,
  CUBIO_DESCRIPTION,
  fetchCubioAvatar,
  fetchCubioShowcase,
  isCurrentUserCubio,
  isOfficialCubioUser,
  saveCubioFeaturedMaps,
} from '../services/cubioService';
import { fetchAllExploreMaps, formatRecordTimeMs, formatMapAuthors } from '../services/mapStorage';
import { fetchAllExploreWorlds } from '../services/worldStorage';
import {
  fetchCommunityAddons,
  installAddon,
  isAddonInstalled,
} from '../services/addonService';
import {
  fetchCommunityPlugins,
  getYourPlugins,
  installPlugin,
  isPluginInstalled,
} from '../services/pluginService';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { sounds } from '../services/sound';

interface CubioViewProps {
  avatar: AvatarConfig;
  initialTab?: 'all' | 'maps' | 'worlds' | 'creations' | 'records';
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onPlayMap: (map: GameMap) => void;
  onPlayWorld: (world: GameWorld) => void;
  onOpenExplore?: () => void;
  onOpenPets?: () => void;
  onBack: () => void;
}

export const CubioView: React.FC<CubioViewProps> = ({
  avatar,
  initialTab = 'all',
  onUpdateAvatar,
  onPlayMap,
  onPlayWorld,
  onOpenExplore,
  onOpenPets,
  onBack,
}) => {
  const [cubioAvatar, setCubioAvatar] = useState<AvatarConfig>(CUBIO_DEFAULT_AVATAR);
  const [allMaps, setAllMaps] = useState<GameMap[]>([]);
  const [allWorlds, setAllWorlds] = useState<GameWorld[]>([]);
  const [allAddons, setAllAddons] = useState<PublishedAddon[]>([]);
  const [allPlugins, setAllPlugins] = useState<PublishedPlugin[]>([]);
  const [featuredMapIds, setFeaturedMapIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'maps' | 'worlds' | 'creations' | 'records'>(initialTab);
  const [showProfileModal, setShowProfileModal] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Featured Maps Editor state (visible only when signed in / named as Cubio)
  const [isEditingFeatured, setIsEditingFeatured] = useState(false);
  const [draftFeaturedIds, setDraftFeaturedIds] = useState<string[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [savingFeatured, setSavingFeatured] = useState(false);
  const [installedTick, setInstalledTick] = useState(0);
  const [showCubioGrantModal, setShowCubioGrantModal] = useState(false);
  const [walletSnapshot, setWalletSnapshot] = useState(() => getPetWallet());

  const canEditAsCubio = isCurrentUserCubio(avatar.name);

  const loadCubioHub = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const [cAvatar, showcase, maps, worlds, addons, communityPlugins] =
        await Promise.all([
          fetchCubioAvatar(),
          fetchCubioShowcase(),
          fetchAllExploreMaps(forceRefresh),
          fetchAllExploreWorlds(),
          fetchCommunityAddons(),
          fetchCommunityPlugins(forceRefresh),
        ]);

      const localPlugins = getYourPlugins();
      const pluginById = new Map<string, PublishedPlugin>();
      communityPlugins.forEach((p) => pluginById.set(p.id, p));
      localPlugins.forEach((p) => pluginById.set(p.id, p));

      setCubioAvatar(cAvatar);
      setFeaturedMapIds(showcase.featuredMapIds);
      setAllMaps(maps);
      setAllWorlds(worlds);
      setAllAddons(addons.filter((a) => !a.id.startsWith('builtin_')));
      setAllPlugins(Array.from(pluginById.values()));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCubioHub(false);
  }, [loadCubioHub]);

  const cubioMaps = useMemo(
    () => allMaps.filter((m) => isOfficialCubioUser(m.authorName, m.authorId)),
    [allMaps]
  );

  const cubioWorlds = useMemo(
    () => allWorlds.filter((w) => isOfficialCubioUser(w.authorName, w.authorId)),
    [allWorlds]
  );

  const cubioAddons = useMemo(
    () => allAddons.filter((a) => isOfficialCubioUser(a.authorName, a.authorId)),
    [allAddons]
  );

  const cubioPlugins = useMemo(
    () => allPlugins.filter((p) => isOfficialCubioUser(p.authorName, p.authorId)),
    [allPlugins]
  );

  const cubioWorldRecords = useMemo(
    () =>
      allMaps.filter(
        (m) =>
          m.verified &&
          m.worldRecordTimeMs &&
          m.worldRecordTimeMs > 0 &&
          isOfficialCubioUser(m.worldRecordHolderName, m.worldRecordHolderId)
      ),
    [allMaps]
  );

  const featuredMaps = useMemo(() => {
    const mapById = new Map(allMaps.map((m) => [m.id, m]));
    return featuredMapIds
      .map((id) => mapById.get(id))
      .filter((m): m is GameMap => Boolean(m));
  }, [allMaps, featuredMapIds]);

  const draftFeaturedMaps = useMemo(() => {
    const mapById = new Map(allMaps.map((m) => [m.id, m]));
    return draftFeaturedIds
      .map((id) => mapById.get(id))
      .filter((m): m is GameMap => Boolean(m));
  }, [allMaps, draftFeaturedIds]);

  const availablePickerMaps = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const selectedSet = new Set(draftFeaturedIds);
    return allMaps
      .filter((m) => !selectedSet.has(m.id))
      .filter((m) => {
        if (!q) return true;
        return (
          (m.title || '').toLowerCase().includes(q) ||
          (m.authorName || '').toLowerCase().includes(q) ||
          (m.theme || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [allMaps, draftFeaturedIds, pickerSearch]);

  const handleOpenEditor = () => {
    sounds.playClick();
    setDraftFeaturedIds(featuredMapIds);
    setPickerSearch('');
    setIsEditingFeatured(true);
  };

  const handleAddDraftMap = (id: string) => {
    sounds.playClick();
    setDraftFeaturedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleRemoveDraftMap = (id: string) => {
    sounds.playErase();
    setDraftFeaturedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleMoveDraftMap = (index: number, delta: -1 | 1) => {
    sounds.playClick();
    setDraftFeaturedIds((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSaveFeatured = async () => {
    setSavingFeatured(true);
    try {
      const saved = await saveCubioFeaturedMaps(draftFeaturedIds, avatar.name || 'Cubio');
      setFeaturedMapIds(saved.featuredMapIds);
      setIsEditingFeatured(false);
      sounds.playVictory();
    } finally {
      setSavingFeatured(false);
    }
  };

  const handleCopyCubioLink = () => {
    sounds.playClick();
    const url = `${window.location.origin}/cubio`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const showFeaturedSection = activeTab === 'all' || activeTab === 'maps';
  const showMapsSection = activeTab === 'all' || activeTab === 'maps';
  const showWorldsSection = activeTab === 'all' || activeTab === 'worlds';
  const showCreationsSection = activeTab === 'all' || activeTab === 'creations';
  const showRecordsSection = activeTab === 'all' || activeTab === 'records';

  return (
    <FullScreenGlassShell
      title="Cubio"
      badge="Official"
      subtitle="Official CubioWorkshop Mascot · Built off of the CubioWorkshop Platform"
      icon={<Compass className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
      onBack={onBack}
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCubioLink}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-800 dark:text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
            <span>{copiedLink ? 'Copied /cubio' : 'Share /cubio'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              loadCubioHub(true);
            }}
            disabled={loading}
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-800 dark:text-white shadow-sm transition cursor-pointer"
            title="Refresh Cubio hub"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Mascot Hero Showcase */}
        <section className="p-6 sm:p-8 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <div className="p-5 rounded-3xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.1] border border-white/85 dark:border-white/20 shadow-inner shrink-0">
              <DancingAvatar
                avatar={cubioAvatar}
                size={74}
                rank={1}
                showMusicNotes={true}
              />
            </div>

            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                  Cubio
                </h2>
                <OfficialTag size="md" />
                <span className="px-2.5 py-1 rounded-full backdrop-blur-md bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/20 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  Built off of the CubioWorkshop Platform
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {CUBIO_DESCRIPTION}
              </p>

              <div className="flex items-center justify-center sm:justify-start flex-wrap gap-2 pt-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
                  <span>{featuredMaps.length} Featured</span>
                </span>
                <span className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-sky-300" />
                  <span>{cubioMaps.length} Maps</span>
                </span>
                <span className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                  <span>{cubioWorlds.length} Worlds</span>
                </span>
                <span className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
                  <span>{cubioWorldRecords.length} World Records</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-row md:flex-col gap-2.5 shrink-0 w-full md:w-auto justify-center">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowProfileModal(true);
              }}
              className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/85 dark:border-white/25 text-xs font-black text-slate-900 dark:text-white flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <User className="w-4 h-4 text-sky-600 dark:text-sky-300" />
              <span>Cubio Profile</span>
            </button>

            {canEditAsCubio && (
              <>
                <button
                  type="button"
                  onClick={handleOpenEditor}
                  className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-600/85 hover:bg-sky-500 border border-sky-300/60 text-xs font-black text-white flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Featured Maps</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setWalletSnapshot(getPetWallet());
                    setShowCubioGrantModal(true);
                  }}
                  className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-amber-500/85 hover:bg-amber-400 border border-amber-300/70 text-xs font-black text-white flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>Grant Pets &amp; Coins</span>
                </button>
              </>
            )}

            {onOpenPets && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onOpenPets();
                }}
                className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/85 dark:border-white/25 text-xs font-black text-slate-900 dark:text-white flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                <span>Pets &amp; Gifts (/pets)</span>
              </button>
            )}
          </div>
        </section>

        {/* Section Tabs */}
        <div className="p-1.5 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 shadow-sm flex flex-wrap gap-1.5">
          {[
            { id: 'all' as const, label: 'All Cubio Things' },
            { id: 'maps' as const, label: `Maps (${cubioMaps.length})` },
            { id: 'worlds' as const, label: `Worlds (${cubioWorlds.length})` },
            {
              id: 'creations' as const,
              label: `Add-ons & Plugins (${cubioAddons.length + cubioPlugins.length})`,
            },
            { id: 'records' as const, label: `World Records (${cubioWorldRecords.length})` },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveTab(tab.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'backdrop-blur-xl bg-white/85 dark:bg-white/20 text-slate-950 dark:text-white border border-white dark:border-white/30 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white/45 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading && allMaps.length === 0 ? (
          <div className="p-12 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 flex flex-col items-center justify-center gap-3 text-center shadow-lg">
            <Loader2 className="w-7 h-7 animate-spin text-sky-600 dark:text-sky-300" />
            <div className="text-sm font-bold text-slate-800 dark:text-white">
              Loading Cubio&apos;s worlds and creations...
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Featured Maps Curation Section */}
            {showFeaturedSection && (
              <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.07] border border-white/80 dark:border-white/20 shadow-lg space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-2xl backdrop-blur-md bg-amber-500/20 border border-amber-400/45 text-amber-600 dark:text-amber-300">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        Featured Maps Picked by Cubio
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Levels discovered while exploring the worlds of CubioWorkshop
                      </p>
                    </div>
                  </div>

                  {canEditAsCubio && (
                    <button
                      type="button"
                      onClick={handleOpenEditor}
                      className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/85 dark:border-white/25 text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {featuredMaps.length === 0 ? (
                  <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-center space-y-2">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      No featured maps selected yet.
                    </p>
                    {canEditAsCubio ? (
                      <button
                        type="button"
                        onClick={handleOpenEditor}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Featured Maps</span>
                      </button>
                    ) : (
                      onOpenExplore && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            onOpenExplore();
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl backdrop-blur-md bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white transition cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Browse Explore</span>
                        </button>
                      )
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {featuredMaps.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => {
                          sounds.playClick();
                          onPlayMap(m);
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/[0.09] dark:hover:bg-white/[0.16] border border-white/85 dark:border-white/20 shadow-sm flex flex-col justify-between gap-3 transition cursor-pointer"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {m.title}
                            </h4>
                            <span className="px-2 py-0.5 rounded-lg backdrop-blur-md bg-amber-500/20 border border-amber-400/45 text-amber-800 dark:text-amber-200 text-[10px] font-black shrink-0">
                              Featured
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5 flex-wrap">
                            <span>Made by {formatMapAuthors(m)}</span>
                            {isOfficialCubioUser(m.authorName, m.authorId) && (
                              <OfficialTag size="xs" />
                            )}
                            <span>· {m.theme || 'Grassland'}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/60 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300">
                          <span className="flex items-center gap-2">
                            <span>Plays: {m.playCount || 0}</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Heart className="w-3 h-3 text-rose-500" />
                              {m.likesCount || 0}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-black text-indigo-700 dark:text-sky-300">
                            <Play className="w-3 h-3 fill-current" />
                            <span>Play</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Worlds Made by Cubio */}
            {showWorldsSection && (
              <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.07] border border-white/80 dark:border-white/20 shadow-lg space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-2xl backdrop-blur-md bg-amber-500/15 border border-amber-400/40 text-amber-600 dark:text-amber-300">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Worlds by Cubio ({cubioWorlds.length})
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Multi-stage world timelines crafted on the CubioWorkshop Platform
                    </p>
                  </div>
                </div>

                {cubioWorlds.length === 0 ? (
                  <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-center text-xs text-slate-600 dark:text-slate-300">
                    No worlds published by Cubio yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cubioWorlds.map((w) => (
                      <div
                        key={w.id}
                        onClick={() => {
                          sounds.playClick();
                          onPlayWorld(w);
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/[0.09] dark:hover:bg-white/[0.16] border border-white/85 dark:border-white/20 shadow-sm flex flex-col justify-between gap-3 transition cursor-pointer"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {w.title}
                            </h4>
                            <OfficialTag size="xs" />
                          </div>
                          {w.description && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                              {w.description}
                            </p>
                          )}
                          <div className="flex items-center gap-1.5 overflow-x-auto mt-2 pb-1">
                            {w.levels.slice(0, 4).map((lvl, idx) => (
                              <span
                                key={`${lvl.mapId}-${idx}`}
                                className="px-2 py-0.5 rounded-lg backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0"
                              >
                                {idx + 1}. {lvl.title}
                              </span>
                            ))}
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-700 dark:text-emerald-200 text-[10px] font-black inline-flex items-center gap-1 shrink-0">
                              <Flag className="w-2.5 h-2.5" />
                              Goal
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/60 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300">
                          <span>
                            {w.levels.length} Stages · {w.playCount || 0} Plays
                          </span>
                          <span className="inline-flex items-center gap-1 font-black text-amber-700 dark:text-amber-300">
                            <Play className="w-3 h-3 fill-current" />
                            <span>Open World</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Maps Made by Cubio */}
            {showMapsSection && (
              <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.07] border border-white/80 dark:border-white/20 shadow-lg space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-2xl backdrop-blur-md bg-indigo-500/15 border border-indigo-400/40 text-indigo-600 dark:text-sky-300">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Maps by Cubio ({cubioMaps.length})
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      All published levels created by Cubio
                    </p>
                  </div>
                </div>

                {cubioMaps.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {DEFAULT_MAPS.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => {
                          sounds.playClick();
                          onPlayMap(m);
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/[0.09] dark:hover:bg-white/[0.16] border border-white/85 dark:border-white/20 shadow-sm flex flex-col justify-between gap-3 transition cursor-pointer"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {m.title}
                            </h4>
                            <OfficialTag size="xs" />
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                            {m.theme || 'Grassland'} · {m.difficulty || 'Normal'}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/60 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300">
                          <span>Built-in Cubio Level</span>
                          <span className="inline-flex items-center gap-1 font-black text-indigo-700 dark:text-sky-300">
                            <Play className="w-3 h-3 fill-current" />
                            <span>Play</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {cubioMaps.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => {
                          sounds.playClick();
                          onPlayMap(m);
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/[0.09] dark:hover:bg-white/[0.16] border border-white/85 dark:border-white/20 shadow-sm flex flex-col justify-between gap-3 transition cursor-pointer"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {m.title}
                            </h4>
                            <OfficialTag size="xs" />
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                            {(m.collaborators?.length || 0) > 1 ? `Made by ${formatMapAuthors(m)} · ` : ''}
                            {m.theme || 'Grassland'} · {m.difficulty || 'Normal'}
                          </div>
                          {m.worldRecordTimeMs && m.worldRecordTimeMs > 0 ? (
                            <div className="mt-2 px-2.5 py-1 rounded-lg backdrop-blur-md bg-amber-500/15 border border-amber-400/40 text-[11px] flex items-center justify-between">
                              <span className="font-bold text-amber-800 dark:text-amber-200 truncate">
                                WR: {m.worldRecordHolderName || 'Player'}
                              </span>
                              <span className="font-mono font-black text-amber-800 dark:text-amber-200 tabular-nums">
                                {formatRecordTimeMs(m.worldRecordTimeMs)}
                              </span>
                            </div>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/60 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300">
                          <span>
                            Plays: {m.playCount || 0} · Clears: {m.clearCount || 0}
                          </span>
                          <span className="inline-flex items-center gap-1 font-black text-indigo-700 dark:text-sky-300">
                            <Play className="w-3 h-3 fill-current" />
                            <span>Play</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Add-ons & Plugins Made by Cubio */}
            {showCreationsSection && (
              <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.07] border border-white/80 dark:border-white/20 shadow-lg space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-2xl backdrop-blur-md bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-600 dark:text-fuchsia-300">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Add-ons &amp; Plugins by Cubio ({cubioAddons.length + cubioPlugins.length})
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Official mascot packs, themes, and custom codeable items
                    </p>
                  </div>
                </div>

                {cubioAddons.length === 0 && cubioPlugins.length === 0 ? (
                  <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-center text-xs text-slate-600 dark:text-slate-300">
                    No custom add-ons or plugins published by Cubio yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-tick={installedTick}>
                    {cubioAddons.map((addon) => {
                      const installed = isAddonInstalled(addon.id);
                      return (
                        <div
                          key={addon.id}
                          className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.09] border border-white/85 dark:border-white/20 shadow-sm flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white truncate">
                                <Package className="w-4 h-4 text-fuchsia-600 dark:text-fuchsia-300 shrink-0" />
                                <span className="truncate">{addon.title}</span>
                              </span>
                              <OfficialTag size="xs" />
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                              {addon.description || 'Cubio Add-on pack'}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-white/60 dark:border-white/10">
                            <span className="text-[11px] text-slate-600 dark:text-slate-300">
                              {addon.elements?.length || 0} blocks · {addon.hats?.length || 0} hats
                            </span>
                            <button
                              type="button"
                              disabled={installed}
                              onClick={() => {
                                sounds.playCoin();
                                installAddon(addon);
                                setInstalledTick((t) => t + 1);
                              }}
                              className={`px-3 py-1 rounded-xl text-[11px] font-bold transition ${
                                installed
                                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 cursor-default'
                                  : 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white cursor-pointer'
                              }`}
                            >
                              {installed ? 'Installed' : 'Install'}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {cubioPlugins.map((plugin) => {
                      const installed = isPluginInstalled(plugin.id);
                      return (
                        <div
                          key={plugin.id}
                          className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.09] border border-white/85 dark:border-white/20 shadow-sm flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white truncate">
                                <Blocks className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
                                <span className="truncate">{plugin.title}</span>
                              </span>
                              <OfficialTag size="xs" />
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                              {plugin.description || 'Cubio Plugin pack'}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-white/60 dark:border-white/10">
                            <span className="text-[11px] text-slate-600 dark:text-slate-300">
                              {plugin.items?.length || 0} items
                            </span>
                            <button
                              type="button"
                              disabled={installed}
                              onClick={() => {
                                sounds.playCoin();
                                installPlugin(plugin);
                                setInstalledTick((t) => t + 1);
                              }}
                              className={`px-3 py-1 rounded-xl text-[11px] font-bold transition ${
                                installed
                                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 cursor-default'
                                  : 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                              }`}
                            >
                              {installed ? 'Installed' : 'Install'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* World Records Held by Cubio */}
            {showRecordsSection && (
              <section className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.07] border border-white/80 dark:border-white/20 shadow-lg space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-2xl backdrop-blur-md bg-amber-500/15 border border-amber-400/40 text-amber-600 dark:text-amber-300">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      World Records Held by Cubio ({cubioWorldRecords.length})
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Fastest verified runs set while Cubio explores worlds
                    </p>
                  </div>
                </div>

                {cubioWorldRecords.length === 0 ? (
                  <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 text-center text-xs text-slate-600 dark:text-slate-300">
                    Cubio has not claimed any active world records yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {cubioWorldRecords.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          onPlayMap(m);
                        }}
                        className="text-left p-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/[0.09] dark:hover:bg-white/[0.16] border border-white/85 dark:border-white/20 shadow-sm flex items-center justify-between gap-3 transition cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {m.title}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            By {m.authorName || 'Creator'}
                          </div>
                        </div>
                        <span className="font-mono font-black text-sm text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                          {formatRecordTimeMs(m.worldRecordTimeMs || 0)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>

      {/* Blurred Glass Featured Maps Editor Modal (Only for Cubio) */}
      {isEditingFeatured && canEditAsCubio && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xl"
          onClick={() => setIsEditingFeatured(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88vh] rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/85 dark:border-white/20 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-5 border-b border-white/70 dark:border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                    Edit Cubio Featured Maps
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    Add, remove, or reorder the levels featured on /cubio
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingFeatured(false)}
                className="p-2 rounded-xl backdrop-blur-md bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-700 dark:text-white transition cursor-pointer"
                aria-label="Close featured editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Currently Featured List */}
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Selected Featured Maps ({draftFeaturedMaps.length})
                </div>
                {draftFeaturedMaps.length === 0 ? (
                  <div className="p-4 rounded-2xl backdrop-blur-md bg-white/50 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 text-xs text-slate-600 dark:text-slate-300 text-center">
                    No maps featured yet. Pick maps below to add them.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {draftFeaturedMaps.map((m, idx) => (
                      <div
                        key={m.id}
                        className="p-3 rounded-2xl backdrop-blur-md bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/15 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {idx + 1}. {m.title}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            By {m.authorName || 'Creator'} · {m.theme || 'Grassland'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveDraftMap(idx, -1)}
                            className="p-1.5 rounded-xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 disabled:opacity-40 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftFeaturedMaps.length - 1}
                            onClick={() => handleMoveDraftMap(idx, 1)}
                            className="p-1.5 rounded-xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 disabled:opacity-40 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftMap(m.id)}
                            className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-600 dark:text-rose-300 cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Maps Picker */}
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Add Maps to Featured
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Search community or Cubio maps..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/70 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {availablePickerMaps.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleAddDraftMap(m.id)}
                      className="p-3 rounded-2xl backdrop-blur-md bg-white/55 hover:bg-white/85 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/80 dark:border-white/15 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {m.title}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          By {m.authorName || 'Creator'}
                        </div>
                      </div>
                      <Plus className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/70 dark:border-white/15 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsEditingFeatured(false)}
                className="px-4 py-2.5 rounded-2xl backdrop-blur-md bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveFeatured}
                disabled={savingFeatured}
                className="px-5 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer disabled:opacity-60"
              >
                {savingFeatured ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Save Featured Maps</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showProfileModal && (
        <ProfileModal
          targetProfileId="cubio"
          targetAuthorName="Cubio"
          currentAvatar={avatar}
          onUpdateAvatar={onUpdateAvatar}
          onPlayMap={(m) => {
            setShowProfileModal(false);
            onPlayMap(m);
          }}
          onPlayWorld={(w) => {
            setShowProfileModal(false);
            onPlayWorld(w);
          }}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* Official Cubio Grant Modal */}
      {showCubioGrantModal && canEditAsCubio && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-2xl"
          onClick={() => setShowCubioGrantModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[88vh] rounded-3xl backdrop-blur-3xl bg-white/80 dark:bg-slate-900/85 border border-white/90 dark:border-white/20 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-5 border-b border-white/70 dark:border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Gift className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Cubio Gift &amp; Grant Center
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Grant coins and pets directly to any player&apos;s Gift Inbox
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCubioGrantModal(false)}
                className="p-2 rounded-xl backdrop-blur-md bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-700 dark:text-white cursor-pointer"
                aria-label="Close grant modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <PetGiftSection
                avatar={avatar}
                wallet={walletSnapshot}
                onWalletChange={setWalletSnapshot}
                focusMode="cubio-grant"
              />
            </div>
          </div>
        </div>
      )}
    </FullScreenGlassShell>
  );
};
