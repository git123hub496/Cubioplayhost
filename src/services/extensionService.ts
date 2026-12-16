import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { ElementType, GameMap } from '../types';

export type OfficialExtensionId = 'ext_npc' | 'ext_cars' | 'ext_expansion';

export interface OfficialExtensionElementMeta {
  type: ElementType;
  label: string;
  category: string;
  description: string;
  defaultW: number;
  defaultH: number;
  accentColor: string;
}

export interface OfficialExtensionDefinition {
  id: OfficialExtensionId;
  title: string;
  shortTag: string;
  version: string;
  aiModel: 'cubio-v3';
  officialOnly: true;
  description: string;
  summary: string;
  accentFrom: string;
  accentTo: string;
  elementTypes: ElementType[];
  items: OfficialExtensionElementMeta[];
}

export interface CloudExtensionRecord extends OfficialExtensionDefinition {
  installCount: number;
  cloudSyncedAt: string;
  payloadVersion: string;
}

export interface InstalledExtensionEntry {
  id: OfficialExtensionId;
  title: string;
  version: string;
  added: boolean;
  enabled: boolean;
  installedAt: string;
  elementTypes: ElementType[];
}

// Legacy alias kept for compatibility across callers
export type DownloadedExtensionEntry = InstalledExtensionEntry;

const INSTALLED_EXTENSIONS_STORAGE_KEY = 'cag_official_extensions_v1';
const LEGACY_EXTENSIONS_STORAGE_KEY = 'cag_downloaded_extensions_v1';

