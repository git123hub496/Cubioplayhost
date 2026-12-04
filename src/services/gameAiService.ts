import {
  CustomAddonColor,
  CustomAddonElement,
  CustomTheme,
  DifficultyType,
  GameMap,
  LevelElement,
  MapGameMode,
  PluginCanvasShape,
  PluginWordBlock,
  PublishedAddon,
  ThemeType,
} from '../types';
import {
  generateMapId,
  getCurrentUsername,
  getMyCreatorId,
  saveLocalMap,
} from './mapStorage';
import {
  installAddon,
  isAddonEnabled,
  publishCommunityAddon,
  toggleAddonEnabled,
} from './addonService';
import { incrementProfileStat } from './profileService';

export type AiProviderId = 'gameai' | 'groq' | 'chatgpt';

export interface AiProviderInfo {
  id: AiProviderId;
  label: string;
  model: string;
  secretName: string;
  configured: boolean;
}

export interface GameAiQuotaStatus {
  provider: AiProviderId;
  providerLabel: string;
  secretName: string;
  configured: boolean;
  model: string;
  status: 'ready' | 'rate_limited' | 'invalid' | 'missing';
  rpmUsed: number;
  rpmLimit: number;
  rpmRemaining: number;
  rpdUsed: number;
  rpdLimit: number;
  rpdRemaining: number;
  tpmUsed: number;
  tpmLimit: number;
  tpmRemaining: number;
  tokensToday: number;
  promptTokensToday: number;
  outputTokensToday: number;
  lastRunTokens: number;
  cooldownRemainingSec: number;
  lastErrorMessage: string | null;
  lastLatencyMs: number | null;
  lastCheckedAt: string;
  providers?: Record<AiProviderId, AiProviderInfo>;
}

const PROVIDER_STORAGE_KEY = 'cag_gameai_provider';

function getAiApiUrl(routePath: string): string {
  const configuredBase = String(
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  )
    .trim()
    .replace(/\/$/, '');
  return configuredBase ? `${configuredBase}${routePath}` : routePath;
}

async function parseAiResponsePayload(res: Response): Promise<Record<string, any>> {
  const rawText = await res.text().catch(() => '');
  let parsed: Record<string, any> = {};
  if (rawText) {
    try {
      const json = JSON.parse(rawText);
      if (json && typeof json === 'object') {
        parsed = json;
      }
    } catch {}
  }

  if (!res.ok) {
    if (res.status === 405) {
      throw new Error(
        'Cubio.ai could not reach the live server API (HTTP 405). Open Cubio on the live app server or set VITE_API_BASE_URL.'
      );
    }
    const errMsg =
      typeof parsed?.error === 'string' && parsed.error.trim()
        ? parsed.error.trim()
        : `Cubio.ai failed with status ${res.status}.`;
    throw new Error(errMsg);
  }

  return parsed;
}

export function getSavedAiProvider(): AiProviderId {
  try {
    const raw = localStorage.getItem(PROVIDER_STORAGE_KEY);
    if (raw === 'groq' || raw === 'chatgpt' || raw === 'gameai') {
      return raw;
    }
  } catch {}
  return 'gameai';
}

export function saveAiProvider(provider: AiProviderId): void {
  try {
    localStorage.setItem(PROVIDER_STORAGE_KEY, provider);
  } catch {}
}

export function resetAiProvider(): AiProviderId {
  saveAiProvider('gameai');
  return 'gameai';
}

export async function fetchGameAiQuotaStatus(
  probe = false,
  provider: AiProviderId = getSavedAiProvider()
): Promise<GameAiQuotaStatus | null> {
  try {
    const params = new URLSearchParams();
    params.set('provider', provider);
    if (probe) params.set('probe', 'true');
    const res = await fetch(getAiApiUrl(`/api/cubio-ai/quota?${params.toString()}`));
    if (!res.ok) return null;
    return (await res.json()) as GameAiQuotaStatus;
  } catch {
    return null;
  }
}

export interface GameAiGenerateParams {
  prompt: string;
  theme: ThemeType | 'Auto' | 'Custom';
  difficulty: DifficultyType | 'Auto';
  gameMode?: MapGameMode | 'Auto';
  timeLimitSec?: number;
  selectedAddons: PublishedAddon[];
  allowCustomProps?: boolean;
  customTheme?: CustomTheme;
}

