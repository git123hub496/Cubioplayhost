import { GameMap } from '../types';

export interface DailyAiVerificationResult {
  beatable: boolean;
  cubioCount: number;
  generationsRun: number;
  maxGenerations: number;
  winnersCount: number;
  totalWinnersAcrossRun: number;
  bestProgressPct: number;
  fastestClearTicks: number | null;
  fastestClearMs: number | null;
  attempts: number;
  testedAt: string;
  summary: string;
}

export interface DailyMapRecordMeta {
  dayKey: string;
  mapId: string;
  title: string;
  theme: string;
  difficulty: string;
  gameMode: string;
  mechanicId: string;
  mechanicName: string;
  twist: string;
  generatedAt: string;
  source?: string;
  aiVerification?: DailyAiVerificationResult;
}

export interface TodayDailyMapResponse {
  dayKey: string;
  title: string;
  map: GameMap;
  meta: DailyMapRecordMeta;
}

export interface DailyMapHistoryEntry {
  dayKey: string;
  map: GameMap;
  meta: DailyMapRecordMeta;
}

const DAILY_CACHE_KEY = 'cag_daily_map_today_v1';

export function formatDailyOrdinalTitle(dayKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || '').trim());
  if (!match) return 'Daily Level';
  const monthIdx = Math.max(0, Math.min(11, parseInt(match[2], 10) - 1));
  const day = parseInt(match[3], 10) || 1;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mod100 = day % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (day % 10 === 1) suffix = 'st';
    else if (day % 10 === 2) suffix = 'nd';
    else if (day % 10 === 3) suffix = 'rd';
  }
  return `${months[monthIdx]} ${day}${suffix} Level`;
}

export function getClientDailyDateKey(): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts: Record<string, string> = {};
    for (const p of fmt.formatToParts(new Date())) {
      parts[p.type] = p.value;
    }
    if (parts.year && parts.month && parts.day) {
      return `${parts.year}-${parts.month}-${parts.day}`;
    }
  } catch {}
  return new Date().toISOString().slice(0, 10);
}

export function getCachedTodayDailyMap(): TodayDailyMapResponse | null {
  try {
    const raw = localStorage.getItem(DAILY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; data: TodayDailyMapResponse };
    if (!parsed?.data?.dayKey || !parsed?.data?.map) return null;
    const currentDayKey = getClientDailyDateKey();
    if (parsed.data.dayKey !== currentDayKey) return null;
    if (Date.now() - Number(parsed.savedAt || 0) > 10 * 60 * 1000) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function setCachedTodayDailyMap(data: TodayDailyMapResponse) {
  try {
    localStorage.setItem(
      DAILY_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch {}
}

export async function fetchTodayDailyMap(forceRefresh = false): Promise<TodayDailyMapResponse> {
  if (!forceRefresh) {
    const cached = getCachedTodayDailyMap();
    if (cached) return cached;
  }
  const resp = await fetch('/api/daily-map/today', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch daily level (${resp.status})`);
  }
  const data = (await resp.json()) as TodayDailyMapResponse;
  if (data?.dayKey && data?.map) {
    setCachedTodayDailyMap(data);
  }
  return data;
}

export async function fetchDailyMapHistory(maxEntries = 14): Promise<DailyMapHistoryEntry[]> {
  const resp = await fetch(`/api/daily-map/history?limit=${Math.max(1, Math.min(30, maxEntries))}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return [];
  const data = await resp.json();
  return Array.isArray(data?.entries) ? data.entries : [];
}

export async function verifyTodayDailyMapWithAi(): Promise<{
  dayKey: string;
  mapId: string;
  aiVerification: DailyAiVerificationResult;
}> {
  const resp = await fetch('/api/daily-map/verify-today', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`Failed to verify daily level (${resp.status})`);
  }
  const data = (await resp.json()) as {
    dayKey: string;
    mapId: string;
    aiVerification: DailyAiVerificationResult;
  };
  const cached = getCachedTodayDailyMap();
  if (cached && cached.dayKey === data.dayKey) {
    setCachedTodayDailyMap({
      ...cached,
      meta: {
        ...cached.meta,
        aiVerification: data.aiVerification,
      },
    });
  }
  return data;
}
