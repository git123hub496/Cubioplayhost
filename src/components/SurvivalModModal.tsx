import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Package,
  Plus,
  Download,
  Trash2,
  Power,
  Loader2,
  Sparkles,
  CheckCircle2,
  SlidersHorizontal,
  PenTool,
} from 'lucide-react';
import { AvatarConfig } from '../types';
import { sounds } from '../services/sound';
import { getMyCreatorId } from '../services/mapStorage';
import { SURVIVAL_ITEMS, type SurvivalItemId } from '../services/survivalService';
import {
  fetchCommunitySurvivalMods,
  getInstalledSurvivalMods,
  installSurvivalMod,
  isSurvivalModEnabled,
  isSurvivalModInstalled,
  publishSurvivalMod,
  toggleSurvivalModEnabled,
  uninstallSurvivalMod,
  type PublishedSurvivalMod,
  type SurvivalModCookerRecipe,
  type SurvivalModCrafterRecipe,
  type SurvivalModCustomItem,
  type SurvivalModCustomMob,
} from '../services/survivalModService';
import { SvgMakerModal } from './SvgMakerModal';

interface SurvivalModModalProps {
  avatar: AvatarConfig;
  onClose: () => void;
  onModsChanged?: () => void;
}

export const SurvivalModModal: React.FC<SurvivalModModalProps> = ({
  avatar,
  onClose,
  onModsChanged,
}) => {
  const [tab, setTab] = useState<'installed' | 'community' | 'create'>('installed');
  const [installed, setInstalled] = useState<PublishedSurvivalMod[]>(() =>
    getInstalledSurvivalMods()
  );
  const [community, setCommunity] = useState<PublishedSurvivalMod[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Create mod builder state
  const [modName, setModName] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [items, setItems] = useState<SurvivalModCustomItem[]>([]);
  const [crafterRecipes, setCrafterRecipes] = useState<SurvivalModCrafterRecipe[]>([]);
  const [cookerRecipes, setCookerRecipes] = useState<SurvivalModCookerRecipe[]>([]);
  const [mobs, setMobs] = useState<SurvivalModCustomMob[]>([]);

  // New item draft
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<SurvivalModCustomItem['category']>('block');
  const [itemColor, setItemColor] = useState('#38bdf8');
  const [itemAccent, setItemAccent] = useState('#0369a1');
  const [itemPower, setItemPower] = useState(2);
  const [itemDamage, setItemDamage] = useState(24);
  const [itemHeal, setItemHeal] = useState(35);
  const [itemHardness, setItemHardness] = useState(0.7);
  const [itemLightRadius, setItemLightRadius] = useState(0);
  const [itemSvgUrl, setItemSvgUrl] = useState('');
  const [showSvgMaker, setShowSvgMaker] = useState(false);

  // New recipe draft
  const [craftOutput, setCraftOutput] = useState('');
  const [craftCount, setCraftCount] = useState(1);
  const [craftIng1, setCraftIng1] = useState<string>('wood');
  const [craftIng1Count, setCraftIng1Count] = useState(2);

  // New cooker recipe draft
  const [cookInput, setCookInput] = useState<string>('iron_ore');
  const [cookOutput, setCookOutput] = useState<string>('iron_ingot');

  // New mob draft
  const [mobName, setMobName] = useState('');
  const [mobHp, setMobHp] = useState(65);
  const [mobDamage, setMobDamage] = useState(14);
  const [mobSpeed, setMobSpeed] = useState(112);
  const [mobColorTop, setMobColorTop] = useState('#14b8a6');
  const [mobColorBot, setMobColorBot] = useState('#0f766e');
  const [mobFlying, setMobFlying] = useState(false);
  const [mobDropItem, setMobDropItem] = useState<string>('crystal');

  // Multipliers
  const [miningSpeedMult, setMiningSpeedMult] = useState(1);
  const [damageMult, setDamageMult] = useState(1);
  const [gravityMult, setGravityMult] = useState(1);
  const [mobSpawnRateMult, setMobSpawnRateMult] = useState(1);
  const [starterItem, setStarterItem] = useState('');

  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const reloadLocal = () => {
    setInstalled(getInstalledSurvivalMods());
    setRefreshTick((t) => t + 1);
    onModsChanged?.();
  };

  useEffect(() => {
    if (tab !== 'community') return;
    setLoadingCommunity(true);
    fetchCommunitySurvivalMods()
      .then((list) => setCommunity(list))
      .finally(() => setLoadingCommunity(false));
  }, [tab]);

  const draftModId = useState(
    () => `mod_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  )[0];

  const baseItemOptions = (Object.keys(SURVIVAL_ITEMS) as SurvivalItemId[]).map((id) => ({
    id,
    name: SURVIVAL_ITEMS[id].name,
  }));
  const allDraftItemOptions = [
    ...items.map((it) => ({ id: it.id, name: `${it.name} (New)` })),
    ...baseItemOptions,
  ];

  const handleAddItem = () => {
    const clean = itemName.trim();
    if (!clean) return;
    sounds.playClick();
    const slug = clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 18);
    const id = `${draftModId}_${slug || 'item'}_${items.length + 1}`;
    const newItem: SurvivalModCustomItem = {
      id,
      name: clean,
      category: itemCategory,
      color: itemColor,
      accentColor: itemAccent,
      hardness: itemCategory === 'block' ? itemHardness : undefined,
      isSolid: itemCategory === 'block',
      lightRadius: itemCategory === 'block' && itemLightRadius > 0 ? itemLightRadius : undefined,
      pickaxePower: itemCategory === 'tool' ? itemPower : undefined,
      attackDamage: itemCategory === 'weapon' ? itemDamage : undefined,
      healAmount: itemCategory === 'food' ? itemHeal : undefined,
      foodAmount: itemCategory === 'food' ? itemHeal : undefined,
      iconSvgDataUrl: itemSvgUrl || undefined,
    };
    setItems((prev) => [...prev, newItem]);
    if (!craftOutput) setCraftOutput(id);
    if (!starterItem) setStarterItem(id);
    setItemName('');
    setItemSvgUrl('');
  };

  const handleAddCrafterRecipe = () => {
    const out = craftOutput || allDraftItemOptions[0]?.id;
    if (!out) return;
    sounds.playClick();
    setCrafterRecipes((prev) => [
      ...prev,
      {
        id: `rcp_${draftModId}_${prev.length + 1}`,
        output: out,
        count: Math.max(1, craftCount),
        ingredients: [{ item: craftIng1, count: Math.max(1, craftIng1Count) }],
        requiresCrafterBlock: false,
      },
    ]);
  };

  const handleAddCookerRecipe = () => {
    if (!cookInput || !cookOutput) return;
    sounds.playClick();
    setCookerRecipes((prev) => [
      ...prev,
      {
        input: cookInput,
        output: cookOutput,
        outputCount: 1,
        cookSeconds: 3,
      },
    ]);
  };

  const handleAddMob = () => {
    const clean = mobName.trim();
    if (!clean) return;
    sounds.playClick();
    const slug = clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 16);
    const id = `modmob_${draftModId}_${slug || 'mob'}_${mobs.length + 1}`;
    setMobs((prev) => [
      ...prev,
      {
        id,
        name: clean,
        hp: Math.max(10, mobHp),
        damage: Math.max(2, mobDamage),
        speed: Math.max(40, mobSpeed),
        colorTop: mobColorTop,
        colorBottom: mobColorBot,
        eyeColor: '#ffffff',
        flying: mobFlying,
        dropItem: mobDropItem || 'crystal',
        dropCount: 1,
      },
    ]);
    setMobName('');
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) {
      setNotice('Please give your survival mod a name.');
      return;
    }
    setPublishing(true);
    setNotice(null);
    try {
      await publishSurvivalMod({
        id: draftModId,
        name: modName.trim(),
        description: modDesc.trim() || 'Custom survival gameplay mod.',
        authorId: getMyCreatorId(),
        authorName: avatar.name || 'Survivor',
        items,
        crafterRecipes,
        cookerRecipes,
        mobs,
        modifiers: {
          miningSpeedMult,
          damageMult,
          gravityMult,
          mobSpawnRateMult,
          starterItems: starterItem ? [{ item: starterItem, count: 1 }] : [],
        },
      });
      sounds.playVictory();
      reloadLocal();
      setNotice(`Mod "${modName.trim()}" installed and published to the community.`);
      setTab('installed');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not publish survival mod.');
    } finally {
      setPublishing(false);
    }
  };

  const node = (
    <div className="fixed inset-0 z-[125] flex items-center justify-center p-3 sm:p-5 bg-slate-950/55 backdrop-blur-md">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/60 dark:border-white/15 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl backdrop-blur-md bg-[#0284c7]/25 border border-[#38bdf8]/45 flex items-center justify-center text-[#0284c7] dark:text-[#7dd3fc]">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Survival Mods
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Create and install custom items, blocks, crafting recipes, mobs, and world rules
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(['installed', 'community', 'create'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setTab(t);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black capitalize transition cursor-pointer backdrop-blur-md border ${
                  tab === t
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow'
                    : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-800 dark:text-slate-200'
                }`}
              >
                {t === 'create' ? 'Create Mod' : t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="p-2 rounded-xl backdrop-blur-md bg-white/60 dark:bg-white/10 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-slate-900 dark:text-white">
          {notice && (
            <div className="p-3 rounded-2xl backdrop-blur-md bg-emerald-500/15 border border-emerald-400/50 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* INSTALLED TAB */}
          {tab === 'installed' && (
            <div className="space-y-3" data-tick={refreshTick}>
              {installed.length === 0 ? (
                <div className="p-10 rounded-3xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/65 dark:border-white/15 text-center space-y-3">
                  <p className="text-sm font-bold opacity-80">No Survival Mods installed yet.</p>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('community')}
                      className="px-4 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-black cursor-pointer"
                    >
                      Browse Community Mods
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('create')}
                      className="px-4 py-2 rounded-2xl backdrop-blur-md bg-white/70 dark:bg-white/15 border border-white/80 dark:border-white/20 text-xs font-black cursor-pointer"
                    >
                      Build Your Own Mod
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {installed.map((mod) => {
                    const enabled = isSurvivalModEnabled(mod.id);
                    return (
                      <div
                        key={mod.id}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 space-y-2.5 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black">{mod.name}</h3>
                            <p className="text-[11px] opacity-75">by {mod.authorName}</p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                              enabled
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-800 dark:text-emerald-200'
                                : 'bg-slate-500/20 border-slate-400/40 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {enabled ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <p className="text-xs opacity-80 line-clamp-2">{mod.description}</p>
                        <div className="text-[10px] font-semibold opacity-70 flex flex-wrap gap-2">
                          <span>{mod.items?.length || 0} items</span>
                          <span>{mod.crafterRecipes?.length || 0} craft recipes</span>
                          <span>{mod.mobs?.length || 0} custom mobs</span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              toggleSurvivalModEnabled(mod.id);
                              reloadLocal();
                            }}
                            className="flex-1 py-1.5 px-3 rounded-xl backdrop-blur-md bg-white/70 dark:bg-white/15 hover:bg-white dark:hover:bg-white/25 border border-white/80 dark:border-white/20 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{enabled ? 'Disable' : 'Enable'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              uninstallSurvivalMod(mod.id);
                              reloadLocal();
                            }}
                            className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-700 dark:text-rose-200 cursor-pointer"
                            title="Uninstall"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* COMMUNITY TAB */}
          {tab === 'community' && (
            <div className="space-y-3">
              {loadingCommunity ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs font-bold opacity-75">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading Community Survival Mods...</span>
                </div>
              ) : community.length === 0 ? (
                <div className="p-10 rounded-3xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/65 dark:border-white/15 text-center space-y-2">
                  <p className="text-sm font-bold opacity-80">No community mods published yet.</p>
                  <button
                    type="button"
                    onClick={() => setTab('create')}
                    className="px-4 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-black cursor-pointer"
                  >
                    Create the First Mod
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {community.map((mod) => {
                    const already = isSurvivalModInstalled(mod.id);
                    return (
                      <div
                        key={mod.id}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.08] border border-white/75 dark:border-white/20 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black">{mod.name}</h3>
                            <p className="text-[11px] opacity-75">by {mod.authorName}</p>
                          </div>
                          <span className="text-[10px] font-mono opacity-65">
                            {mod.downloads || 0} installs
                          </span>
                        </div>
                        <p className="text-xs opacity-80">{mod.description}</p>
                        <div className="text-[10px] font-semibold opacity-70 flex flex-wrap gap-2">
                          <span>{mod.items?.length || 0} items</span>
                          <span>{mod.crafterRecipes?.length || 0} recipes</span>
                          <span>{mod.mobs?.length || 0} mobs</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playVictory();
                            installSurvivalMod(mod);
                            reloadLocal();
                            setNotice(`Installed "${mod.name}".`);
                          }}
                          className={`w-full py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                            already
                              ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-800 dark:text-emerald-200'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{already ? 'Reinstall / Update' : 'Install & Enable'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* CREATE MOD TAB */}
          {tab === 'create' && (
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold block mb-1">Mod Name *</label>
                  <input
                    type="text"
                    value={modName}
                    onChange={(e) => setModName(e.target.value)}
                    placeholder="e.g. Emerald Expansion"
                    className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Description</label>
                  <input
                    type="text"
                    value={modDesc}
                    onChange={(e) => setModDesc(e.target.value)}
                    placeholder="Adds custom blocks, weapons, mobs & world rules"
                    className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                  />
                </div>
              </div>

              {/* Custom Items & Blocks */}
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Custom Items, Blocks, Tools & Food ({items.length})</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                  <div>
                    <label className="text-[10px] font-bold block mb-1">Item Name</label>
                    <input
                      type="text"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. Emerald Block"
                      className="w-full px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold block mb-1">Category</label>
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as any)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                    >
                      <option value="block">Placeable Block</option>
                      <option value="tool">Pickaxe Tool</option>
                      <option value="weapon">Sword Weapon</option>
                      <option value="food">Healing Food</option>
                      <option value="material">Crafting Material</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <div>
                      <label className="text-[10px] font-bold block mb-1">Main</label>
                      <input
                        type="color"
                        value={itemColor}
                        onChange={(e) => setItemColor(e.target.value)}
                        className="w-9 h-8 rounded border-0 bg-transparent cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold block mb-1">Accent</label>
                      <input
                        type="color"
                        value={itemAccent}
                        onChange={(e) => setItemAccent(e.target.value)}
                        className="w-9 h-8 rounded border-0 bg-transparent cursor-pointer"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSvgMaker(true)}
                      className="px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-[#0284c7]/25 border border-[#38bdf8]/45 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>{itemSvgUrl ? 'Edit SVG' : 'SVG'}</span>
                    </button>
                  </div>
                  <div>
                    {itemCategory === 'tool' && (
                      <label className="text-[10px] font-bold block mb-1">
                        Pick Power: {itemPower}x
                        <input
                          type="range"
                          min={1}
                          max={12}
                          step={0.5}
                          value={itemPower}
                          onChange={(e) => setItemPower(Number(e.target.value))}
                          className="w-full accent-indigo-500"
                        />
                      </label>
                    )}
                    {itemCategory === 'weapon' && (
                      <label className="text-[10px] font-bold block mb-1">
                        Damage: {itemDamage}
                        <input
                          type="range"
                          min={10}
                          max={120}
                          step={2}
                          value={itemDamage}
                          onChange={(e) => setItemDamage(Number(e.target.value))}
                          className="w-full accent-indigo-500"
                        />
                      </label>
                    )}
                    {itemCategory === 'food' && (
                      <label className="text-[10px] font-bold block mb-1">
                        Heal: +{itemHeal}
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={itemHeal}
                          onChange={(e) => setItemHeal(Number(e.target.value))}
                          className="w-full accent-indigo-500"
                        />
                      </label>
                    )}
                    {itemCategory === 'block' && (
                      <div className="flex gap-2">
                        <label className="text-[10px] font-bold block flex-1">
                          Hardness: {itemHardness}s
                          <input
                            type="range"
                            min={0.2}
                            max={3}
                            step={0.1}
                            value={itemHardness}
                            onChange={(e) => setItemHardness(Number(e.target.value))}
                            className="w-full accent-indigo-500"
                          />
                        </label>
                        <label className="text-[10px] font-bold block flex-1">
                          Light: {itemLightRadius}
                          <input
                            type="range"
                            min={0}
                            max={240}
                            step={20}
                            value={itemLightRadius}
                            onChange={(e) => setItemLightRadius(Number(e.target.value))}
                            className="w-full accent-indigo-500"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item to Mod</span>
                </button>
                {items.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {items.map((it) => (
                      <span
                        key={it.id}
                        className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/75 dark:border-white/20 text-[11px] font-bold flex items-center gap-2"
                      >
                        <span
                          className="w-3 h-3 rounded"
                          style={{ backgroundColor: it.color }}
                        />
                        <span>{it.name}</span>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                          className="text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Crafter & Cooker Recipes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider">
                    Crafter Recipes ({crafterRecipes.length})
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={craftOutput}
                      onChange={(e) => setCraftOutput(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                    >
                      <option value="">Output Item...</option>
                      {allDraftItemOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={craftCount}
                      onChange={(e) => setCraftCount(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                      title="Output qty"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={craftIng1}
                      onChange={(e) => setCraftIng1(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                    >
                      {allDraftItemOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          Need: {o.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={craftIng1Count}
                      onChange={(e) => setCraftIng1Count(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                      title="Ingredient qty"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCrafterRecipe}
                    className="w-full py-1.5 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    + Add Crafter Recipe
                  </button>
                </div>

                <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider">
                    Cooker Smelt Recipes ({cookerRecipes.length})
                  </h4>
                  <select
                    value={cookInput}
                    onChange={(e) => setCookInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                  >
                    {allDraftItemOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        Input: {o.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={cookOutput}
                    onChange={(e) => setCookOutput(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                  >
                    {allDraftItemOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        Output: {o.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCookerRecipe}
                    className="w-full py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
                  >
                    + Add Cooker Recipe
                  </button>
                </div>
              </div>

              {/* Custom Mobs */}
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider">
                  Custom Night & Cave Mobs ({mobs.length})
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                  <input
                    type="text"
                    value={mobName}
                    onChange={(e) => setMobName(e.target.value)}
                    placeholder="Mob Name"
                    className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                  />
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={mobHp}
                    onChange={(e) => setMobHp(Number(e.target.value))}
                    placeholder="HP"
                    className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                    title="Mob HP"
                  />
                  <input
                    type="number"
                    min={2}
                    max={80}
                    value={mobDamage}
                    onChange={(e) => setMobDamage(Number(e.target.value))}
                    placeholder="DMG"
                    className="px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs"
                    title="Mob Damage"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={mobColorTop}
                      onChange={(e) => setMobColorTop(e.target.value)}
                      className="w-8 h-7 bg-transparent border-0"
                    />
                    <input
                      type="color"
                      value={mobColorBot}
                      onChange={(e) => setMobColorBot(e.target.value)}
                      className="w-8 h-7 bg-transparent border-0"
                    />
                    <label className="text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mobFlying}
                        onChange={(e) => setMobFlying(e.target.checked)}
                      />
                      <span>Fly</span>
                    </label>
                  </div>
                  <select
                    value={mobDropItem}
                    onChange={(e) => setMobDropItem(e.target.value)}
                    className="px-2 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                  >
                    {allDraftItemOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        Drop: {o.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddMob}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                >
                  + Add Custom Mob
                </button>
              </div>

              {/* World Modifiers */}
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>World Gameplay Modifiers</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] font-bold">
                  <label>
                    Mine Speed: {miningSpeedMult.toFixed(1)}x
                    <input
                      type="range"
                      min={0.5}
                      max={4}
                      step={0.25}
                      value={miningSpeedMult}
                      onChange={(e) => setMiningSpeedMult(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </label>
                  <label>
                    Sword Damage: {damageMult.toFixed(1)}x
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.25}
                      value={damageMult}
                      onChange={(e) => setDamageMult(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </label>
                  <label>
                    Gravity: {gravityMult.toFixed(2)}x
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.05}
                      value={gravityMult}
                      onChange={(e) => setGravityMult(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </label>
                  <label>
                    Mob Rate: {mobSpawnRateMult.toFixed(1)}x
                    <input
                      type="range"
                      min={0.25}
                      max={3}
                      step={0.25}
                      value={mobSpawnRateMult}
                      onChange={(e) => setMobSpawnRateMult(Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </label>
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">
                    Starter Bonus Item (Granted on World Join)
                  </label>
                  <select
                    value={starterItem}
                    onChange={(e) => setStarterItem(e.target.value)}
                    className="w-full sm:w-72 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 text-xs"
                  >
                    <option value="">None</option>
                    {allDraftItemOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={publishing}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black shadow-lg disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {publishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Publishing & Installing Mod...</span>
                  </>
                ) : (
                  <span>Publish & Enable Survival Mod</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {showSvgMaker && (
        <SvgMakerModal
          targetLabel={itemName.trim() || 'Mod Item'}
          onApplySvgDataUrl={(url) => setItemSvgUrl(url)}
          onClose={() => setShowSvgMaker(false)}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
};