export const OFFICIAL_EXTENSIONS: OfficialExtensionDefinition[] = [
  {
    id: 'ext_npc',
    title: 'NPC Extension',
    shortTag: 'cubio-v3 AI',
    version: '6.0.0',
    aiModel: 'cubio-v3',
    officialOnly: true,
    description:
      'Adds interactive Cubio NPC characters powered autonomously by cubio-v3 with real gravity and live text & voice chat via E.',
    summary:
      'Official pack adding customizable Cubio NPC characters with real gravity and smarter cubio-v3 conversation. Walk up and press E to chat by text or voice.',
    accentFrom: '#38bdf8',
    accentTo: '#6366f1',
    elementTypes: ['cubio_npc'],
    items: [
      {
        type: 'cubio_npc',
        label: 'Cubio NPC',
        category: 'NPC Extension',
        description:
          'Interactive CubioAI companion with real gravity. Press E to open smart text and voice conversation powered by cubio-v3.',
        defaultW: 36,
        defaultH: 40,
        accentColor: '#38bdf8',
      },
    ],
  },
  {
    id: 'ext_cars',
    title: 'Car Extension',
    shortTag: 'cubio-v3 Vehicles',
    version: '6.0.0',
    aiModel: 'cubio-v3',
    officialOnly: true,
    description:
      'Adds CubioAI-driven NPC cars, heavy trucks, sports cars, buses, Trains, and custom Train Track routes.',
    summary:
      'Official vehicle add-on pack featuring autonomous CubioAI cars, buses, trucks, speeding Trains, and steel Train Tracks to guide where trains go.',
    accentFrom: '#f59e0b',
    accentTo: '#ef4444',
    elementTypes: [
      'npc_car',
      'car_truck',
      'car_sportscar',
      'car_bus',
      'car_train',
      'car_train_track',
    ],
    items: [
      {
        type: 'npc_car',
        label: 'NPC Car',
        category: 'Car Extension',
        description: 'Cruising CubioAI sedan that patrols platforms and carries riders on its roof.',
        defaultW: 64,
        defaultH: 34,
        accentColor: '#38bdf8',
      },
      {
        type: 'car_truck',
        label: 'Truck',
        category: 'Car Extension',
        description: 'Heavy cargo hauler with a tall flat trailer roof to jump across.',
        defaultW: 96,
        defaultH: 46,
        accentColor: '#f59e0b',
      },
      {
        type: 'car_sportscar',
        label: 'Sports Car',
        category: 'Car Extension',
        description: 'Turbo coupe that dashes rapidly along flat stretches.',
        defaultW: 68,
        defaultH: 28,
        accentColor: '#ef4444',
      },
      {
        type: 'car_bus',
        label: 'Bus',
        category: 'Car Extension',
        description: 'Long multi-window passenger bus ideal as a rolling bridge.',
        defaultW: 118,
        defaultH: 48,
        accentColor: '#eab308',
      },
      {
        type: 'car_train',
        label: 'Train Obstacle',
        category: 'Car Extension',
        description:
          'High-speed locomotive with trailing railcars that rides along placed Train Tracks or sweeps crossings.',
        defaultW: 156,
        defaultH: 52,
        accentColor: '#dc2626',
      },
      {
        type: 'car_train_track',
        label: 'Train Track',
        category: 'Car Extension',
        description:
          'Steel rail path telling Trains the exact horizontal and elevated route to follow.',
        defaultW: 128,
        defaultH: 16,
        accentColor: '#64748b',
      },
    ],
  },
  {
    id: 'ext_expansion',
    title: 'Cubio Expansion Pack',
    shortTag: 'cubio-v3 Powers & Fun Blocks',
    version: '6.1.0',
    aiModel: 'cubio-v3',
    officialOnly: true,
    description:
      'Official expansion adding fun blocks (Rainbow Bounce, Mystery Surprise Box, Turbo Slide, Moon Bubble) plus 3x Bigger, Enemy Morph, Coin Magnet, Time Slow, and Ghost Phase.',
    summary:
      'Packs playful interactive blocks and major powerups together: bounce sky-high on Rainbow Bounce blocks, smash Mystery Boxes for coins, zip across Turbo Slides, float in Moon Bubbles, grow 3x bigger, or morph into enemies.',
    accentFrom: '#a855f7',
    accentTo: '#ec4899',
    elementTypes: [
      'exp_rainbow_bounce',
      'exp_surprise_box',
      'exp_turbo_ice',
      'exp_zero_g_zone',
      'exp_giant_3x',
      'exp_enemy_morph',
      'exp_magnet',
      'exp_slowmo',
      'exp_phase',
    ],
    items: [
      {
        type: 'exp_rainbow_bounce',
        label: 'Rainbow Bounce Block',
        category: 'Cubio Expansion Pack',
        description:
          'Solid prism glass block that automatically launches you sky-high with rainbow sparks whenever you land on top.',
        defaultW: 64,
        defaultH: 32,
        accentColor: '#ec4899',
      },
      {
        type: 'exp_surprise_box',
        label: 'Mystery Surprise Box',
        category: 'Cubio Expansion Pack',
        description:
          'Glowing ? prize block — bonk it from underneath or hop on top to burst out confetti and +3 bonus coins.',
        defaultW: 40,
        defaultH: 40,
        accentColor: '#facc15',
      },
      {
        type: 'exp_turbo_ice',
        label: 'Turbo Slide Block',
        category: 'Cubio Expansion Pack',
        description:
          'Neon cyan turbo glass block that boosts your horizontal dash speed across wide gaps with bright spark trails.',
        defaultW: 96,
        defaultH: 32,
        accentColor: '#22d3ee',
      },
      {
        type: 'exp_zero_g_zone',
        label: 'Moon Bubble Block',
        category: 'Cubio Expansion Pack',
        description:
          'Translucent zero-gravity glass field — step inside to float weightlessly and swim smoothly in midair.',
        defaultW: 96,
        defaultH: 96,
        accentColor: '#818cf8',
      },
      {
        type: 'exp_giant_3x',
        label: '3x Bigger',
        category: 'Cubio Expansion Pack',
        description:
          'Grows your player to 3x massive scale, crushing crumble blocks and regular enemies on stomp.',
        defaultW: 38,
        defaultH: 38,
        accentColor: '#f97316',
      },
      {
        type: 'exp_enemy_morph',
        label: 'Enemy Morph',
        category: 'Cubio Expansion Pack',
        description:
          'Morphs you into a Chaser, Hopper, or Flyer enemy disguise so foes ignore you.',
        defaultW: 36,
        defaultH: 36,
        accentColor: '#a855f7',
      },
      {
        type: 'exp_magnet',
        label: 'Coin Magnet',
        category: 'Cubio Expansion Pack',
        description:
          'Attracts nearby coins and star coins smoothly straight to your player.',
        defaultW: 34,
        defaultH: 34,
        accentColor: '#ef4444',
      },
      {
        type: 'exp_slowmo',
        label: 'Time Slow',
        category: 'Cubio Expansion Pack',
        description:
          'Slows enemies, turrets, and moving hazards while keeping your movement responsive.',
        defaultW: 34,
        defaultH: 34,
        accentColor: '#06b6d4',
      },
      {
        type: 'exp_phase',
        label: 'Ghost Phase',
        category: 'Cubio Expansion Pack',
        description:
          'Grants brief translucent ghost float and temporary immunity to hazards and enemies.',
        defaultW: 34,
        defaultH: 34,
        accentColor: '#e2e8f0',
      },
    ],
  },
];