export interface GameAiGenerateResult {
  map: GameMap;
  customObjects: CustomAddonElement[];
  customTheme?: CustomTheme;
  customColors: CustomAddonColor[];
}

export async function generateMapWithGameAi(
  params: GameAiGenerateParams
): Promise<GameAiGenerateResult> {
  const {
    prompt,
    theme,
    difficulty,
    gameMode = 'Auto',
    timeLimitSec,
    selectedAddons,
    allowCustomProps = false,
    customTheme,
  } = params;

  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error('Please describe what kind of map you want Cubio.ai to make.');
  }

  // Send only lightweight metadata of selected add-ons to the backend
  const addonPayload = selectedAddons.map((addon) => ({
    id: addon.id,
    title: addon.title,
    elements: (addon.elements || []).map((el) => ({
      id: el.id,
      name: el.name,
      desc: el.desc || '',
      behavior: el.behavior,
      defaultW: el.defaultW || 32,
      defaultH: el.defaultH || 32,
    })),
  }));

  const activeProvider = getSavedAiProvider();

  const res = await fetch(getAiApiUrl('/api/cubio-ai/generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: activeProvider,
      prompt: trimmedPrompt,
      theme,
      difficulty,
      gameMode,
      ...(typeof timeLimitSec === 'number' ? { timeLimitSec } : {}),
      selectedAddons: addonPayload,
      allowCustomProps: Boolean(allowCustomProps),
      ...(customTheme ? { customTheme } : {}),
    }),
  });

  const payload = await parseAiResponsePayload(res);

  type AiCodedObjectEntry = CustomAddonElement & {
    blocks?: PluginWordBlock[];
    code?: string;
    useCustomCode?: boolean;
  };

  const aiCodedObjects: AiCodedObjectEntry[] = Array.isArray(
    payload.generatedCustomObjects
  )
    ? payload.generatedCustomObjects
        .filter(
          (o: any) =>
            o &&
            typeof o.id === 'string' &&
            typeof o.name === 'string' &&
            typeof o.imageDataUrl === 'string'
        )
        .map((o: any) => ({
          id: String(o.id),
          name: String(o.name),
          desc: String(o.desc || ''),
          imageDataUrl: String(o.imageDataUrl),
          behavior: (['solid', 'hazard', 'spring', 'decor', 'coin'].includes(
            o.behavior
          )
            ? o.behavior
            : 'decor') as CustomAddonElement['behavior'],
          defaultW: Number(o.defaultW) || 40,
          defaultH: Number(o.defaultH) || 40,
          ...(Array.isArray(o.blocks) ? { blocks: o.blocks } : {}),
          ...(typeof o.code === 'string' && o.code.trim()
            ? { code: o.code, useCustomCode: Boolean(o.useCustomCode) }
            : {}),
        }))
    : [];

  const aiCodedColors: CustomAddonColor[] = Array.isArray(
    payload.generatedCustomColors
  )
    ? payload.generatedCustomColors
        .filter((c: any) => c && typeof c.name === 'string' && typeof c.hex === 'string')
        .map((c: any) => ({
          id: String(c.id || `col_${Date.now()}`),
          name: String(c.name),
          hex: String(c.hex),
        }))
    : [];

  const generatedCustomTheme: CustomTheme | undefined =
    payload.customTheme && typeof payload.customTheme === 'object' && payload.customTheme.name
      ? (payload.customTheme as CustomTheme)
      : customTheme;

  // Build lookup of custom add-on elements + AI-coded custom objects so imageDataUrl, behavior & code hydrate cleanly
  const customElemLookup = new Map<
    string,
    {
      imageDataUrl: string;
      name: string;
      behavior: LevelElement['behavior'];
      blocks?: PluginWordBlock[];
      code?: string;
      useCustomCode?: boolean;
    }
  >();

  for (const aiObj of aiCodedObjects) {
    const meta = {
      imageDataUrl: aiObj.imageDataUrl,
      name: aiObj.name,
      behavior: aiObj.behavior,
      ...(aiObj.blocks ? { blocks: aiObj.blocks } : {}),
      ...(aiObj.code ? { code: aiObj.code, useCustomCode: aiObj.useCustomCode } : {}),
    };
    customElemLookup.set(aiObj.id, meta);
    customElemLookup.set(aiObj.id.toLowerCase(), meta);
    if (aiObj.name) {
      customElemLookup.set(aiObj.name.trim().toLowerCase(), meta);
    }
  }

  for (const addon of selectedAddons) {
    for (const el of addon.elements || []) {
      const meta = {
        imageDataUrl: el.imageDataUrl,
        name: el.name,
        behavior: el.behavior,
      };
      customElemLookup.set(el.id, meta);
      customElemLookup.set(el.id.toLowerCase(), meta);
      if (el.name) {
        customElemLookup.set(el.name.trim().toLowerCase(), meta);
      }
    }
    // Ensure selected add-ons are installed and enabled locally so the map renders cleanly
    installAddon(addon);
    if (!isAddonEnabled(addon.id)) {
      toggleAddonEnabled(addon.id);
    }
  }

  const rawElements: LevelElement[] = Array.isArray(payload.elements)
    ? payload.elements
    : [];

  const hydratedElements: LevelElement[] = rawElements.map((el) => {
    const customMeta =
      customElemLookup.get(el.type) ||
      customElemLookup.get(String(el.type || '').toLowerCase()) ||
      (el.customName
        ? customElemLookup.get(el.customName.trim().toLowerCase())
        : undefined);
    if (customMeta && customMeta.imageDataUrl) {
      return {
        ...el,
        customImg: customMeta.imageDataUrl,
        customName: customMeta.name,
        behavior: customMeta.behavior,
        ...(customMeta.blocks && customMeta.blocks.length > 0 && !el.pluginBlocks
          ? { pluginBlocks: customMeta.blocks }
          : {}),
        ...(customMeta.code && !el.pluginCode
          ? {
              pluginCode: customMeta.code,
              pluginUseCustomCode: Boolean(customMeta.useCustomCode),
            }
          : {}),
      };
    }
    return el;
  });

  const generatedMap: GameMap = {
    id: generateMapId(),
    title: String(payload.title || 'Cubio.ai Level').slice(0, 60),
    description: String(payload.description || 'Created by Cubio.ai').slice(0, 240),
    authorName: getCurrentUsername(),
    authorId: getMyCreatorId(),
    elements: hydratedElements,
    verified: false,
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    difficulty: (payload.difficulty || 'Normal') as DifficultyType,
    theme: (generatedCustomTheme?.name || payload.theme || 'Grassland') as ThemeType,
    ...(generatedCustomTheme ? { customTheme: generatedCustomTheme } : {}),
    gameMode: (['classic', 'coin_hunt', 'speed_trial', 'hardcore', 'low_gravity'].includes(
      payload.gameMode
    )
      ? payload.gameMode
      : 'classic') as MapGameMode,
    ...(typeof payload.timeLimitSec === 'number' && payload.timeLimitSec > 0
      ? { timeLimitSec: payload.timeLimitSec }
      : {}),
    createdAt: new Date().toISOString(),
    isAiGenerated: true,
    aiPrompt: trimmedPrompt.slice(0, 500),
  };

  // Persist locally and sync to Firebase immediately as an openable project
  saveLocalMap(generatedMap);

  return {
    map: generatedMap,
    customObjects: aiCodedObjects,
    customTheme: generatedCustomTheme,
    customColors: aiCodedColors,
  };
}

