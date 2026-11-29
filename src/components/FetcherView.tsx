import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { PET_CATALOG, EGG_CATALOG } from '../services/petCatalog';
import {
  BUILTIN_CHRISTMAS_ADDON,
  BUILTIN_HALLOWEEN_ADDON,
  BUILTIN_THANKSGIVING_ADDON,
} from '../services/addonService';
import { BUILTIN_MUSIC_TRACKS } from '../services/musicEngine';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { formatRecordTimeMs } from '../services/mapStorage';
import { sounds } from '../services/sound';
import {
  Blocks,
  Check,
  Copy,
  Database,
  Download,
  Globe,
  Layers,
  Loader2,
  Package,
  PawPrint,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';

interface FetcherViewProps {
  onBack: () => void;
}

interface CatalogBlockEntry {
  type: string;
  label: string;
  category: string;
  description: string;
}

const BUILTIN_BLOCKS_CATALOG: CatalogBlockEntry[] = [
  { type: 'grass', label: 'Grass Block', category: 'Terrain', description: 'Solid terrain with grassy top' },
  { type: 'ground', label: 'Ground Block', category: 'Terrain', description: 'Solid dirt/stone block' },
  { type: 'ice', label: 'Ice Block', category: 'Terrain', description: 'Slippery translucent ice terrain with low friction' },
  { type: 'slime', label: 'Slime Block', category: 'Terrain', description: 'Custom-colored sticky jiggling block' },
  { type: 'beatblock', label: 'Beat Block', category: 'Terrain', description: 'Alternates between solid and hollow' },
  { type: 'water', label: 'Water / Swim Zone', category: 'Terrain', description: 'Buoyant customizable color swim zone' },
  { type: 'platform', label: 'Floating Platform', category: 'Terrain', description: 'Pass-through from below' },
  { type: 'movingplatform', label: 'Moving Platform', category: 'Terrain', description: 'Glides horizontally or vertically' },
  { type: 'fallingplatform', label: 'Falling Platform', category: 'Terrain', description: 'Drops after stepped on, then respawns' },
  { type: 'crumble', label: 'Crumble Tile', category: 'Terrain', description: 'Shatters after standing on it' },
  { type: 'spike', label: 'Spikes', category: 'Hazards', description: 'Rotatable sharp spikes' },
  { type: 'lava', label: 'Lava Pool', category: 'Hazards', description: 'Custom-colored boiling magma hazard' },
  { type: 'sawblade', label: 'Moving Sawblade', category: 'Hazards', description: 'Spinning circular sawblade on a track' },
  { type: 'spikeball', label: 'Saw Spikeball', category: 'Hazards', description: 'Rolling saw hazard' },
  { type: 'chaser', label: 'Chaser Enemy', category: 'Enemies', description: 'Patrols and chases on sight' },
  { type: 'hopper', label: 'Hopper Enemy', category: 'Enemies', description: 'Leaps toward the player' },
  { type: 'flyer', label: 'Flyer Drone', category: 'Enemies', description: 'Airborne swooping drone' },
  { type: 'turret', label: 'Plasma Turret', category: 'Enemies', description: 'Aims and fires plasma bolts' },
  { type: 'boss', label: 'Boss Enemy', category: 'Enemies', description: 'Multi-HP armored boss' },
  { type: 'spawn', label: 'Spawn Point', category: 'Interactive', description: 'Player starting location' },
  { type: 'spring', label: 'Spring Pad', category: 'Interactive', description: 'High-bounce pad' },
  { type: 'bouncewall', label: 'Bounce Wall', category: 'Interactive', description: 'Elastic wall-jump launcher' },
  { type: 'boostpad', label: 'Boost Pad', category: 'Interactive', description: 'High-speed directional launcher' },
  { type: 'windfan', label: 'Wind Fan', category: 'Interactive', description: 'Directional air stream' },
  { type: 'bumperorb', label: 'Bumper Orb', category: 'Interactive', description: 'Pinball knockback bumper' },
  { type: 'switchblock', label: 'Floor Switch', category: 'Interactive', description: 'Toggles matching Bridge Blocks' },
  { type: 'bridgeblock', label: 'Bridge Block', category: 'Interactive', description: 'Retractable bridge controlled by switches' },
  { type: 'trigger', label: 'Trigger', category: 'Interactive', description: 'Hidden logic trigger block' },
  { type: 'spawner', label: 'Enemy Spawner', category: 'Interactive', description: 'Spawns enemies on interval' },
  { type: 'portal', label: 'Portal', category: 'Interactive', description: 'Channel-paired teleporter' },
  { type: 'gravityflip', label: 'Gravity Flip', category: 'Interactive', description: 'Reverses gravity' },
  { type: 'scaleblock', label: 'Scale Block', category: 'Interactive', description: 'Resizes players and enemies 2x bigger, 2x smaller, or 1x normal' },
  { type: 'invisibilitytoken', label: 'Invisibility Token', category: 'Interactive', description: 'Grants timed invisibility for a map-maker chosen duration' },
  { type: 'key', label: 'Key', category: 'Interactive', description: 'Unlocks matching Doors & Chests' },
  { type: 'lockeddoor', label: 'Locked Door', category: 'Interactive', description: 'Solid barrier requiring a key' },
  { type: 'chest', label: 'Treasure Chest', category: 'Interactive', description: 'Bursts coins when unlocked' },
  { type: 'coin', label: 'Coin', category: 'Interactive', description: 'Collectible currency coin' },
  { type: 'starcoin', label: 'Star Coin', category: 'Interactive', description: 'Large secret Star Coin (maps using Star Coins require 3)' },
  { type: 'crate', label: 'Pushable Crate', category: 'Interactive', description: 'Physics box you can push, stack, hold switches with, or block bolts' },
  { type: 'fogzone', label: 'Fog Zone', category: 'Props', description: 'Dark mist zone lit by players, lanterns, jack-o-lanterns, and lava' },
  { type: 'checkpoint', label: 'Checkpoint', category: 'Interactive', description: 'Mid-level respawn point' },
  { type: 'flag', label: 'Checkered Flag', category: 'Interactive', description: 'Goal finish line' },
  { type: 'coinvault', label: 'Coin Vault', category: 'Interactive', description: 'Unlocks after all coins collected' },
  { type: 'tree', label: 'Adaptive Tree', category: 'Props', description: 'Theme-adaptive tree' },
  { type: 'pinetree', label: 'Pine Tree', category: 'Props', description: 'Theme-adaptive pine tree' },
  { type: 'bush', label: 'Foliage Bush', category: 'Props', description: 'Decorative bush' },
  { type: 'flower', label: 'Wildflowers', category: 'Props', description: 'Theme-matched blossoms' },
  { type: 'rock', label: 'Mossy Rock', category: 'Props', description: 'Rock boulder prop' },
  { type: 'lantern', label: 'Street Lantern', category: 'Props', description: 'Glowing lamp post' },
  { type: 'fence', label: 'Wooden Fence', category: 'Props', description: 'Pass-through wooden fence' },
  { type: 'signpost', label: 'Signpost', category: 'Props', description: 'Trail sign prop' },
  { type: 'text', label: 'Floating Text', category: 'Props', description: 'Rotatable text prop' },
  { type: 'arrow', label: 'Arrow', category: 'Props', description: 'Rotatable directional arrow' },
];

interface AccountOwnershipSummary {
  key: string;
  name: string;
  accountIds: string[];
  coins: number;
  mapsCleared: number;
  partiesWon: number;
  ownedMaps: Array<{ id: string; title: string; verified: boolean }>;
  worldRecords: Array<{ id: string; title: string; timeMs: number }>;
  petWorldRecords: Array<{ id: string; title: string; timeMs: number; petsLabel?: string }>;
  ownedWorlds: Array<{ id: string; title: string; levelsCount: number }>;
  ownedAddons: Array<{ id: string; title: string; category: string }>;
  ownedPlugins: Array<{ id: string; name: string }>;
  ownedSoundTracks: Array<{ id: string; title: string }>;
  ownedPets: Array<{ petId: string; name: string; rarity: string; level: number }>;
  unlockedCosmetics: string[];
}

export const FetcherView: React.FC<FetcherViewProps> = ({ onBack }) => {

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'accounts' | 'blocks' | 'raw'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);

  const [mapsData, setMapsData] = useState<any[]>([]);
  const [worldsData, setWorldsData] = useState<any[]>([]);
  const [addonsData, setAddonsData] = useState<any[]>([]);
  const [pluginsData, setPluginsData] = useState<any[]>([]);
  const [soundsData, setSoundsData] = useState<any[]>([]);
  const [accountsData, setAccountsData] = useState<any[]>([]);
  const [profilesData, setProfilesData] = useState<any[]>([]);
  const [walletsData, setWalletsData] = useState<any[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string>('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const safeFetch = async (colName: string) => {
        try {
          const snap = await getDocs(collection(db, colName));
          return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colName);
          return [];
        }
      };

      const [mapsRes, worldsRes, addonsRes, pluginsRes, soundsRes, accountsRes, profilesRes, walletsRes] =
        await Promise.all([
          safeFetch('maps'),
          safeFetch('worlds'),
          safeFetch('addons'),
          safeFetch('plugins'),
          safeFetch('sound_tracks'),
          safeFetch('accounts'),
          safeFetch('profiles'),
          safeFetch('pet_wallets'),
        ]);

      // Sanitize accounts (never expose passwordHash)
      const sanitizedAccounts = accountsRes.map((acc: any) => {
        const { passwordHash: _omit, ...rest } = acc;
        return rest;
      });

      const mergedMaps = new Map<string, any>();
      DEFAULT_MAPS.forEach((m) => mergedMaps.set(m.id, m));
      mapsRes.forEach((m: any) => mergedMaps.set(m.id, m));

      const mergedAddons = new Map<string, any>();
      [BUILTIN_HALLOWEEN_ADDON, BUILTIN_CHRISTMAS_ADDON, BUILTIN_THANKSGIVING_ADDON].forEach((a) =>
        mergedAddons.set(a.id, a)
      );
      addonsRes.forEach((a: any) => mergedAddons.set(a.id, a));

      setMapsData(Array.from(mergedMaps.values()));
      setWorldsData(worldsRes);
      setAddonsData(Array.from(mergedAddons.values()));
      setPluginsData(pluginsRes);
      setSoundsData(soundsRes);
      setAccountsData(sanitizedAccounts);
      setProfilesData(profilesRes);
      setWalletsData(walletsRes);
      setFetchedAt(new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const accountsSummary = useMemo<AccountOwnershipSummary[]>(() => {
    const byKey = new Map<string, AccountOwnershipSummary>();

    const ensureOwner = (idRaw?: string, nameRaw?: string): AccountOwnershipSummary | null => {
      const cleanName = String(nameRaw || '').trim();
      const cleanId = String(idRaw || '').trim();
      if (!cleanName && !cleanId) return null;
      const key = (cleanName || cleanId).toLowerCase();
      let entry = byKey.get(key);
      if (!entry) {
        entry = {
          key,
          name: cleanName || cleanId,
          accountIds: [],
          coins: 0,
          mapsCleared: 0,
          partiesWon: 0,
          ownedMaps: [],
          worldRecords: [],
          petWorldRecords: [],
          ownedWorlds: [],
          ownedAddons: [],
          ownedPlugins: [],
          ownedSoundTracks: [],
          ownedPets: [],
          unlockedCosmetics: [],
        };
        byKey.set(key, entry);
      }
      if (cleanId && !entry.accountIds.includes(cleanId)) {
        entry.accountIds.push(cleanId);
      }
      return entry;
    };

    accountsData.forEach((acc) => {
      const e = ensureOwner(acc.creatorId || acc.id, acc.name || acc.id);
      if (e && acc.id && !e.accountIds.includes(acc.id)) e.accountIds.push(acc.id);
    });

    profilesData.forEach((prof) => {
      const e = ensureOwner(prof.id, prof.name);
      if (!e) return;
      e.mapsCleared = Math.max(e.mapsCleared, Number(prof.mapsCleared || 0));
      e.partiesWon = Math.max(e.partiesWon, Number(prof.partiesWon || 0));
    });

    walletsData.forEach((w) => {
      let walletObj: any = {};
      try {
        walletObj = w.walletJson ? JSON.parse(w.walletJson) : w;
      } catch {}
      const e = ensureOwner(w.id, w.username || w.id);
      if (!e) return;
      e.coins = Math.max(e.coins, Number(walletObj.coins || 0));
      if (Array.isArray(walletObj.ownedPets)) {
        walletObj.ownedPets.forEach((inst: any) => {
          const def = PET_CATALOG.find((p) => p.id === inst.petId);
          e.ownedPets.push({
            petId: String(inst.petId || ''),
            name: def?.name || String(inst.petId || 'Pet'),
            rarity: def?.rarityLabel || 'Common',
            level: Number(inst.level || 1),
          });
        });
      }
      if (Array.isArray(walletObj.unlockedCosmeticKeys)) {
        e.unlockedCosmetics = Array.from(
          new Set([...e.unlockedCosmetics, ...walletObj.unlockedCosmeticKeys.map(String)])
        );
      }
    });

    mapsData.forEach((m) => {
      const author = ensureOwner(m.authorId, m.authorName);
      if (author && !author.ownedMaps.some((x) => x.id === m.id)) {
        author.ownedMaps.push({
          id: m.id,
          title: String(m.title || 'Untitled Map'),
          verified: Boolean(m.verified),
        });
      }
      if (m.worldRecordTimeMs && Number(m.worldRecordTimeMs) > 0) {
        const wrOwner = ensureOwner(m.worldRecordHolderId, m.worldRecordHolderName);
        if (wrOwner && !wrOwner.worldRecords.some((x) => x.id === m.id)) {
          wrOwner.worldRecords.push({
            id: m.id,
            title: String(m.title || 'Untitled Map'),
            timeMs: Number(m.worldRecordTimeMs),
          });
        }
      }
      if (m.petWorldRecordTimeMs && Number(m.petWorldRecordTimeMs) > 0) {
        const pwrOwner = ensureOwner(m.petWorldRecordHolderId, m.petWorldRecordHolderName);
        if (pwrOwner && !pwrOwner.petWorldRecords.some((x) => x.id === m.id)) {
          pwrOwner.petWorldRecords.push({
            id: m.id,
            title: String(m.title || 'Untitled Map'),
            timeMs: Number(m.petWorldRecordTimeMs),
            petsLabel: m.petWorldRecordPetsLabel ? String(m.petWorldRecordPetsLabel) : undefined,
          });
        }
      }
    });

    worldsData.forEach((w) => {
      const owner = ensureOwner(w.authorId, w.authorName);
      let levelsCount = 0;
      try {
        levelsCount = Array.isArray(w.levels)
          ? w.levels.length
          : w.levelsJson
          ? JSON.parse(w.levelsJson).length
          : 0;
      } catch {}
      if (owner && !owner.ownedWorlds.some((x) => x.id === w.id)) {
        owner.ownedWorlds.push({
          id: w.id,
          title: String(w.title || 'Untitled World'),
          levelsCount,
        });
      }
    });

    addonsData.forEach((a) => {
      const owner = ensureOwner(a.authorId, a.authorName);
      if (owner && !owner.ownedAddons.some((x) => x.id === a.id)) {
        owner.ownedAddons.push({
          id: a.id,
          title: String(a.title || a.name || 'Add-on'),
          category: String(a.category || 'pack'),
        });
      }
    });

    pluginsData.forEach((p) => {
      const owner = ensureOwner(p.authorId, p.authorName);
      if (owner && !owner.ownedPlugins.some((x) => x.id === p.id)) {
        owner.ownedPlugins.push({
          id: p.id,
          name: String(p.name || p.title || 'Plugin'),
        });
      }
    });

    soundsData.forEach((s) => {
      const owner = ensureOwner(s.authorId, s.authorName);
      if (owner && !owner.ownedSoundTracks.some((x) => x.id === s.id)) {
        owner.ownedSoundTracks.push({
          id: s.id,
          title: String(s.title || 'Track'),
        });
      }
    });

    return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [accountsData, profilesData, walletsData, mapsData, worldsData, addonsData, pluginsData, soundsData]);

  const allBlocksCombined = useMemo(() => {
    const customBlocks: CatalogBlockEntry[] = [];
    addonsData.forEach((a) => {
      let parsedElements = Array.isArray(a.elements) ? a.elements : [];
      if (!parsedElements.length && typeof a.elementsJson === 'string') {
        try {
          parsedElements = JSON.parse(a.elementsJson);
        } catch {}
      }
      if (Array.isArray(parsedElements)) {
        parsedElements.forEach((el: any) => {
          if (el?.type || el?.label) {
            customBlocks.push({
              type: String(el.type || el.id || 'addon_block'),
              label: String(el.label || el.type || 'Custom Block'),
              category: `Add-on: ${a.title || a.id}`,
              description: String(el.behavior || 'Custom block'),
            });
          }
        });
      }
    });
    return [...BUILTIN_BLOCKS_CATALOG, ...customBlocks];
  }, [addonsData]);

  const exportPayload = useMemo(
    () => ({
      fetchedAt,
      counts: {
        maps: mapsData.length,
        worlds: worldsData.length,
        addons: addonsData.length,
        plugins: pluginsData.length,
        soundTracks: soundsData.length,
        accounts: accountsSummary.length,
        blocks: allBlocksCombined.length,
        pets: PET_CATALOG.length,
        eggs: EGG_CATALOG.length,
        builtinMusicTracks: BUILTIN_MUSIC_TRACKS.length,
      },
      accountNames: accountsSummary.map((a) => a.name),
      accounts: accountsSummary,
      maps: mapsData.map((m) => ({
        id: m.id,
        title: m.title,
        authorName: m.authorName,
        theme: m.theme,
        difficulty: m.difficulty,
        verified: Boolean(m.verified),
        worldRecordTimeMs: m.worldRecordTimeMs || null,
        worldRecordHolderName: m.worldRecordHolderName || null,
        petWorldRecordTimeMs: m.petWorldRecordTimeMs || null,
        petWorldRecordHolderName: m.petWorldRecordHolderName || null,
      })),
      worlds: worldsData.map((w) => ({
        id: w.id,
        title: w.title,
        authorName: w.authorName,
      })),
      addons: addonsData.map((a) => ({
        id: a.id,
        title: a.title,
        authorName: a.authorName,
      })),
      blocks: allBlocksCombined,
      pets: PET_CATALOG.map((p) => ({
        id: p.id,
        name: p.name,
        rarity: p.rarityLabel,
        eggId: p.eggId,
        strength: p.strength,
        maxHp: p.maxHp,
      })),
      eggs: EGG_CATALOG.map((e) => ({
        id: e.id,
        name: e.name,
        cost: e.cost,
      })),
    }),
    [fetchedAt, mapsData, worldsData, addonsData, pluginsData, soundsData, accountsSummary, allBlocksCombined]
  );

  const formattedJson = useMemo(() => JSON.stringify(exportPayload, null, 2), [exportPayload]);

  const cleanQ = searchQuery.trim().toLowerCase();
  const filteredAccounts = useMemo(() => {
    if (!cleanQ) return accountsSummary;
    return accountsSummary.filter(
      (a) =>
        a.name.toLowerCase().includes(cleanQ) ||
        a.ownedMaps.some((m) => m.title.toLowerCase().includes(cleanQ)) ||
        a.ownedPets.some((p) => p.name.toLowerCase().includes(cleanQ)) ||
        a.ownedAddons.some((ad) => ad.title.toLowerCase().includes(cleanQ))
    );
  }, [accountsSummary, cleanQ]);

  const filteredBlocks = useMemo(() => {
    if (!cleanQ) return allBlocksCombined;
    return allBlocksCombined.filter(
      (b) =>
        b.label.toLowerCase().includes(cleanQ) ||
        b.type.toLowerCase().includes(cleanQ) ||
        b.category.toLowerCase().includes(cleanQ)
    );
  }, [allBlocksCombined, cleanQ]);

  const handleCopyJson = () => {
    sounds.playClick();
    navigator.clipboard.writeText(formattedJson);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleDownloadJson = () => {
    sounds.playClick();
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cubio-fetcher-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <FullScreenGlassShell
      title="Fetcher"
      subtitle="Live directory of all accounts, owned items, maps, worlds, add-ons, blocks, and pets"
      badge="/fetcher"
      icon={<Database className="w-5 h-5 text-cyan-600 dark:text-cyan-300" />}
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              loadAll();
            }}
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 cursor-pointer"
            title="Refresh Fetcher Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleCopyJson}
            className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-cyan-500/85 hover:bg-cyan-500 text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-12">
        {/* Summary Totals */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: 'Maps', value: mapsData.length, icon: Layers },
            { label: 'Accounts', value: accountsSummary.length, icon: Users },
            { label: 'Worlds', value: worldsData.length, icon: Globe },
            { label: 'Add-ons', value: addonsData.length, icon: Package },
            { label: 'Plugins', value: pluginsData.length, icon: Package },
            { label: 'Sounds', value: soundsData.length, icon: Layers },
            { label: 'Blocks', value: allBlocksCombined.length, icon: Blocks },
            { label: 'Pets', value: PET_CATALOG.length, icon: PawPrint },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between text-[11px] font-bold opacity-75">
                  <span>{stat.label}</span>
                  <Icon className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300" />
                </div>
                <div className="text-2xl font-mono font-black mt-1 tabular-nums">
                  {loading ? '...' : stat.value}
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter & Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 p-1 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/45 border border-white/75 dark:border-white/15">
            {(
              [
                { id: 'overview', label: 'Overview & Counts' },
                { id: 'accounts', label: `Accounts & Owned (${accountsSummary.length})` },
                { id: 'blocks', label: `Blocks & Pets (${allBlocksCombined.length + PET_CATALOG.length})` },
                { id: 'raw', label: 'Easy JSON' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveTab(tab.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-cyan-500 text-white shadow'
                    : 'hover:bg-white/50 dark:hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter accounts, blocks, pets..."
              className="w-full pl-8 pr-3 py-2 rounded-2xl backdrop-blur-2xl bg-white/55 dark:bg-slate-900/50 border border-white/75 dark:border-white/15 text-xs font-semibold focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-cyan-500" />
            <p className="text-xs font-bold opacity-75">Fetching maps, accounts, worlds, add-ons, blocks, and pets...</p>
          </div>
        ) : activeTab === 'overview' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* All Account Names */}
            <div className="rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black uppercase tracking-wider opacity-80">
                All Account Names ({accountsSummary.length})
              </h2>
              <div className="flex flex-wrap gap-2 max-h-64 overflow-y-auto">
                {accountsSummary.map((acc) => (
                  <button
                    key={acc.key}
                    type="button"
                    onClick={() => {
                      setSearchQuery(acc.name);
                      setActiveTab('accounts');
                    }}
                    className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-xs font-bold cursor-pointer"
                  >
                    {acc.name} · {acc.ownedMaps.length} maps · {acc.ownedPets.length} pets
                  </button>
                ))}
              </div>
            </div>

            {/* All Add-ons & Worlds */}
            <div className="rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black uppercase tracking-wider opacity-80">
                All Worlds ({worldsData.length}) & Add-ons ({addonsData.length})
              </h2>
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {worldsData.map((w) => (
                  <div
                    key={w.id}
                    className="px-3 py-2 rounded-xl backdrop-blur-md bg-white/45 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 flex items-center justify-between gap-2"
                  >
                    <span className="font-black truncate">World: {w.title || w.id}</span>
                    <span className="opacity-75 shrink-0">By {w.authorName || 'Creator'}</span>
                  </div>
                ))}
                {addonsData.map((a) => (
                  <div
                    key={a.id}
                    className="px-3 py-2 rounded-xl backdrop-blur-md bg-white/45 dark:bg-white/[0.06] border border-white/60 dark:border-white/15 flex items-center justify-between gap-2"
                  >
                    <span className="font-black truncate">Add-on: {a.title || a.id}</span>
                    <span className="opacity-75 shrink-0">By {a.authorName || 'Creator'}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* All Maps List */}
            <div className="lg:col-span-2 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black uppercase tracking-wider opacity-80">
                All Maps ({mapsData.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-96 overflow-y-auto pr-1">
                {mapsData.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl backdrop-blur-md bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black truncate">{m.title || 'Untitled Map'}</span>
                      <span className="font-mono text-[10px] opacity-70">{m.id}</span>
                    </div>
                    <div className="opacity-80">
                      Owner: <span className="font-bold">{m.authorName || 'Creator'}</span> · {m.theme || 'Grassland'}
                    </div>
                    <div className="text-[11px] opacity-75">
                      {m.worldRecordTimeMs ? `WR: ${formatRecordTimeMs(m.worldRecordTimeMs)} (${m.worldRecordHolderName || 'Player'})` : 'WR: None'}
                      {m.petWorldRecordTimeMs ? ` · Pet WR: ${formatRecordTimeMs(m.petWorldRecordTimeMs)}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : activeTab === 'accounts' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAccounts.map((acc) => (
              <div
                key={acc.key}
                className="rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-5 space-y-3 shadow-lg text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black">{acc.name}</h3>
                    <p className="text-[11px] font-mono opacity-65">
                      IDs: {acc.accountIds.join(', ') || 'None'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-amber-400/25 border border-amber-300/60 font-black">
                      {acc.coins.toLocaleString()} coins
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl backdrop-blur-md bg-white/40 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
                    <div className="font-black text-sm">{acc.ownedMaps.length}</div>
                    <div className="text-[10px] opacity-75">Maps</div>
                  </div>
                  <div className="p-2 rounded-xl backdrop-blur-md bg-white/40 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
                    <div className="font-black text-sm">{acc.worldRecords.length + acc.petWorldRecords.length}</div>
                    <div className="text-[10px] opacity-75">Records</div>
                  </div>
                  <div className="p-2 rounded-xl backdrop-blur-md bg-white/40 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
                    <div className="font-black text-sm">{acc.ownedPets.length}</div>
                    <div className="text-[10px] opacity-75">Pets</div>
                  </div>
                </div>

                {acc.ownedMaps.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Owned Maps:</p>
                    <p className="opacity-90">{acc.ownedMaps.map((m) => m.title).join(', ')}</p>
                  </div>
                )}
                {acc.ownedWorlds.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Owned Worlds:</p>
                    <p className="opacity-90">{acc.ownedWorlds.map((w) => w.title).join(', ')}</p>
                  </div>
                )}
                {acc.ownedAddons.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Owned Add-ons:</p>
                    <p className="opacity-90">{acc.ownedAddons.map((a) => a.title).join(', ')}</p>
                  </div>
                )}
                {acc.ownedPlugins.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Owned Plugins:</p>
                    <p className="opacity-90">{acc.ownedPlugins.map((p) => p.name).join(', ')}</p>
                  </div>
                )}
                {acc.ownedSoundTracks.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Sound Editor Tracks:</p>
                    <p className="opacity-90">{acc.ownedSoundTracks.map((s) => s.title).join(', ')}</p>
                  </div>
                )}
                {acc.ownedPets.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Owned Pets:</p>
                    <p className="opacity-90">
                      {acc.ownedPets.map((p) => `${p.name} (Lv.${p.level})`).join(', ')}
                    </p>
                  </div>
                )}
                {acc.unlockedCosmetics.length > 0 && (
                  <div>
                    <p className="font-black opacity-75 mb-1">Unlocked Shop Cosmetics:</p>
                    <p className="opacity-90">{acc.unlockedCosmetics.join(', ')}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : activeTab === 'blocks' ? (
          <div className="space-y-5">
            <div className="rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black uppercase tracking-wider opacity-80">
                All Blocks, Hazards, Enemies & Props ({filteredBlocks.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredBlocks.map((b, i) => (
                  <div
                    key={`${b.type}_${i}`}
                    className="p-3 rounded-2xl backdrop-blur-md bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black">{b.label}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-white/50 dark:bg-white/10 text-[10px] font-bold">
                        {b.category}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono opacity-65">type: {b.type}</p>
                    <p className="text-[11px] opacity-80">{b.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black uppercase tracking-wider opacity-80">
                All Eggs ({EGG_CATALOG.length}) & Pets ({PET_CATALOG.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-96 overflow-y-auto pr-1">
                {PET_CATALOG.filter(
                  (p) =>
                    !cleanQ ||
                    p.name.toLowerCase().includes(cleanQ) ||
                    p.rarityLabel.toLowerCase().includes(cleanQ) ||
                    p.eggId.toLowerCase().includes(cleanQ)
                ).map((pet) => (
                  <div
                    key={pet.id}
                    className="p-3 rounded-2xl backdrop-blur-md bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-black truncate">{pet.name}</p>
                      <p className="text-[11px] opacity-75">
                        Egg: {pet.eggId} · {pet.rarityLabel}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono font-bold opacity-75 shrink-0">
                      {pet.strength} ATK / {pet.maxHp} HP
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-slate-900/55 border border-white/75 dark:border-white/15 p-4 shadow-lg">
            <pre className="text-[11px] font-mono overflow-x-auto max-h-[65vh] leading-relaxed whitespace-pre-wrap break-words">
              {formattedJson}
            </pre>
          </div>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