const EXTENSION_BY_ID = new Map<string, OfficialExtensionDefinition>(
  OFFICIAL_EXTENSIONS.map((ext) => [ext.id, ext])
);

const ELEMENT_TO_EXTENSION_ID = new Map<string, OfficialExtensionId>();
for (const ext of OFFICIAL_EXTENSIONS) {
  for (const elType of ext.elementTypes) {
    ELEMENT_TO_EXTENSION_ID.set(elType, ext.id);
  }
}

export function getExtensionDefinition(id: string): OfficialExtensionDefinition | undefined {
  return EXTENSION_BY_ID.get(id);
}

export function getExtensionIdForElementType(type: string): OfficialExtensionId | null {
  return ELEMENT_TO_EXTENSION_ID.get(type) ?? null;
}

let memoryExtensionsCache: Record<string, InstalledExtensionEntry> | null = null;

function normalizeInstalledMap(parsed: unknown): Record<string, InstalledExtensionEntry> {
  const normalized: Record<string, InstalledExtensionEntry> = {};
  if (!parsed || typeof parsed !== 'object') return normalized;
  const recObj = parsed as Record<string, any>;
  for (const ext of OFFICIAL_EXTENSIONS) {
    const rec = recObj[ext.id];
    if (rec && typeof rec === 'object') {
      normalized[ext.id] = {
        id: ext.id,
        title: ext.title,
        version: ext.version,
        added: rec.added !== false,
        enabled: rec.enabled !== false,
        installedAt: String(rec.installedAt || rec.downloadedAt || new Date().toISOString()),
        elementTypes: [...ext.elementTypes],
      };
    }
  }
  return normalized;
}

export function getInstalledExtensionsMap(): Record<string, InstalledExtensionEntry> {
  try {
    const raw =
      localStorage.getItem(INSTALLED_EXTENSIONS_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_EXTENSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeInstalledMap(parsed);
      memoryExtensionsCache = normalized;
      return normalized;
    }
  } catch {}
  return memoryExtensionsCache ? { ...memoryExtensionsCache } : {};
}

