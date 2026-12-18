import { useState, useEffect } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameMap } from '../types';
import { resolveAccountRecord, isCurrentAccountLocal } from './authService';
import { getMyProfile } from './profileService';
import { checkMapTitleCensor } from './profanityFilter';
import { mapNeedsExtension } from './extensionService';

export const PARENTAL_STORAGE_KEY_PREFIX = 'cag_parental_control_v1_';
export const PARENTAL_UPDATED_EVENT = 'cag_parental_control_updated';

export interface ParentalControlConfig {
  childProfileId: string;
  childUsername: string;
  parentProfileId: string | null;
  parentUsername: string | null;
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  dailyLimitMinutes: number; // 0 = unlimited
  extraMinutesToday: number;
  screenTimeDateKey: string; // YYYY-MM-DD local date
  screenTimeSeconds: number;
  kidSafeMapsOnly: boolean;
  allowParties: boolean;
  allowChat: boolean;
  allowAddonsAndPlugins: boolean;
  updatedAt: string;
}

export interface ParentalLiveStatus {
  config: ParentalControlConfig;
  isActive: boolean;
  hasPin: boolean;
  usedSecondsToday: number;
  limitSecondsToday: number; // 0 = unlimited
  remainingSecondsToday: number; // Infinity when unlimited
  isTimeLimitReached: boolean;
  isPartiesBlocked: boolean;
  isChatBlocked: boolean;
  isAddonsPluginsBlocked: boolean;
  isKidSafeMapsActive: boolean;
}

export interface MapSafetyResult {
  safe: boolean;
  reason?: string;
}

export interface ResolvedCubioAccount {
  profileId: string;
  username: string;
}

const CORE_SAFE_THEMES = new Set([
  'Grassland',
  'Volcano',
  'Cyber',
  'Underground',
  'Cosmic',
  'New World',
  'Paper',
  'Retro',
]);

const ADDON_SEASONAL_THEMES = new Set(['Halloween', 'Christmas', 'Thanksgiving']);

const ADDON_SEASONAL_ELEMENT_TYPES = new Set([
  'pumpkin',
  'jackolantern',
  'snowman',
  'present',
  'christmastree',
  'candycane',
  'turkey',
  'cornucopia',
  'pumpkinpie',
  'haybale',
]);

const EXTENSION_ELEMENT_TYPES = new Set([
  'cubio_npc',
  'npc_car',
  'car_truck',
  'car_sportscar',
  'car_bus',
  'car_train',
  'car_train_track',
  'exp_giant_3x',
  'exp_enemy_morph',
  'exp_magnet',
  'exp_slowmo',
  'exp_phase',
  'exp_rainbow_bounce',
  'exp_surprise_box',
  'exp_turbo_ice',
  'exp_zero_g_zone',
]);

