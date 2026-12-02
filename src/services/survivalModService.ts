import {
  collection,
  doc,
  getDocs,
  increment,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  COOKER_RECIPES,
  CRAFTER_RECIPES,
  SURVIVAL_ITEMS,
  type CookerRecipe,
  type CrafterRecipe,
  type SurvivalItemDef,
  type SurvivalItemId,
  type SurvivalMobMoveProfile,
} from './survivalService';

export interface SurvivalModCustomItem {
  id: string;
  name: string;
  category: 'block' | 'material' | 'tool' | 'weapon' | 'food';
  color: string;
  accentColor: string;
  hardness?: number;
  pickaxePower?: number;
  attackDamage?: number;
  healAmount?: number;
  foodAmount?: number;
  lightRadius?: number;
  isSolid?: boolean;
  iconSvgDataUrl?: string;
}

export interface SurvivalModCrafterRecipe {
  id: string;
  output: string;
  count: number;
  ingredients: Array<{ item: string; count: number }>;
  requiresCrafterBlock?: boolean;
}

export interface SurvivalModCookerRecipe {
  input: string;
  output: string;
  outputCount: number;
  cookSeconds: number;
}

export interface SurvivalModCustomMob {
  id: string;
  name: string;
  hp: number;
  damage: number;
  speed: number;
  colorTop: string;
  colorBottom: string;
  eyeColor: string;
  flying?: boolean;
  hopper?: boolean;
  dropItem?: string;
  dropCount?: number;
}

export interface SurvivalModWorldModifiers {
  miningSpeedMult?: number;
  damageMult?: number;
  gravityMult?: number;
  mobSpawnRateMult?: number;
  starterItems?: Array<{ item: string; count: number }>;
}

export interface PublishedSurvivalMod {
  id: string;
  name: string;
  description: string;
  authorId: string;
  authorName: string;
  items: SurvivalModCustomItem[];
  crafterRecipes: SurvivalModCrafterRecipe[];
  cookerRecipes: SurvivalModCookerRecipe[];
  mobs: SurvivalModCustomMob[];
  modifiers: SurvivalModWorldModifiers;
  downloads: number;
  createdAt: string;
  updatedAt: string;
}

const INSTALLED_KEY = 'cag_survival_mods_installed_v1';
const ENABLED_KEY = 'cag_survival_mods_enabled_v1';
const modListeners = new Set<() => void>();

function notifyModListeners() {
  for (const cb of modListeners) cb();
}

export function subscribeSurvivalMods(cb: () => void): () => void {
  modListeners.add(cb);
  return () => {
    modListeners.delete(cb);
  };
}

export function getInstalledSurvivalMods(): PublishedSurvivalMod[] {
  try {
    const raw = localStorage.getItem(INSTALLED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PublishedSurvivalMod[]) : [];
  } catch {
    return [];
  }
}