function saveInstalledExtensionsMap(mapObj: Record<string, InstalledExtensionEntry>): void {
  const normalized = normalizeInstalledMap(mapObj);
  memoryExtensionsCache = normalized;
  try {
    localStorage.setItem(INSTALLED_EXTENSIONS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cag_extensions_changed'));
  }
}

export function isExtensionAdded(id: string): boolean {
  const mapObj = getInstalledExtensionsMap();
  return Boolean(mapObj[id]?.added);
}

export function isExtensionEnabled(id: string): boolean {
  const mapObj = getInstalledExtensionsMap();
  return Boolean(mapObj[id]?.added && mapObj[id]?.enabled);
}

export function getEnabledExtensionIds(): OfficialExtensionId[] {
  const mapObj = getInstalledExtensionsMap();
  return OFFICIAL_EXTENSIONS.filter((ext) => Boolean(mapObj[ext.id]?.added && mapObj[ext.id]?.enabled)).map(
    (ext) => ext.id
  );
}

export function removeOfficialExtension(id: OfficialExtensionId): void {
  const mapObj = getInstalledExtensionsMap();
  if (mapObj[id]) {
    delete mapObj[id];
    saveInstalledExtensionsMap(mapObj);
  }
}

export function disableOfficialExtension(id: OfficialExtensionId): void {
  const mapObj = getInstalledExtensionsMap();
  if (mapObj[id]) {
    mapObj[id] = { ...mapObj[id], enabled: false };
    saveInstalledExtensionsMap(mapObj);
  }
}

export function toggleOfficialExtension(id: OfficialExtensionId): boolean {
  const def = getExtensionDefinition(id);
  if (!def) return false;
  const mapObj = getInstalledExtensionsMap();
  const cur = mapObj[id];
  if (cur && cur.added && cur.enabled) {
    mapObj[id] = { ...cur, enabled: false };
    saveInstalledExtensionsMap(mapObj);
    return false;
  }
  mapObj[id] = {
    id: def.id,
    title: def.title,
    version: def.version,
    added: true,
    enabled: true,
    installedAt: cur?.installedAt || new Date().toISOString(),
    elementTypes: [...def.elementTypes],
  };
  saveInstalledExtensionsMap(mapObj);
  return true;
}

// Compatibility aliases used throughout editor / play gates
export function getDownloadedExtensionsMap(): Record<string, InstalledExtensionEntry> {
  const all = getInstalledExtensionsMap();
  const activeOnly: Record<string, InstalledExtensionEntry> = {};
  for (const [k, v] of Object.entries(all)) {
    if (v.added && v.enabled) activeOnly[k] = v;
  }
  return activeOnly;
}

export function isExtensionDownloaded(id: string): boolean {
  return isExtensionEnabled(id);
}

export function getDownloadedExtensionIds(): OfficialExtensionId[] {
  return getEnabledExtensionIds();
}

export function removeDownloadedExtension(id: OfficialExtensionId): void {
  removeOfficialExtension(id);
}

/**
 * Inspects both explicit `map.requiredExtensionIds` and every placed element inside `map.elements`
 * to compute the exact list of official extensions required to play or publish the map.
 */
export function getMapRequiredExtensionIds(
  map: Partial<GameMap> | null | undefined
): OfficialExtensionId[] {
  if (!map) return [];
  const required = new Set<OfficialExtensionId>();

  if (Array.isArray(map.requiredExtensionIds)) {
    for (const id of map.requiredExtensionIds) {
      if (EXTENSION_BY_ID.has(id)) {
        required.add(id as OfficialExtensionId);
      }
    }
  }

  if (Array.isArray(map.elements)) {
    for (const el of map.elements) {
      const extId = getExtensionIdForElementType(String(el?.type || ''));
      if (extId) required.add(extId);
    }
  }

  return Array.from(required);
}

export function getMissingExtensionsForMap(
  map: Partial<GameMap> | null | undefined
): OfficialExtensionDefinition[] {
  const reqIds = getMapRequiredExtensionIds(map);
  return reqIds
    .filter((id) => !isExtensionEnabled(id))
    .map((id) => getExtensionDefinition(id))
    .filter((ext): ext is OfficialExtensionDefinition => Boolean(ext));
}

export function mapNeedsExtension(map: Partial<GameMap> | null | undefined): boolean {
  return getMissingExtensionsForMap(map).length > 0;
}

/**
 * Syncs official extension metadata with Firestore `extensions` catalog (official-only, built-in packs).
 */
export async function fetchCloudExtensionsCatalog(): Promise<CloudExtensionRecord[]> {
  const recordsById = new Map<string, CloudExtensionRecord>();

  for (const ext of OFFICIAL_EXTENSIONS) {
    recordsById.set(ext.id, {
      ...ext,
      installCount: 0,
      cloudSyncedAt: new Date().toISOString(),
      payloadVersion: ext.version,
    });
  }

  try {
    const snap = await Promise.race([
      getDocs(collection(db, 'extensions')),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    if (!snap) {
      return OFFICIAL_EXTENSIONS.map((ext) => recordsById.get(ext.id)!);
    }
    const existingIds = new Set<string>();
    snap.forEach((d) => {
      const data = d.data() as Record<string, any>;
      const id = String(data?.id || d.id);
      existingIds.add(id);
      const base = EXTENSION_BY_ID.get(id);
      if (base) {
        recordsById.set(id, {
          ...base,
          installCount: Math.max(0, Number(data?.installCount ?? data?.downloadsCount ?? 0)),
          cloudSyncedAt: String(data?.cloudSyncedAt || new Date().toISOString()),
          payloadVersion: String(data?.version || base.version),
        });
      }
    });

    void Promise.all(
      OFFICIAL_EXTENSIONS.filter((ext) => !existingIds.has(ext.id)).map((ext) =>
        setDoc(
          doc(db, 'extensions', ext.id),
          {
            id: ext.id,
            title: ext.title,
            version: ext.version,
            aiModel: ext.aiModel,
            officialOnly: true,
            description: ext.description,
            elementTypes: ext.elementTypes,
            installCount: 0,
            cloudSyncedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => {})
      )
    );
  } catch {
    // Graceful local catalog when offline
  }

  return OFFICIAL_EXTENSIONS.map((ext) => recordsById.get(ext.id)!);
}

function syncExtensionCountInBackground(def: OfficialExtensionDefinition): void {
  void (async () => {
    try {
      const ref = doc(db, 'extensions', def.id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await setDoc(
          ref,
          {
            installCount: increment(1),
            cloudSyncedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } else {
        await setDoc(
          ref,
          {
            id: def.id,
            title: def.title,
            version: def.version,
            aiModel: def.aiModel,
            officialOnly: true,
            description: def.description,
            elementTypes: def.elementTypes,
            installCount: 1,
            cloudSyncedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } catch {
      // Non-fatal: local official add-on state works offline too
    }
  })();
}

/**
 * Synchronously adds (and optionally enables) an Official Extension right inside the app,
 * just like Official Add-ons — zero computer downloads and zero network blocking.
 */
export function addOfficialExtensionSync(
  id: OfficialExtensionId,
  options?: { enableImmediately?: boolean }
): InstalledExtensionEntry {
  const def = getExtensionDefinition(id);
  if (!def) {
    throw new Error('Official extension not found.');
  }

  const shouldEnable = options?.enableImmediately !== false;
  const currentMap = getInstalledExtensionsMap();
  const isNewAdd = !currentMap[id]?.added;
  const entry: InstalledExtensionEntry = {
    id: def.id,
    title: def.title,
    version: def.version,
    added: true,
    enabled: shouldEnable,
    installedAt: currentMap[id]?.installedAt || new Date().toISOString(),
    elementTypes: [...def.elementTypes],
  };

  currentMap[id] = entry;
  saveInstalledExtensionsMap(currentMap);

  if (isNewAdd) {
    syncExtensionCountInBackground(def);
  }
  return entry;
}

/**
 * Adds & enables an Official Extension right inside the app (just like Official Add-ons — no file downloads).
 */
export async function enableOfficialExtension(
  id: OfficialExtensionId,
  options?: { enableImmediately?: boolean }
): Promise<InstalledExtensionEntry> {
  return addOfficialExtensionSync(id, options);
}

// Compatibility alias for existing callers
export async function downloadExtensionFromCloud(
  id: OfficialExtensionId
): Promise<InstalledExtensionEntry> {
  return enableOfficialExtension(id, { enableImmediately: true });
}