const UNSAFE_KID_KEYWORDS = [
  'gore',
  'blood',
  'bloody',
  'murder',
  'kill',
  'killer',
  'killing',
  'suicide',
  'selfharm',
  'drugs',
  'weed',
  'cocaine',
  'heroin',
  'meth',
  'alcohol',
  'vodka',
  'beer',
  'drunk',
  'gun',
  'guns',
  'shoot',
  'shooting',
  'knife',
  'stab',
  'torture',
  'horror',
  'nightmare',
  'demon',
  'satan',
  'devil',
  'hell',
  'damn',
  'crap',
  'creepypasta',
  'scary',
  'haunted',
  'dead',
  'corpse',
  'strip',
  'explicit',
  '18+',
  'nsfw',
];

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDurationCompact(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatMinutesLabel(minutes: number): string {
  if (!minutes || minutes <= 0) return 'No limit';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function isValidParentalPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

function generateSalt(): string {
  try {
    const bytes = new Uint8Array(8);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}

function fallbackShaLikeHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  );
}

export async function hashParentalPin(pin: string, existingSalt?: string): Promise<{
  pinHash: string;
  pinSalt: string;
}> {
  const cleanPin = pin.trim();
  if (!isValidParentalPinFormat(cleanPin)) {
    throw new Error('Parent PIN must be exactly 4 digits.');
  }
  const pinSalt = existingSalt || generateSalt();
  const payload = `cubio_parental_pin_v1:${pinSalt}:${cleanPin}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      const pinHash = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return { pinHash, pinSalt };
    }
  } catch {}
  return {
    pinHash: fallbackShaLikeHex(payload),
    pinSalt,
  };
}

export async function verifyParentalPin(
  pin: string,
  config: Pick<ParentalControlConfig, 'pinHash' | 'pinSalt'>
): Promise<boolean> {
  if (!config.pinHash || !config.pinSalt) return false;
  if (!isValidParentalPinFormat(pin)) return false;
  const { pinHash } = await hashParentalPin(pin, config.pinSalt);
  return pinHash === config.pinHash;
}

export function createDefaultParentalConfig(
  childProfileId?: string,
  childUsername?: string
): ParentalControlConfig {
  const profile = getMyProfile();
  return {
    childProfileId: childProfileId || profile.id || 'local_player',
    childUsername: childUsername || profile.name || 'Player',
    parentProfileId: null,
    parentUsername: null,
    enabled: false,
    pinHash: '',
    pinSalt: '',
    dailyLimitMinutes: 0,
    extraMinutesToday: 0,
    screenTimeDateKey: getTodayDateKey(),
    screenTimeSeconds: 0,
    kidSafeMapsOnly: true,
    allowParties: false,
    allowChat: false,
    allowAddonsAndPlugins: false,
    updatedAt: new Date(0).toISOString(),
  };
}

function getStorageKey(profileId: string): string {
  return `${PARENTAL_STORAGE_KEY_PREFIX}${profileId || 'default'}`;
}

export function normalizeParentalForToday(config: ParentalControlConfig): ParentalControlConfig {
  const todayKey = getTodayDateKey();
  if (config.screenTimeDateKey === todayKey) {
    return config;
  }
  return {
    ...config,
    screenTimeDateKey: todayKey,
    screenTimeSeconds: 0,
    extraMinutesToday: 0,
  };
}

function sanitizeParentalRecord(
  raw: Partial<ParentalControlConfig> | null | undefined,
  fallbackProfileId?: string,
  fallbackUsername?: string
): ParentalControlConfig {
  const base = createDefaultParentalConfig(fallbackProfileId, fallbackUsername);
  const merged: ParentalControlConfig = {
    ...base,
    ...(raw && typeof raw === 'object' ? raw : {}),
    childProfileId: String(raw?.childProfileId || base.childProfileId),
    childUsername: String(raw?.childUsername || base.childUsername),
    parentProfileId: raw?.parentProfileId ? String(raw.parentProfileId) : null,
    parentUsername: raw?.parentUsername ? String(raw.parentUsername) : null,
    enabled: Boolean(raw?.enabled),
    pinHash: String(raw?.pinHash || ''),
    pinSalt: String(raw?.pinSalt || ''),
    dailyLimitMinutes: Math.max(0, Math.min(1440, Math.floor(Number(raw?.dailyLimitMinutes || 0)))),
    extraMinutesToday: Math.max(0, Math.min(720, Math.floor(Number(raw?.extraMinutesToday || 0)))),
    screenTimeDateKey: String(raw?.screenTimeDateKey || base.screenTimeDateKey),
    screenTimeSeconds: Math.max(0, Math.floor(Number(raw?.screenTimeSeconds || 0))),
    kidSafeMapsOnly: raw?.kidSafeMapsOnly !== undefined ? Boolean(raw.kidSafeMapsOnly) : true,
    allowParties: raw?.allowParties !== undefined ? Boolean(raw.allowParties) : false,
    allowChat: raw?.allowChat !== undefined ? Boolean(raw.allowChat) : false,
    allowAddonsAndPlugins:
      raw?.allowAddonsAndPlugins !== undefined ? Boolean(raw.allowAddonsAndPlugins) : false,
    updatedAt: String(raw?.updatedAt || base.updatedAt),
  };
  return normalizeParentalForToday(merged);
}

export function getLocalParentalConfig(profileId?: string): ParentalControlConfig {
  const profile = getMyProfile();
  const targetId = profileId || profile.id || 'local_player';
  try {
    const raw = localStorage.getItem(getStorageKey(targetId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ParentalControlConfig>;
      return sanitizeParentalRecord(parsed, targetId, profile.name);
    }
  } catch {}
  return createDefaultParentalConfig(targetId, profile.name);
}

export function saveLocalParentalConfig(
  config: ParentalControlConfig,
  emitEvent = true
): ParentalControlConfig {
  const normalized = sanitizeParentalRecord(config, config.childProfileId, config.childUsername);
  try {
    localStorage.setItem(getStorageKey(normalized.childProfileId), JSON.stringify(normalized));
  } catch {}
  if (emitEvent && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PARENTAL_UPDATED_EVENT, { detail: normalized }));
  }
  return normalized;
}

function buildFirestorePayload(config: ParentalControlConfig): Record<string, any> {
  return {
    childProfileId: config.childProfileId,
    childUsername: config.childUsername,
    parentProfileId: config.parentProfileId || '',
    parentUsername: config.parentUsername || '',
    enabled: Boolean(config.enabled),
    pinHash: config.pinHash || '',
    pinSalt: config.pinSalt || '',
    dailyLimitMinutes: Math.max(0, Math.floor(config.dailyLimitMinutes || 0)),
    extraMinutesToday: Math.max(0, Math.floor(config.extraMinutesToday || 0)),
    screenTimeDateKey: config.screenTimeDateKey || getTodayDateKey(),
    screenTimeSeconds: Math.max(0, Math.floor(config.screenTimeSeconds || 0)),
    kidSafeMapsOnly: Boolean(config.kidSafeMapsOnly),
    allowParties: Boolean(config.allowParties),
    allowChat: Boolean(config.allowChat),
    allowAddonsAndPlugins: Boolean(config.allowAddonsAndPlugins),
    updatedAt: config.updatedAt || new Date().toISOString(),
  };
}

export async function syncParentalConfigToCloud(config: ParentalControlConfig): Promise<void> {
  if (!config.childProfileId || config.childProfileId === 'local_player') return;
  const path = `parental_controls/${config.childProfileId}`;
  try {
    await setDoc(doc(db, 'parental_controls', config.childProfileId), buildFirestorePayload(config), {
      merge: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCurrentDeviceParentalConfig(
  updater:
    | Partial<ParentalControlConfig>
    | ((prev: ParentalControlConfig) => ParentalControlConfig),
  options?: { syncCloud?: boolean }
): Promise<ParentalControlConfig> {
  const current = getLocalParentalConfig();
  const nextRaw =
    typeof updater === 'function'
      ? updater(current)
      : {
          ...current,
          ...updater,
        };
  const next: ParentalControlConfig = sanitizeParentalRecord(
    {
      ...nextRaw,
      childProfileId: nextRaw.childProfileId || current.childProfileId,
      childUsername: nextRaw.childUsername || getMyProfile().name || current.childUsername,
      updatedAt: new Date().toISOString(),
    },
    current.childProfileId,
    current.childUsername
  );
  saveLocalParentalConfig(next, true);
  if (options?.syncCloud !== false) {
    await syncParentalConfigToCloud(next);
  }
  return next;
}

export async function fetchParentalConfigFromCloud(
  childProfileId: string
): Promise<ParentalControlConfig | null> {
  if (!childProfileId || childProfileId === 'local_player') return null;
  const path = `parental_controls/${childProfileId}`;
  try {
    const snap = await getDoc(doc(db, 'parental_controls', childProfileId));
    if (!snap.exists()) return null;
    return sanitizeParentalRecord(snap.data() as Partial<ParentalControlConfig>, childProfileId);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export function computeParentalLiveStatus(config: ParentalControlConfig): ParentalLiveStatus {
  const normalized = normalizeParentalForToday(config);
  const isActive = Boolean(normalized.enabled);
  const hasPin = Boolean(normalized.pinHash && normalized.pinSalt);
  const usedSecondsToday = Math.max(0, Math.floor(normalized.screenTimeSeconds || 0));
  const totalAllowedMinutes =
    normalized.dailyLimitMinutes > 0
      ? Math.max(1, normalized.dailyLimitMinutes + Math.max(0, normalized.extraMinutesToday || 0))
      : 0;
  const limitSecondsToday = totalAllowedMinutes * 60;
  const remainingSecondsToday =
    limitSecondsToday > 0 ? Math.max(0, limitSecondsToday - usedSecondsToday) : Number.POSITIVE_INFINITY;
  const isTimeLimitReached =
    isActive && limitSecondsToday > 0 && remainingSecondsToday <= 0;

  return {
    config: normalized,
    isActive,
    hasPin,
    usedSecondsToday,
    limitSecondsToday,
    remainingSecondsToday,
    isTimeLimitReached,
    isPartiesBlocked: isActive && !normalized.allowParties,
    isChatBlocked: isActive && !normalized.allowChat,
    isAddonsPluginsBlocked:
      isActive && (normalized.kidSafeMapsOnly || !normalized.allowAddonsAndPlugins),
    isKidSafeMapsActive: isActive && normalized.kidSafeMapsOnly,
  };
}

function containsUnsafeKidText(text: string | undefined | null): boolean {
  if (!text || !text.trim()) return false;
  if (!checkMapTitleCensor(text).allowed) return true;
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim()
    .split(/\s+/);
  for (const w of words) {
    if (UNSAFE_KID_KEYWORDS.includes(w)) return true;
  }
  return false;
}

/**
 * Checks whether a GameMap is safe for kids and contains NO add-ons, NO plugins, and NO extensions.
 */
export function isMapKidSafe(map: GameMap | null | undefined): MapSafetyResult {
  if (!map) return { safe: false, reason: 'Map data is unavailable.' };

  if (map.requiredExtensionIds && map.requiredExtensionIds.length > 0) {
    return { safe: false, reason: 'Uses official extensions.' };
  }
  if (mapNeedsExtension(map)) {
    return { safe: false, reason: 'Uses official extension blocks or NPCs.' };
  }
  if (map.customTheme) {
    return { safe: false, reason: 'Uses a custom add-on theme.' };
  }
  if (ADDON_SEASONAL_THEMES.has(map.theme) || (map.theme && !CORE_SAFE_THEMES.has(map.theme))) {
    return { safe: false, reason: `Uses an add-on or custom theme (${map.theme}).` };
  }
  if (
    Array.isArray(map.themeZones) &&
    map.themeZones.some(
      (z) =>
        Boolean(z.customTheme) ||
        ADDON_SEASONAL_THEMES.has(z.theme) ||
        !CORE_SAFE_THEMES.has(z.theme)
    )
  ) {
    return { safe: false, reason: 'Uses a custom or add-on theme zone.' };
  }

  const elements = Array.isArray(map.elements) ? map.elements : [];
  for (const el of elements) {
    const t = String(el.type || '');
    if (
      t.startsWith('plugin_') ||
      Boolean(el.pluginId) ||
      Boolean(el.pluginItemId) ||
      Boolean(el.pluginCode) ||
      Boolean(el.pluginUseCustomCode) ||
      (Array.isArray(el.pluginBlocks) && el.pluginBlocks.length > 0)
    ) {
      return { safe: false, reason: 'Contains custom plugin blocks or scripts.' };
    }
    if (
      t.startsWith('addon_') ||
      Boolean(el.customImg) ||
      ADDON_SEASONAL_ELEMENT_TYPES.has(t) ||
      EXTENSION_ELEMENT_TYPES.has(t)
    ) {
      return { safe: false, reason: 'Contains add-on or extension blocks.' };
    }
    if ((t === 'text' || t === 'signpost') && containsUnsafeKidText(el.text)) {
      return { safe: false, reason: 'Contains text flagged by Kid-Safe filter.' };
    }
  }

  if (
    containsUnsafeKidText(map.title) ||
    containsUnsafeKidText(map.description) ||
    containsUnsafeKidText(map.aiPrompt)
  ) {
    return { safe: false, reason: 'Flagged by Kid-Safe content filter.' };
  }

  return { safe: true };
}

export async function lookupCubioAccountByUsername(
  usernameInput: string
): Promise<ResolvedCubioAccount | null> {
  const trimmed = usernameInput.trim();
  if (!trimmed) return null;

  try {
    const acc = await resolveAccountRecord(trimmed);
    if (acc && acc.data?.profileId) {
      return {
        profileId: acc.data.profileId,
        username: acc.data.username || trimmed,
      };
    }
  } catch {}

  try {
    const lower = trimmed.toLowerCase();
    const snap = await getDocs(
      query(collection(db, 'profiles'), where('nameLower', '==', lower), limit(5))
    );
    if (!snap.empty) {
      const docData = snap.docs[0].data();
      const pid = String(docData?.id || snap.docs[0].id);
      if (pid) {
        return {
          profileId: pid,
          username: String(docData?.name || trimmed),
        };
      }
    }
  } catch {}

  return null;
}

export async function linkParentAccountByUsername(parentUsername: string): Promise<{
  success: boolean;
  error?: string;
  account?: ResolvedCubioAccount;
}> {
  if (isCurrentAccountLocal()) {
    return {
      success: false,
      error: 'Please make your Cubio account public or sign into a public Cubio account before linking a Parent account.',
    };
  }
  const found = await lookupCubioAccountByUsername(parentUsername);
  if (!found) {
    return { success: false, error: 'Could not find a public Cubio account with that username.' };
  }
  const myProfile = getMyProfile();
  if (found.profileId === myProfile.id) {
    return {
      success: false,
      error: 'Cannot link this same account as its own parent. Manage controls directly on this device instead.',
    };
  }

  await updateCurrentDeviceParentalConfig({
    parentProfileId: found.profileId,
    parentUsername: found.username,
  });

  return { success: true, account: found };
}

export async function unlinkParentAccountOnCurrentDevice(): Promise<void> {
  await updateCurrentDeviceParentalConfig({
    parentProfileId: null,
    parentUsername: null,
  });
}

/**
 * Link a kid's Cubio account directly from a Parent's device using the child's username
 * and the 4-digit PIN set on the child's account (or creating a new PIN if none exists yet).
 */
export async function linkChildFromParentDevice(
  childUsername: string,
  pinFourDigits: string
): Promise<{ success: boolean; error?: string; childConfig?: ParentalControlConfig }> {
  if (isCurrentAccountLocal()) {
    return {
      success: false,
      error: 'Sign into your public Parent Cubio account first to manage a child remotely.',
    };
  }
  if (!isValidParentalPinFormat(pinFourDigits)) {
    return { success: false, error: 'Enter a valid 4-digit PIN.' };
  }

  const child = await lookupCubioAccountByUsername(childUsername);
  if (!child) {
    return { success: false, error: 'Could not find a public Cubio account with that username.' };
  }

  const parentProfile = getMyProfile();
  if (child.profileId === parentProfile.id) {
    return { success: false, error: 'Cannot link your own account as a child.' };
  }

  const existing = await fetchParentalConfigFromCloud(child.profileId);
  const nowIso = new Date().toISOString();

  if (existing && existing.pinHash && existing.pinSalt) {
    const ok = await verifyParentalPin(pinFourDigits, existing);
    if (!ok) {
      return {
        success: false,
        error: 'Incorrect 4-digit PIN for that child account. Ask or enter the PIN set on the child device.',
      };
    }
    const updated: ParentalControlConfig = sanitizeParentalRecord(
      {
        ...existing,
        childUsername: child.username,
        parentProfileId: parentProfile.id,
        parentUsername: parentProfile.name,
        updatedAt: nowIso,
      },
      child.profileId,
      child.username
    );
    await syncParentalConfigToCloud(updated);
    return { success: true, childConfig: updated };
  }

  const { pinHash, pinSalt } = await hashParentalPin(pinFourDigits);
  const created: ParentalControlConfig = sanitizeParentalRecord(
    {
      ...createDefaultParentalConfig(child.profileId, child.username),
      parentProfileId: parentProfile.id,
      parentUsername: parentProfile.name,
      enabled: true,
      pinHash,
      pinSalt,
      dailyLimitMinutes: 60,
      kidSafeMapsOnly: true,
      allowParties: false,
      allowChat: false,
      allowAddonsAndPlugins: false,
      updatedAt: nowIso,
    },
    child.profileId,
    child.username
  );
  await syncParentalConfigToCloud(created);
  return { success: true, childConfig: created };
}

export async function updateRemoteChildParentalConfig(
  childProfileId: string,
  patch: Partial<ParentalControlConfig>
): Promise<ParentalControlConfig | null> {
  const existing = await fetchParentalConfigFromCloud(childProfileId);
  if (!existing) return null;
  const next = sanitizeParentalRecord(
    {
      ...existing,
      ...patch,
      childProfileId,
      updatedAt: new Date().toISOString(),
    },
    childProfileId,
    existing.childUsername
  );
  await syncParentalConfigToCloud(next);
  return next;
}

/**
 * React hook subscribing to the active signed-in player's CubioParental Service state
 * both locally and live via Firestore onSnapshot (so parent remote updates apply instantaneously).
 */
export function useParentalControl(): ParentalLiveStatus {
  const [profileId, setProfileId] = useState<string>(() => getMyProfile().id || 'local_player');
  const [config, setConfig] = useState<ParentalControlConfig>(() =>
    getLocalParentalConfig(getMyProfile().id || 'local_player')
  );

  useEffect(() => {
    const refreshIdentity = () => {
      const nextId = getMyProfile().id || 'local_player';
      setProfileId(nextId);
      setConfig(getLocalParentalConfig(nextId));
    };
    const handleLocalUpdate = (ev: Event) => {
      const custom = ev as CustomEvent<ParentalControlConfig>;
      const currentId = getMyProfile().id || 'local_player';
      if (custom.detail && custom.detail.childProfileId === currentId) {
        setConfig(normalizeParentalForToday(custom.detail));
      } else {
        setConfig(getLocalParentalConfig(currentId));
      }
    };
    window.addEventListener('cag_auth_changed', refreshIdentity);
    window.addEventListener('cag_profile_update', refreshIdentity);
    window.addEventListener(PARENTAL_UPDATED_EVENT, handleLocalUpdate);
    window.addEventListener('storage', refreshIdentity);
    return () => {
      window.removeEventListener('cag_auth_changed', refreshIdentity);
      window.removeEventListener('cag_profile_update', refreshIdentity);
      window.removeEventListener(PARENTAL_UPDATED_EVENT, handleLocalUpdate);
      window.removeEventListener('storage', refreshIdentity);
    };
  }, []);

  useEffect(() => {
    if (!profileId || profileId === 'local_player') return;
    const ref = doc(db, 'parental_controls', profileId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const remote = sanitizeParentalRecord(
          snap.data() as Partial<ParentalControlConfig>,
          profileId
        );
        const local = getLocalParentalConfig(profileId);
        const remoteTs = new Date(remote.updatedAt || 0).getTime() || 0;
        const localTs = new Date(local.updatedAt || 0).getTime() || 0;

        // If remote was updated more recently (e.g. by Parent device) or remote holds an initial config,
        // apply remote controls while preserving higher local screen-time if on the same day.
        if (remoteTs >= localTs || (!local.enabled && remote.enabled)) {
          const sameDay = remote.screenTimeDateKey === local.screenTimeDateKey;
          const mergedSeconds =
            sameDay && remoteTs === localTs
              ? Math.max(remote.screenTimeSeconds, local.screenTimeSeconds)
              : remote.screenTimeSeconds === 0 && sameDay && local.screenTimeSeconds > 0 && remoteTs - localTs < 25000
              ? local.screenTimeSeconds
              : remote.screenTimeSeconds;
          const merged: ParentalControlConfig = {
            ...remote,
            screenTimeSeconds: mergedSeconds,
          };
          saveLocalParentalConfig(merged, false);
          setConfig(merged);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `parental_controls/${profileId}`);
      }
    );
    return () => unsub();
  }, [profileId]);

  return computeParentalLiveStatus(config);
}

/**
 * React hook for a Parent's Cubio account to see all linked child accounts and live screen time.
 */
export function useLinkedChildrenParental(): {
  children: ParentalControlConfig[];
  loading: boolean;
} {
  const [parentProfileId, setParentProfileId] = useState<string>(() => getMyProfile().id || '');
  const [children, setChildren] = useState<ParentalControlConfig[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const syncId = () => setParentProfileId(getMyProfile().id || '');
    window.addEventListener('cag_auth_changed', syncId);
    window.addEventListener('cag_profile_update', syncId);
    return () => {
      window.removeEventListener('cag_auth_changed', syncId);
      window.removeEventListener('cag_profile_update', syncId);
    };
  }, []);

  useEffect(() => {
    if (!parentProfileId || isCurrentAccountLocal()) {
      setChildren([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'parental_controls'),
      where('parentProfileId', '==', parentProfileId),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => sanitizeParentalRecord(d.data() as Partial<ParentalControlConfig>, d.id))
          .sort((a, b) => a.childUsername.localeCompare(b.childUsername));
        setChildren(list);
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'parental_controls');
        setLoading(false);
      }
    );
    return () => unsub();
  }, [parentProfileId]);

  return { children, loading };
}

/**
 * Foreground active screen-time ticker. Increments used screenTimeSeconds every 1s while visible
 * and syncs to Firestore periodically (every 15s) or on page hide so linked Parent accounts see live usage.
 */
export function useParentalScreenTimeTicker(): void {
  useEffect(() => {
    let unsyncedSeconds = 0;

    const flushToCloud = () => {
      const cfg = getLocalParentalConfig();
      if (!cfg.enabled) return;
      unsyncedSeconds = 0;
      void syncParentalConfigToCloud(cfg);
    };

    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      const current = getLocalParentalConfig();
      if (!current.enabled) return;
      const status = computeParentalLiveStatus(current);
      if (status.isTimeLimitReached) {
        return;
      }

      const next: ParentalControlConfig = {
        ...status.config,
        screenTimeSeconds: status.usedSecondsToday + 1,
        updatedAt: new Date().toISOString(),
      };
      saveLocalParentalConfig(next, true);
      unsyncedSeconds += 1;

      const updatedStatus = computeParentalLiveStatus(next);
      if (unsyncedSeconds >= 15 || updatedStatus.isTimeLimitReached) {
        unsyncedSeconds = 0;
        void syncParentalConfigToCloud(next);
      }
    }, 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && unsyncedSeconds > 0) {
        flushToCloud();
      }
    };
    const handlePageHide = () => {
      if (unsyncedSeconds > 0) {
        flushToCloud();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);
}