export interface GameAiModifyParams {
  map: GameMap;
  prompt: string;
  theme?: ThemeType | 'Auto' | 'Custom';
  difficulty?: DifficultyType | 'Auto';
  gameMode?: MapGameMode | 'Auto';
  selectedAddons?: PublishedAddon[];
  allowCustomProps?: boolean;
}

export async function modifyMapWithGameAi(
  params: GameAiModifyParams
): Promise<GameAiGenerateResult> {
  const {
    map,
    prompt,
    theme = 'Auto',
    difficulty = 'Auto',
    gameMode = 'Auto',
    selectedAddons = [],
    allowCustomProps = false,
  } = params;

  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error('Please describe how you want Cubio.ai to change this level.');
  }

  const addonPayload = selectedAddons.map((addon) => ({
    id: addon.id,
    title: addon.title,
    elements: (addon.elements || []).map((el) => ({
      id: el.id,
      name: el.name,
      desc: el.desc || '',
      behavior: el.behavior,
      defaultW: el.defaultW || 32,
      defaultH: el.defaultH || 32,
    })),
  }));

  // Strip heavy base64 images & script payloads before sending existingMap to AI
  const lightweightElements = (map.elements || []).map((el) => {
    const copy: Record<string, any> = { ...el };
    delete copy.customImg;
    delete copy.pluginBlocks;
    delete copy.pluginCode;
    delete copy.triggerOutputs;
    return copy;
  });

  const existingMapPayload = {
    title: map.title,
    description: map.description,
    theme: map.theme,
    difficulty: map.difficulty,
    gameMode: map.gameMode || 'classic',
    timeLimitSec: map.timeLimitSec,
    ...(map.customTheme ? { customTheme: map.customTheme } : {}),
    elements: lightweightElements,
  };

  const activeProvider = getSavedAiProvider();

  const res = await fetch(getAiApiUrl('/api/cubio-ai/generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: activeProvider,
      prompt: trimmedPrompt,
      theme,
      difficulty,
      gameMode,
      selectedAddons: addonPayload,
      allowCustomProps: Boolean(allowCustomProps),
      existingMap: existingMapPayload,
    }),
  });

  const payload = await parseAiResponsePayload(res);

  type AiCodedObjectEntry = CustomAddonElement & {
    blocks?: PluginWordBlock[];
    code?: string;
    useCustomCode?: boolean;
  };

  const aiCodedObjects: AiCodedObjectEntry[] = Array.isArray(
    payload.generatedCustomObjects
  )
    ? payload.generatedCustomObjects
        .filter(
          (o: any) =>
            o &&
            typeof o.id === 'string' &&
            typeof o.name === 'string' &&
            typeof o.imageDataUrl === 'string'
        )
        .map((o: any) => ({
          id: String(o.id),
          name: String(o.name),
          desc: String(o.desc || ''),
          imageDataUrl: String(o.imageDataUrl),
          behavior: (['solid', 'hazard', 'spring', 'decor', 'coin'].includes(
            o.behavior
          )
            ? o.behavior
            : 'decor') as CustomAddonElement['behavior'],
          defaultW: Number(o.defaultW) || 40,
          defaultH: Number(o.defaultH) || 40,
          ...(Array.isArray(o.blocks) ? { blocks: o.blocks } : {}),
          ...(typeof o.code === 'string' && o.code.trim()
            ? { code: o.code, useCustomCode: Boolean(o.useCustomCode) }
            : {}),
        }))
    : [];

  const aiCodedColors: CustomAddonColor[] = Array.isArray(
    payload.generatedCustomColors
  )
    ? payload.generatedCustomColors
        .filter((c: any) => c && typeof c.name === 'string' && typeof c.hex === 'string')
        .map((c: any) => ({
          id: String(c.id || `col_${Date.now()}`),
          name: String(c.name),
          hex: String(c.hex),
        }))
    : [];

  const customElemLookup = new Map<
    string,
    {
      imageDataUrl: string;
      name: string;
      behavior: LevelElement['behavior'];
      blocks?: PluginWordBlock[];
      code?: string;
      useCustomCode?: boolean;
    }
  >();

  for (const aiObj of aiCodedObjects) {
    const meta = {
      imageDataUrl: aiObj.imageDataUrl,
      name: aiObj.name,
      behavior: aiObj.behavior,
      ...(aiObj.blocks ? { blocks: aiObj.blocks } : {}),
      ...(aiObj.code ? { code: aiObj.code, useCustomCode: aiObj.useCustomCode } : {}),
    };
    customElemLookup.set(aiObj.id, meta);
    customElemLookup.set(aiObj.id.toLowerCase(), meta);
    if (aiObj.name) {
      customElemLookup.set(aiObj.name.trim().toLowerCase(), meta);
    }
  }

  for (const addon of selectedAddons) {
    for (const el of addon.elements || []) {
      const meta = {
        imageDataUrl: el.imageDataUrl,
        name: el.name,
        behavior: el.behavior,
      };
      customElemLookup.set(el.id, meta);
      customElemLookup.set(el.id.toLowerCase(), meta);
      if (el.name) {
        customElemLookup.set(el.name.trim().toLowerCase(), meta);
      }
    }
  }

  // Also index existing elements by ID and type so preserved custom assets re-hydrate cleanly
  const oldById = new Map<string, LevelElement>();
  const oldCustomByType = new Map<string, LevelElement>();
  for (const oldEl of map.elements || []) {
    if (oldEl.id) oldById.set(oldEl.id, oldEl);
    if (oldEl.customImg && oldEl.type && !oldCustomByType.has(oldEl.type)) {
      oldCustomByType.set(oldEl.type, oldEl);
    }
  }

  const rawElements: LevelElement[] = Array.isArray(payload.elements)
    ? payload.elements
    : [];

  const hydratedElements: LevelElement[] = rawElements.map((el) => {
    const prevEl = el.id ? oldById.get(el.id) : undefined;
    const customMeta =
      customElemLookup.get(el.type) ||
      customElemLookup.get(String(el.type || '').toLowerCase()) ||
      (el.customName
        ? customElemLookup.get(el.customName.trim().toLowerCase())
        : undefined);

    const merged: LevelElement = {
      ...(prevEl ? prevEl : {}),
      ...el,
    };

    if (prevEl) {
      if (prevEl.customImg && !merged.customImg) merged.customImg = prevEl.customImg;
      if (prevEl.customName && !merged.customName) merged.customName = prevEl.customName;
      if (prevEl.pluginBlocks && !merged.pluginBlocks) merged.pluginBlocks = prevEl.pluginBlocks;
      if (prevEl.pluginCode && !merged.pluginCode) merged.pluginCode = prevEl.pluginCode;
      if (prevEl.triggerOutputs && !merged.triggerOutputs) merged.triggerOutputs = prevEl.triggerOutputs;
    }

    if (customMeta && customMeta.imageDataUrl) {
      merged.customImg = customMeta.imageDataUrl;
      merged.customName = customMeta.name;
      merged.behavior = customMeta.behavior;
      if (customMeta.blocks && customMeta.blocks.length > 0 && !merged.pluginBlocks) {
        merged.pluginBlocks = customMeta.blocks;
      }
      if (customMeta.code && !merged.pluginCode) {
        merged.pluginCode = customMeta.code;
        merged.pluginUseCustomCode = Boolean(customMeta.useCustomCode);
      }
    } else if (!merged.customImg) {
      const prevTyped = oldCustomByType.get(merged.type);
      if (prevTyped?.customImg) {
        merged.customImg = prevTyped.customImg;
        merged.customName = prevTyped.customName;
        merged.behavior = prevTyped.behavior;
      }
    }

    return merged;
  });

  const resolvedCustomTheme: CustomTheme | undefined =
    payload.customTheme && typeof payload.customTheme === 'object' && payload.customTheme.name
      ? (payload.customTheme as CustomTheme)
      : theme === 'Auto' && (!payload.theme || payload.theme === map.theme)
      ? map.customTheme
      : undefined;

  const nextTheme = (resolvedCustomTheme?.name || payload.theme || map.theme || 'Grassland') as ThemeType;
  const nextGameMode = (
    ['classic', 'coin_hunt', 'speed_trial', 'hardcore', 'low_gravity'].includes(payload.gameMode)
      ? payload.gameMode
      : map.gameMode || 'classic'
  ) as MapGameMode;

  const updatedMap: GameMap = {
    ...map,
    title: String(payload.title || map.title || 'Cubio.ai Level').slice(0, 60),
    description: String(payload.description || map.description || 'Updated by Cubio.ai').slice(0, 240),
    elements: hydratedElements,
    verified: false,
    difficulty: (payload.difficulty || map.difficulty || 'Normal') as DifficultyType,
    theme: nextTheme,
    ...(resolvedCustomTheme ? { customTheme: resolvedCustomTheme } : { customTheme: undefined }),
    gameMode: nextGameMode,
    ...(typeof payload.timeLimitSec === 'number' && payload.timeLimitSec > 0
      ? { timeLimitSec: payload.timeLimitSec }
      : nextGameMode === 'speed_trial'
      ? { timeLimitSec: map.timeLimitSec || 45 }
      : { timeLimitSec: undefined }),
    isAiGenerated: true,
    aiPrompt: trimmedPrompt.slice(0, 500),
  };

  saveLocalMap(updatedMap);

  return {
    map: updatedMap,
    customObjects: aiCodedObjects,
    customTheme: resolvedCustomTheme,
    customColors: aiCodedColors,
  };
}

