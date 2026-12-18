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
export const MAX_PARENTAL_LOGS = 25;
const MAX_LOGS_JSON_LENGTH = 7600;
const LOG_DEDUP_WINDOW_MS = 12000;

export type ParentalActivityLogType =
  | 'map_play'
  | 'map_clear'
  | 'blocked'
  | 'limit_reached'
  | 'bedtime_locked'
  | 'pin_unlock'
  | 'settings_change'
  | 'parent_update';

export interface ParentalActivityLogEntry {
  id: string;
  type: ParentalActivityLogType;
  summary: string;
  createdAt: string;
}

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
  bedtimeEnabled: boolean;
  bedtimeStart: string; // HH:MM 24h local time
  bedtimeEnd: string; // HH:MM 24h local time
  bedtimeOverrideUntil: string | null; // ISO timestamp when temporary override expires
  logs: ParentalActivityLogEntry[];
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
  isBedtimeActiveNow: boolean;
  isBedtimeLocked: boolean;
  isLocked: boolean;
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

const VALID_LOG_TYPES = new Set<ParentalActivityLogType>([
  'map_play',
  'map_clear',
  'blocked',
  'limit_reached',
  'bedtime_locked',
  'pin_unlock',
  'settings_change',
  'parent_update',
]);

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeTimeHHMM(value: string | undefined | null, fallback = '21:00'): string {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallback;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTimeToMinutes(hhmm: string): number {
  const normalized = normalizeTimeHHMM(hhmm, '00:00');
  const [h, m] = normalized.split(':').map(Number);
  return h * 60 + m;
}

export function formatBedtimeTimeLabel(hhmm: string): string {
  const normalized = normalizeTimeHHMM(hhmm, '21:00');
  const [h, m] = normalized.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Checks if `now` falls within [startHHMM, endHHMM).
 * Supports both overnight schedules (e.g. 21:00 -> 07:00) and same-day quiet windows (e.g. 13:00 -> 15:00).
 */
export function isNowInBedtimeWindow(
  startHHMM: string,
  endHHMM: string,
  now: Date = new Date()
): boolean {
  const startMins = parseTimeToMinutes(startHHMM);
  const endMins = parseTimeToMinutes(endHHMM);
  if (startMins === endMins) return false;
  const nowMins = now.getHours() * 60 + now.getMinutes();
  if (startMins < endMins) {
    return nowMins >= startMins && nowMins < endMins;
  }
  return nowMins >= startMins || nowMins < endMins;
}

export function getTemporaryBedtimeOverrideIso(minutes: number, now: Date = new Date()): string {
  const ms = Math.max(1, Math.floor(minutes)) * 60 * 1000;
  return new Date(now.getTime() + ms).toISOString();
}

export function getEndOfCurrentBedtimeWindowIso(
  startHHMM: string,
  endHHMM: string,
  now: Date = new Date()
): string {
  const endNormalized = normalizeTimeHHMM(endHHMM, '07:00');
  const [endH, endM] = endNormalized.split(':').map(Number);
  const startMins = parseTimeToMinutes(startHHMM);
  const endMins = endH * 60 + endM;
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const target = new Date(now.getTime());
  target.setHours(endH, endM, 0, 0);

  if (startMins > endMins && nowMins >= startMins) {
    // Overnight bedtime started tonight; end time is tomorrow morning
    target.setDate(target.getDate() + 1);
  } else if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.toISOString();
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

function sanitizeLogEntries(rawLogs: unknown): ParentalActivityLogEntry[] {
  let arr: unknown[] = [];
  if (Array.isArray(rawLogs)) {
    arr = rawLogs;
  } else if (typeof rawLogs === 'string' && rawLogs.trim()) {
    try {
      const parsed = JSON.parse(rawLogs);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {}
  }
  const cleaned: ParentalActivityLogEntry[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawType = String(obj.type || 'settings_change') as ParentalActivityLogType;
    const type: ParentalActivityLogType = VALID_LOG_TYPES.has(rawType) ? rawType : 'settings_change';
    const summary = String(obj.summary || '').trim().slice(0, 140);
    if (!summary) continue;
    const createdAt = String(obj.createdAt || new Date().toISOString()).slice(0, 40);
    const id = String(obj.id || `${createdAt}_${cleaned.length}`).slice(0, 48);
    cleaned.push({ id, type, summary, createdAt });
    if (cleaned.length >= MAX_PARENTAL_LOGS) break;
  }
  return cleaned;
}

function serializeLogsBounded(logs: ParentalActivityLogEntry[]): string {
  const capped = logs.slice(0, MAX_PARENTAL_LOGS);
  while (capped.length > 0) {
    const json = JSON.stringify(capped);
    if (json.length <= MAX_LOGS_JSON_LENGTH) return json;
    capped.pop();
  }
  return '[]';
}

export function buildParentalLogEntry(
  type: ParentalActivityLogType,
  summary: string,
  now: Date = new Date()
): ParentalActivityLogEntry {
  return {
    id: `plog_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    summary: summary.trim().slice(0, 140),
    createdAt: now.toISOString(),
  };
}

export function appendLogToList(
  existing: ParentalActivityLogEntry[],
  entry: ParentalActivityLogEntry
): ParentalActivityLogEntry[] {
  if (!entry.summary) return existing.slice(0, MAX_PARENTAL_LOGS);
  const newest = existing[0];
  if (newest && newest.type === entry.type && newest.summary === entry.summary) {
    const prevMs = new Date(newest.createdAt).getTime();
    const curMs = new Date(entry.createdAt).getTime();
    if (Number.isFinite(prevMs) && Number.isFinite(curMs) && curMs - prevMs < LOG_DEDUP_WINDOW_MS) {
      return existing.slice(0, MAX_PARENTAL_LOGS);
    }
  }
  return [entry, ...existing].slice(0, MAX_PARENTAL_LOGS);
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
    bedtimeEnabled: false,
    bedtimeStart: '21:00',
    bedtimeEnd: '07:00',
    bedtimeOverrideUntil: null,
    logs: [],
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

type RawParentalInput = Partial<ParentalControlConfig> & { logsJson?: string };

function sanitizeParentalRecord(
  raw: RawParentalInput | null | undefined,
  fallbackProfileId?: string,
  fallbackUsername?: string
): ParentalControlConfig {
  const base = createDefaultParentalConfig(fallbackProfileId, fallbackUsername);
  const logsSource = raw?.logs !== undefined ? raw.logs : raw?.logsJson;
  const rawOverride = raw?.bedtimeOverrideUntil ? String(raw.bedtimeOverrideUntil).trim() : '';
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
    bedtimeEnabled: Boolean(raw?.bedtimeEnabled),
    bedtimeStart: normalizeTimeHHMM(raw?.bedtimeStart, '21:00'),
    bedtimeEnd: normalizeTimeHHMM(raw?.bedtimeEnd, '07:00'),
    bedtimeOverrideUntil: rawOverride || null,
    logs: sanitizeLogEntries(logsSource),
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
      const parsed = JSON.parse(raw) as RawParentalInput;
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

function buildFirestorePayload(config: ParentalControlConfig): Record<string, unknown> {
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
    bedtimeEnabled: Boolean(config.bedtimeEnabled),
    bedtimeStart: normalizeTimeHHMM(config.bedtimeStart, '21:00'),
    bedtimeEnd: normalizeTimeHHMM(config.bedtimeEnd, '07:00'),
    bedtimeOverrideUntil: config.bedtimeOverrideUntil || '',
    logsJson: serializeLogsBounded(config.logs || []),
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

export function appendParentalLog(
  type: ParentalActivityLogType,
  summary: string,
  options?: { syncCloud?: boolean; force?: boolean }
): ParentalControlConfig {
  const current = getLocalParentalConfig();
  if (!current.enabled && !options?.force && type !== 'settings_change' && type !== 'parent_update') {
    return current;
  }
  const entry = buildParentalLogEntry(type, summary);
  const nextLogs = appendLogToList(current.logs || [], entry);
  if (nextLogs.length === current.logs.length && nextLogs[0]?.id === current.logs[0]?.id) {
    return current;
  }
  const next: ParentalControlConfig = {
    ...current,
    logs: nextLogs,
    updatedAt: new Date().toISOString(),
  };
  saveLocalParentalConfig(next, true);
  if (options?.syncCloud !== false) {
    void syncParentalConfigToCloud(next).catch(() => {});
  }
  return next;
}

export async function clearParentalLogs(): Promise<ParentalControlConfig> {
  return updateCurrentDeviceParentalConfig({ logs: [] });
}

export async function clearRemoteChildParentalLogs(
  childProfileId: string
): Promise<ParentalControlConfig | null> {
  return updateRemoteChildParentalConfig(childProfileId, { logs: [] });
}

export async function fetchParentalConfigFromCloud(
  childProfileId: string
): Promise<ParentalControlConfig | null> {
  if (!childProfileId || childProfileId === 'local_player') return null;
  const path = `parental_controls/${childProfileId}`;
  try {
    const snap = await getDoc(doc(db, 'parental_controls', childProfileId));
    if (!snap.exists()) return null;
    return sanitizeParentalRecord(snap.data() as RawParentalInput, childProfileId);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export function computeParentalLiveStatus(
  config: ParentalControlConfig,
  now: Date = new Date()
): ParentalLiveStatus {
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

  const isBedtimeActiveNow =
    isActive &&
    Boolean(normalized.bedtimeEnabled) &&
    isNowInBedtimeWindow(normalized.bedtimeStart, normalized.bedtimeEnd, now);
  const overrideMs = normalized.bedtimeOverrideUntil
    ? new Date(normalized.bedtimeOverrideUntil).getTime()
    : 0;
  const hasActiveBedtimeOverride = Number.isFinite(overrideMs) && overrideMs > now.getTime();
  const isBedtimeLocked = isBedtimeActiveNow && !hasActiveBedtimeOverride;

  return {
    config: normalized,
    isActive,
    hasPin,
    usedSecondsToday,
    limitSecondsToday,
    remainingSecondsToday,
    isTimeLimitReached,
    isBedtimeActiveNow,
    isBedtimeLocked,
    isLocked: isTimeLimitReached || isBedtimeLocked,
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

  await updateCurrentDeviceParentalConfig((prev) => ({
    ...prev,
    parentProfileId: found.profileId,
    parentUsername: found.username,
    logs: appendLogToList(
      prev.logs || [],
      buildParentalLogEntry('settings_change', `Linked Parent account (${found.username})`)
    ),
  }));

  return { success: true, account: found };
}

export async function unlinkParentAccountOnCurrentDevice(): Promise<void> {
  await updateCurrentDeviceParentalConfig((prev) => ({
    ...prev,
    parentProfileId: null,
    parentUsername: null,
    logs: appendLogToList(
      prev.logs || [],
      buildParentalLogEntry('settings_change', 'Unlinked Parent account')
    ),
  }));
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
        logs: appendLogToList(
          existing.logs || [],
          buildParentalLogEntry('parent_update', `Parent ${parentProfile.name} linked this account`)
        ),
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
      logs: [
        buildParentalLogEntry(
          'parent_update',
          `Parent ${parentProfile.name} enabled CubioParental Service`
        ),
      ],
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
  patch: Partial<ParentalControlConfig>,
  logSummary?: string
): Promise<ParentalControlConfig | null> {
  const existing = await fetchParentalConfigFromCloud(childProfileId);
  if (!existing) return null;
  const nextLogs = logSummary
    ? appendLogToList(existing.logs || [], buildParentalLogEntry('parent_update', logSummary))
    : patch.logs !== undefined
    ? patch.logs
    : existing.logs || [];
  const next = sanitizeParentalRecord(
    {
      ...existing,
      ...patch,
      logs: nextLogs,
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
  const [, setClockTick] = useState<number>(0);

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

  // Re-evaluate bedtime schedule every 15 seconds while active
  useEffect(() => {
    if (!config.enabled || !config.bedtimeEnabled) return;
    const id = window.setInterval(() => {
      setClockTick((t) => (t + 1) % 10000);
    }, 15000);
    return () => window.clearInterval(id);
  }, [config.enabled, config.bedtimeEnabled]);

  useEffect(() => {
    if (!profileId || profileId === 'local_player') return;
    const ref = doc(db, 'parental_controls', profileId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const remote = sanitizeParentalRecord(
          snap.data() as RawParentalInput,
          profileId
        );
        const local = getLocalParentalConfig(profileId);
        const remoteTs = new Date(remote.updatedAt || 0).getTime() || 0;
        const localTs = new Date(local.updatedAt || 0).getTime() || 0;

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
          .map((d) => sanitizeParentalRecord(d.data() as RawParentalInput, d.id))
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
 * and unlocked, logs limit/bedtime lock events once per day/transition, and syncs to Firestore every 15s.
 */
export function useParentalScreenTimeTicker(): void {
  useEffect(() => {
    let unsyncedSeconds = 0;
    let lastBedtimeLoggedMinute = '';

    const flushToCloud = () => {
      const cfg = getLocalParentalConfig();
      if (!cfg.enabled) return;
      unsyncedSeconds = 0;
      void syncParentalConfigToCloud(cfg).catch(() => {});
    };

    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      const current = getLocalParentalConfig();
      if (!current.enabled) return;
      const now = new Date();
      const status = computeParentalLiveStatus(current, now);

      if (status.isBedtimeLocked) {
        const dayHourKey = `${getTodayDateKey(now)}_${current.bedtimeStart}`;
        if (lastBedtimeLoggedMinute !== dayHourKey) {
          lastBedtimeLoggedMinute = dayHourKey;
          const alreadyLoggedToday = (status.config.logs || []).some(
            (l) =>
              l.type === 'bedtime_locked' &&
              l.createdAt.slice(0, 10) === getTodayDateKey(now)
          );
          if (!alreadyLoggedToday) {
            appendParentalLog(
              'bedtime_locked',
              `Bedtime quiet hours active (${formatBedtimeTimeLabel(current.bedtimeStart)} - ${formatBedtimeTimeLabel(current.bedtimeEnd)})`
            );
          }
        }
        return;
      }

      if (status.isTimeLimitReached) {
        return;
      }

      const nextSeconds = status.usedSecondsToday + 1;
      let nextLogs = status.config.logs || [];
      const candidate: ParentalControlConfig = {
        ...status.config,
        screenTimeSeconds: nextSeconds,
        logs: nextLogs,
        updatedAt: now.toISOString(),
      };
      const updatedStatus = computeParentalLiveStatus(candidate, now);
      if (updatedStatus.isTimeLimitReached) {
        nextLogs = appendLogToList(
          nextLogs,
          buildParentalLogEntry(
            'limit_reached',
            `Reached daily screen-time limit (${formatDurationCompact(nextSeconds)})`,
            now
          )
        );
        candidate.logs = nextLogs;
      }

      saveLocalParentalConfig(candidate, true);
      unsyncedSeconds += 1;

      if (unsyncedSeconds >= 15 || updatedStatus.isTimeLimitReached) {
        unsyncedSeconds = 0;
        void syncParentalConfigToCloud(candidate).catch(() => {});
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
