import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

export const PAGE_VIEW_TIMEZONE = 'America/Chicago';
export const PAGE_VIEW_RETENTION_DAYS = 365;
const DAY_MS = 86_400_000;

function zonedCalendarAndTimeParts(ms: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const out = { year: 1970, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
  for (const p of fmt.formatToParts(new Date(ms))) {
    if (p.type === 'year') out.year = parseInt(p.value, 10) || 1970;
    else if (p.type === 'month') out.month = parseInt(p.value, 10) || 1;
    else if (p.type === 'day') out.day = parseInt(p.value, 10) || 1;
    else if (p.type === 'hour') out.hour = parseInt(p.value, 10) % 24;
    else if (p.type === 'minute' || p.type === 'second') {
      out[p.type] = parseInt(p.value, 10) || 0;
    }
  }
  return out;
}

/** Calendar day string YYYY-MM-DD in PAGE_VIEW_TIMEZONE. */
export function getPageViewDayKey(ms: number = Date.now()): string {
  const p = zonedCalendarAndTimeParts(ms, PAGE_VIEW_TIMEZONE);
  const y = String(p.year).padStart(4, '0');
  const m = String(p.month).padStart(2, '0');
  const d = String(p.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Epoch ms of midnight in PAGE_VIEW_TIMEZONE for the day containing `ms`. */
export function getPageViewDayStartMs(ms: number = Date.now()): number {
  const p = zonedCalendarAndTimeParts(ms, PAGE_VIEW_TIMEZONE);
  const sinceMidnight = ((p.hour * 60 + p.minute) * 60 + p.second) * 1000 + (ms % 1000);
  let start = ms - sinceMidnight;
  const q = zonedCalendarAndTimeParts(start, PAGE_VIEW_TIMEZONE);
  const off = ((q.hour * 60 + q.minute) * 60 + q.second) * 1000;
  if (off !== 0) start -= off > 43_200_000 ? off - DAY_MS : off;
  return start;
}

/** Earliest kept midnight ms (records strictly older than 365 days are deleted). */
export function getPageViewCutoffDayStartMs(
  now: number = Date.now(),
  retentionDays: number = PAGE_VIEW_RETENTION_DAYS
): number {
  const todayStart = getPageViewDayStartMs(now);
  const approxTarget = todayStart - Math.max(1, retentionDays) * DAY_MS + 4 * 3_600_000;
  return getPageViewDayStartMs(approxTarget);
}

export function getPageViewCutoffDayKey(
  now: number = Date.now(),
  retentionDays: number = PAGE_VIEW_RETENTION_DAYS
): string {
  return getPageViewDayKey(getPageViewCutoffDayStartMs(now, retentionDays));
}

export interface PageViewPurgeResult {
  deletedCount: number;
  cutoffDayKey: string;
  skipped: boolean;
}

/**
 * Deletes every `page_views` document older than 365 days (`dayMs < cutoffDayStartMs`).
 * Guarded by `page_view_meta/sweep` so it runs once per day across all clients & server.
 */
export async function purgeExpiredPageViews(
  fdb: Firestore,
  opts: { force?: boolean } = {}
): Promise<PageViewPurgeResult> {
  const now = Date.now();
  const todayKey = getPageViewDayKey(now);
  const cutoffMs = getPageViewCutoffDayStartMs(now, PAGE_VIEW_RETENTION_DAYS);
  const cutoffDayKey = getPageViewDayKey(cutoffMs);
  const metaRef = doc(fdb, 'page_view_meta', 'sweep');

  if (!opts.force) {
    try {
      const metaSnap = await getDoc(metaRef);
      const lastDay = metaSnap.exists() ? String(metaSnap.data()?.lastCompletedDayKey || '') : '';
      if (lastDay >= todayKey) {
        return { deletedCount: 0, cutoffDayKey, skipped: true };
      }
    } catch {
      // Proceed even if marker read fails
    }
  }

  let deletedCount = 0;
  const colRef = collection(fdb, 'page_views');

  for (let guard = 0; guard < 100; guard += 1) {
    const staleSnap = await getDocs(query(colRef, where('dayMs', '<', cutoffMs), limit(400)));
    if (staleSnap.empty) break;
    const batch = writeBatch(fdb);
    staleSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deletedCount += staleSnap.size;
    if (staleSnap.size < 400) break;
  }

  try {
    await setDoc(
      metaRef,
      {
        lastCompletedDayKey: todayKey,
        lastCutoffDayKey: cutoffDayKey,
        deletedCount,
        completedAt: new Date(now).toISOString(),
      },
      { merge: true }
    );
  } catch {}

  return { deletedCount, cutoffDayKey, skipped: false };
}
