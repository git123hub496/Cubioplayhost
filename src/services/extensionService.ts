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

export type OfficialExtensionId = 'ext_npc' | 'ext_cars';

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
  aiModel: 'cubio-v2';
  description: string;
  summary: string;
  accentFrom: string;
  accentTo: string;
  sizeKb: number;
  elementTypes: ElementType[];
  items: OfficialExtensionElementMeta[];
}

export interface CloudExtensionRecord extends OfficialExtensionDefinition {
  downloadsCount: number;
  cloudSyncedAt: string;
  payloadVersion: string;
}

export interface DownloadedExtensionEntry {
  id: OfficialExtensionId;
  title: string;
  version: string;
  downloadedAt: string;
  source: 'cloud' | 'file';
  sizeKb: number;
  elementTypes: ElementType[];
}

const DOWNLOADED_EXTENSIONS_STORAGE_KEY = 'cag_downloaded_extensions_v1';

export const OFFICIAL_EXTENSIONS: OfficialExtensionDefinition[] = [
  {
    id: 'ext_npc',
    title: 'NPC Extension',
    shortTag: 'cubio-v2 AI',
    version: '5.0.0',
    aiModel: 'cubio-v2',
    description:
      'Adds interactive Cubio NPC characters powered autonomously by cubio-v2 with live text chat and voice input/output via E.',
    summary:
      'Place customizable Cubio NPC characters in any level. Players walk up and press E to chat or talk using their microphone, with anyone able to name the NPC or let CubioAI run it on its own.',
    accentFrom: '#38bdf8',
    accentTo: '#6366f1',
    sizeKb: 184,
    elementTypes: ['cubio_npc'],
    items: [
      {
        type: 'cubio_npc',
        label: 'Cubio NPC',
        category: 'NPC Extension',
        description:
          'Interactive CubioAI companion. Press E to open text and voice conversation powered by cubio-v2.',
        defaultW: 36,
        defaultH: 40,
        accentColor: '#38bdf8',
      },
    ],
  },
  {
    id: 'ext_cars',
    title: 'Car Extension',
    shortTag: 'cubio-v2 Vehicles',
    version: '5.0.0',
    aiModel: 'cubio-v2',
    description:
      'Adds CubioAI-driven NPC cars, heavy trucks, sports cars, passenger buses, and high-speed Train crossing obstacles.',
    summary:
      'Populate city streets, bridges, and crossings with autonomous CubioAI vehicles. Ride vehicle roofs across gaps or watch out for speeding Train obstacles.',
    accentFrom: '#f59e0b',
    accentTo: '#ef4444',
    sizeKb: 246,
    elementTypes: ['npc_car', 'car_truck', 'car_sportscar', 'car_bus', 'car_train'],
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
        description: 'High-speed locomotive with trailing railcars that sweeps crossings on an interval.',
        defaultW: 156,
        defaultH: 52,
        accentColor: '#dc2626',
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

export function getDownloadedExtensionsMap(): Record<string, DownloadedExtensionEntry> {
  try {
    const raw = localStorage.getItem(DOWNLOADED_EXTENSIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, DownloadedExtensionEntry>;
    }
  } catch {}
  return {};
}

function saveDownloadedExtensionsMap(mapObj: Record<string, DownloadedExtensionEntry>): void {
  try {
    localStorage.setItem(DOWNLOADED_EXTENSIONS_STORAGE_KEY, JSON.stringify(mapObj));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cag_extensions_changed'));
  }
}

export function isExtensionDownloaded(id: string): boolean {
  const mapObj = getDownloadedExtensionsMap();
  return Boolean(mapObj[id]);
}

export function getDownloadedExtensionIds(): OfficialExtensionId[] {
  const mapObj = getDownloadedExtensionsMap();
  return OFFICIAL_EXTENSIONS.filter((ext) => Boolean(mapObj[ext.id])).map((ext) => ext.id);
}

export function removeDownloadedExtension(id: OfficialExtensionId): void {
  const mapObj = getDownloadedExtensionsMap();
  if (mapObj[id]) {
    delete mapObj[id];
    saveDownloadedExtensionsMap(mapObj);
  }
}

/**
 * Inspects both explicit `map.requiredExtensionIds` and every placed element inside `map.elements`
 * to compute the exact list of official extensions required to play or publish the map.
 */
export function getMapRequiredExtensionIds(map: Partial<GameMap> | null | undefined): OfficialExtensionId[] {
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

export function getMissingExtensionsForMap(map: Partial<GameMap> | null | undefined): OfficialExtensionDefinition[] {
  const reqIds = getMapRequiredExtensionIds(map);
  return reqIds
    .filter((id) => !isExtensionDownloaded(id))
    .map((id) => getExtensionDefinition(id))
    .filter((ext): ext is OfficialExtensionDefinition => Boolean(ext));
}

export function mapNeedsExtension(map: Partial<GameMap> | null | undefined): boolean {
  return getMissingExtensionsForMap(map).length > 0;
}

/**
 * Ensures official extension records exist in Firestore `extensions` collection and returns cloud stats.
 */
export async function fetchCloudExtensionsCatalog(): Promise<CloudExtensionRecord[]> {
  const recordsById = new Map<string, CloudExtensionRecord>();

  for (const ext of OFFICIAL_EXTENSIONS) {
    recordsById.set(ext.id, {
      ...ext,
      downloadsCount: 0,
      cloudSyncedAt: new Date().toISOString(),
      payloadVersion: ext.version,
    });
  }

  try {
    const snap = await getDocs(collection(db, 'extensions'));
    const existingIds = new Set<string>();
    snap.forEach((d) => {
      const data = d.data() as Record<string, any>;
      const id = String(data?.id || d.id);
      existingIds.add(id);
      const base = EXTENSION_BY_ID.get(id);
      if (base) {
        recordsById.set(id, {
          ...base,
          downloadsCount: Math.max(0, Number(data?.downloadsCount || 0)),
          cloudSyncedAt: String(data?.cloudSyncedAt || new Date().toISOString()),
          payloadVersion: String(data?.version || base.version),
        });
      }
    });

    // Seed any missing official extension doc to cloud silently
    await Promise.all(
      OFFICIAL_EXTENSIONS.filter((ext) => !existingIds.has(ext.id)).map((ext) =>
        setDoc(
          doc(db, 'extensions', ext.id),
          {
            id: ext.id,
            title: ext.title,
            version: ext.version,
            aiModel: ext.aiModel,
            description: ext.description,
            elementTypes: ext.elementTypes,
            sizeKb: ext.sizeKb,
            downloadsCount: 0,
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

/**
 * Downloads an official extension pack from Firestore Cloud (`extensions/{id}`)
 * into computer/browser storage so maps using it can be played and edited.
 */
export async function downloadExtensionFromCloud(
  id: OfficialExtensionId,
  options?: { saveFileToComputer?: boolean }
): Promise<DownloadedExtensionEntry> {
  const def = getExtensionDefinition(id);
  if (!def) {
    throw new Error('Official extension not found.');
  }

  let version = def.version;
  try {
    const ref = doc(db, 'extensions', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, any>;
      if (typeof data?.version === 'string' && data.version.trim()) {
        version = data.version.trim();
      }
      await setDoc(
        ref,
        {
          downloadsCount: increment(1),
          cloudSyncedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    } else {
      await setDoc(
        ref,
        {
          id: def.id,
          title: def.title,
          version: def.version,
          aiModel: def.aiModel,
          description: def.description,
          elementTypes: def.elementTypes,
          sizeKb: def.sizeKb,
          downloadsCount: 1,
          cloudSyncedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }
  } catch {
    // Offline/cache fallback still installs official pack locally
  }

  const entry: DownloadedExtensionEntry = {
    id: def.id,
    title: def.title,
    version,
    downloadedAt: new Date().toISOString(),
    source: 'cloud',
    sizeKb: def.sizeKb,
    elementTypes: [...def.elementTypes],
  };

  const currentMap = getDownloadedExtensionsMap();
  currentMap[id] = entry;
  saveDownloadedExtensionsMap(currentMap);

  if (options?.saveFileToComputer) {
    exportExtensionPackageFile(def);
  }

  return entry;
}

/**
 * Downloads a `.cubioext` package file directly to the user's computer Downloads folder.
 */
export function exportExtensionPackageFile(ext: OfficialExtensionDefinition): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const payload = JSON.stringify(
      {
        format: 'cubio-official-extension',
        schemaVersion: '5.0',
        id: ext.id,
        title: ext.title,
        version: ext.version,
        aiModel: ext.aiModel,
        description: ext.description,
        elementTypes: ext.elementTypes,
        items: ext.items,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ext.id}-v${ext.version}.cubioext`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {}
}

export function importExtensionPackageJson(rawJson: string): DownloadedExtensionEntry {
  const parsed = JSON.parse(rawJson) as Record<string, any>;
  const id = String(parsed?.id || '') as OfficialExtensionId;
  const def = getExtensionDefinition(id);
  if (!def || parsed?.format !== 'cubio-official-extension') {
    throw new Error('Invalid Cubio Extension package file.');
  }
  const entry: DownloadedExtensionEntry = {
    id: def.id,
    title: def.title,
    version: String(parsed?.version || def.version),
    downloadedAt: new Date().toISOString(),
    source: 'file',
    sizeKb: def.sizeKb,
    elementTypes: [...def.elementTypes],
  };
  const currentMap = getDownloadedExtensionsMap();
  currentMap[def.id] = entry;
  saveDownloadedExtensionsMap(currentMap);
  return entry;
}