export function getEnabledSurvivalModMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(ENABLED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function isSurvivalModInstalled(modId: string): boolean {
  return getInstalledSurvivalMods().some((m) => m.id === modId);
}

export function isSurvivalModEnabled(modId: string): boolean {
  if (!isSurvivalModInstalled(modId)) return false;
  const map = getEnabledSurvivalModMap();
  return map[modId] !== false;
}

export function toggleSurvivalModEnabled(modId: string): boolean {
  const map = getEnabledSurvivalModMap();
  const next = map[modId] === false;
  map[modId] = next;
  try {
    localStorage.setItem(ENABLED_KEY, JSON.stringify(map));
  } catch {}
  notifyModListeners();
  return next;
}

export function installSurvivalMod(mod: PublishedSurvivalMod): void {
  const list = getInstalledSurvivalMods().filter((m) => m.id !== mod.id);
  list.unshift(mod);
  const map = getEnabledSurvivalModMap();
  map[mod.id] = true;
  try {
    localStorage.setItem(INSTALLED_KEY, JSON.stringify(list));
    localStorage.setItem(ENABLED_KEY, JSON.stringify(map));
  } catch {}
  notifyModListeners();
  updateDoc(doc(db, 'survival_mods', mod.id), { downloads: increment(1) }).catch(() => {});
}

export function uninstallSurvivalMod(modId: string): void {
  const list = getInstalledSurvivalMods().filter((m) => m.id !== modId);
  try {
    localStorage.setItem(INSTALLED_KEY, JSON.stringify(list));
  } catch {}
  notifyModListeners();
}

export function getActiveSurvivalMods(): PublishedSurvivalMod[] {
  const map = getEnabledSurvivalModMap();
  return getInstalledSurvivalMods().filter((m) => map[m.id] !== false);
}

export async function fetchCommunitySurvivalMods(): Promise<PublishedSurvivalMod[]> {
  try {
    const q = query(collection(db, 'survival_mods'), orderBy('updatedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublishedSurvivalMod);
  } catch {
    return getInstalledSurvivalMods();
  }
}

export async function publishSurvivalMod(
  mod: Omit<PublishedSurvivalMod, 'downloads' | 'createdAt' | 'updatedAt'> & {
    createdAt?: string;
  }
): Promise<PublishedSurvivalMod> {
  const now = new Date().toISOString();
  const full: PublishedSurvivalMod = {
    ...mod,
    downloads: 1,
    createdAt: mod.createdAt || now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'survival_mods', full.id), full, { merge: true });
  installSurvivalMod(full);
  return full;
}

export function resolveSurvivalItemDef(itemId: string | null | undefined): SurvivalItemDef | null {
  if (!itemId) return null;
  if (itemId in SURVIVAL_ITEMS) {
    return SURVIVAL_ITEMS[itemId as SurvivalItemId];
  }
  const activeMods = getActiveSurvivalMods();
  for (const mod of activeMods) {
    const found = mod.items?.find((it) => it.id === itemId);
    if (found) {
      return {
        id: found.id as SurvivalItemId,
        name: found.name,
        category: found.category,
        placeableBlock: found.category === 'block' ? (found.id as any) : undefined,
        hardness: found.hardness ?? 0.85,
        dropItem: found.id as SurvivalItemId,
        dropCount: 1,
        pickaxePower: found.pickaxePower,
        attackDamage: found.attackDamage,
        healAmount: found.healAmount,
        foodAmount: found.foodAmount,
        color: found.color || '#38bdf8',
        accentColor: found.accentColor || '#0f172a',
        lightRadius: found.lightRadius,
        isSolid: found.isSolid !== false,
      };
    }
  }
  return null;
}

export function getModItemCustomSvg(itemId: string | null | undefined): string | undefined {
  if (!itemId || !itemId.startsWith('mod_')) return undefined;
  for (const mod of getActiveSurvivalMods()) {
    const found = mod.items?.find((it) => it.id === itemId);
    if (found?.iconSvgDataUrl) return found.iconSvgDataUrl;
  }
  return undefined;
}

export function getAllSurvivalCrafterRecipes(): CrafterRecipe[] {
  const custom: CrafterRecipe[] = [];
  for (const mod of getActiveSurvivalMods()) {
    for (const rcp of mod.crafterRecipes || []) {
      custom.push({
        id: rcp.id,
        output: rcp.output as SurvivalItemId,
        count: Math.max(1, rcp.count || 1),
        ingredients: (rcp.ingredients || []).map((i) => ({
          item: i.item as SurvivalItemId,
          count: Math.max(1, i.count || 1),
        })),
        requiresCrafterBlock: Boolean(rcp.requiresCrafterBlock),
      });
    }
  }
  return [...custom, ...CRAFTER_RECIPES];
}

export function getAllSurvivalCookerRecipes(): CookerRecipe[] {
  const custom: CookerRecipe[] = [];
  for (const mod of getActiveSurvivalMods()) {
    for (const rcp of mod.cookerRecipes || []) {
      custom.push({
        input: rcp.input as SurvivalItemId,
        output: rcp.output as SurvivalItemId,
        outputCount: Math.max(1, rcp.outputCount || 1),
        cookSeconds: Math.max(1, rcp.cookSeconds || 3),
      });
    }
  }
  return [...custom, ...COOKER_RECIPES];
}

export function findSurvivalCookerRecipe(input: string | null): CookerRecipe | null {
  if (!input) return null;
  return getAllSurvivalCookerRecipes().find((r) => r.input === input) || null;
}

export function getActiveSurvivalModModifiers(): {
  miningSpeedMult: number;
  damageMult: number;
  gravityMult: number;
  mobSpawnRateMult: number;
  starterItems: Array<{ item: string; count: number }>;
  customMobs: SurvivalModCustomMob[];
} {
  let miningSpeedMult = 1;
  let damageMult = 1;
  let gravityMult = 1;
  let mobSpawnRateMult = 1;
  const starterItems: Array<{ item: string; count: number }> = [];
  const customMobs: SurvivalModCustomMob[] = [];

  for (const mod of getActiveSurvivalMods()) {
    const m = mod.modifiers || {};
    if (typeof m.miningSpeedMult === 'number' && m.miningSpeedMult > 0) {
      miningSpeedMult *= m.miningSpeedMult;
    }
    if (typeof m.damageMult === 'number' && m.damageMult > 0) {
      damageMult *= m.damageMult;
    }
    if (typeof m.gravityMult === 'number' && m.gravityMult > 0) {
      gravityMult *= m.gravityMult;
    }
    if (typeof m.mobSpawnRateMult === 'number' && m.mobSpawnRateMult > 0) {
      mobSpawnRateMult *= m.mobSpawnRateMult;
    }
    if (Array.isArray(m.starterItems)) {
      for (const s of m.starterItems) {
        if (s?.item && s.count > 0) starterItems.push(s);
      }
    }
    if (Array.isArray(mod.mobs)) {
      customMobs.push(...mod.mobs);
    }
  }

  return {
    miningSpeedMult: Math.max(0.25, Math.min(8, miningSpeedMult)),
    damageMult: Math.max(0.25, Math.min(8, damageMult)),
    gravityMult: Math.max(0.35, Math.min(2.5, gravityMult)),
    mobSpawnRateMult: Math.max(0.2, Math.min(5, mobSpawnRateMult)),
    starterItems,
    customMobs,
  };
}

export function getCustomSurvivalMobById(kind: string): SurvivalModCustomMob | null {
  for (const mod of getActiveSurvivalMods()) {
    const found = mod.mobs?.find((m) => m.id === kind);
    if (found) return found;
  }
  return null;
}

export function getCustomMobMoveProfile(kind: string): SurvivalMobMoveProfile | null {
  const m = getCustomSurvivalMobById(kind);
  if (!m) return null;
  return {
    width: 30,
    height: 30,
    speed: Math.max(40, Math.min(240, m.speed || 104)),
    flying: Boolean(m.flying),
    hopper: Boolean(m.hopper),
  };
}

export function getKnownSurvivalSelectableItems(): Array<{ id: string; name: string }> {
  const base = (Object.keys(SURVIVAL_ITEMS) as SurvivalItemId[]).map((id) => ({
    id,
    name: SURVIVAL_ITEMS[id].name,
  }));
  const modOnes: Array<{ id: string; name: string }> = [];
  for (const mod of getActiveSurvivalMods()) {
    for (const it of mod.items || []) {
      modOnes.push({ id: it.id, name: `${it.name} (Mod)` });
    }
  }
  return [...modOnes, ...base];
}