export function extractPackagableContentFromMap(map: GameMap): {
  elements: CustomAddonElement[];
  themes: CustomTheme[];
  hasContent: boolean;
} {
  const seen = new Map<string, CustomAddonElement>();

  for (const el of map.elements || []) {
    if (!el.customImg) continue;
    const key = `${(el.customName || el.type).trim().toLowerCase()}::${el.behavior || 'decor'}::${el.customImg.slice(0, 96)}`;
    if (!seen.has(key)) {
      seen.set(key, {
        id:
          el.type && !['ground', 'grass', 'ice', 'slime', 'glassblock', 'beatblock', 'water', 'platform', 'movingplatform', 'fallingplatform', 'crumble', 'conveyor', 'cloudpad', 'gravitypipe', 'trapdoor', 'metal', 'brick', 'wood', 'stone', 'girder', 'scaffold', 'pillar', 'particleemitter', 'spike', 'lava', 'sawblade', 'spring', 'bouncewall', 'boostpad', 'dashring', 'laserbeam', 'shieldorb', 'windfan', 'bumperorb', 'switchblock', 'bridgeblock', 'trigger', 'spawner', 'scaleblock', 'invisibilitytoken', 'portal', 'gravityflip', 'key', 'lockeddoor', 'chest', 'coin', 'starcoin', 'checkpoint', 'flag', 'coinvault', 'spawn', 'crate', 'fogzone', 'blackhole', 'text', 'arrow', 'chaser', 'hopper', 'flyer', 'turret', 'boss', 'spikeball', 'dragonegg', 'tree', 'pinetree', 'bush', 'flower', 'rock', 'lantern', 'fence', 'signpost'].includes(el.type)
            ? el.type
            : `prop_${Date.now()}_${seen.size}`,
        name: (el.customName || el.type || `Custom Prop ${seen.size + 1}`).slice(0, 32),
        desc: `${el.behavior || 'decor'} custom object from "${map.title || 'Map'}"`,
        imageDataUrl: el.customImg,
        behavior: (el.behavior || 'decor') as CustomAddonElement['behavior'],
        defaultW: el.width || 40,
        defaultH: el.height || 40,
      });
    }
  }

  const elements = Array.from(seen.values());
  const themes = map.customTheme ? [map.customTheme] : [];

  return {
    elements,
    themes,
    hasContent: elements.length > 0 || themes.length > 0,
  };
}

export async function packageAiPropsIntoAddon(params: {
  title: string;
  description: string;
  customObjects: CustomAddonElement[];
  customTheme?: CustomTheme;
  customColors?: CustomAddonColor[];
  isAiGenerated?: boolean;
}): Promise<PublishedAddon> {
  const themes = params.customTheme ? [params.customTheme] : [];
  const colors = Array.isArray(params.customColors) ? params.customColors : [];
  const objects = Array.isArray(params.customObjects) ? params.customObjects : [];

  const cleanTitle = params.title.trim() || 'Cubio.ai Custom Pack';
  const cleanDesc =
    params.description.trim() ||
    `Custom content coded by Cubio.ai (${objects.length} objects${themes.length > 0 ? `, ${themes[0].name} theme` : ''}).`;

  if (objects.length === 0 && themes.length === 0 && colors.length === 0) {
    throw new Error('No custom props, themes, or colors available to package.');
  }

  const published = await publishCommunityAddon({
    title: cleanTitle.slice(0, 60),
    description: cleanDesc.slice(0, 240),
    authorName: getCurrentUsername() || 'Cubio.ai',
    authorId: getMyCreatorId(),
    elements: objects,
    hats: [],
    colors,
    themes,
    isAiGenerated: params.isAiGenerated ?? true,
  });

  incrementProfileStat('addonsCreated');
  return published;
}

export interface GameAiGeneratedPluginResult {
  pluginTitle: string;
  pluginDescription: string;
  itemName: string;
  itemDescription: string;
  baseBehavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  shapes: PluginCanvasShape[];
  blocks: PluginWordBlock[];
  code?: string;
  useCustomCode?: boolean;
}

export async function generatePluginWithGameAi(
  prompt: string
): Promise<GameAiGeneratedPluginResult> {
  const trimmed = prompt.trim();
  if (!trimmed) {
    throw new Error('Describe what you want Cubio.ai to design and code.');
  }

  const res = await fetch(getAiApiUrl('/api/cubio-ai/plugin'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: getSavedAiProvider(),
      prompt: trimmed,
    }),
  });

  const payload = await parseAiResponsePayload(res);
  return payload as GameAiGeneratedPluginResult;
}

export const generatePluginWithCubioAi = generatePluginWithGameAi;


