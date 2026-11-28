import {
  Firestore,
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  getDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

/**
 * Chat wipes every night at 12:00 AM in this timezone so that every player
 * (whatever their local clock says) sees the same reset moment.
 * Change this one constant to move the reset.
 */
export const CHAT_RESET_TIMEZONE = 'America/Chicago';

function zonedParts(ms: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const out: Record<string, number> = { hour: 0, minute: 0, second: 0 };
  for (const p of fmt.formatToParts(new Date(ms))) {
    if (p.type === 'hour') {
      out.hour = parseInt(p.value, 10) % 24; // some engines print midnight as "24"
    } else if (p.type === 'minute' || p.type === 'second') {
      out[p.type] = parseInt(p.value, 10) || 0;
    }
  }
  return out;
}

/** Epoch ms of the most recent midnight in CHAT_RESET_TIMEZONE. */
export function getChatDayStartMs(now: number = Date.now()): number {
  const p = zonedParts(now, CHAT_RESET_TIMEZONE);
  const sinceMidnight = ((p.hour * 60 + p.minute) * 60 + p.second) * 1000 + (now % 1000);
  let start = now - sinceMidnight;
  // On the two daylight-saving days the day is 23 or 25 hours long; nudge onto true midnight.
  const q = zonedParts(start, CHAT_RESET_TIMEZONE);
  const off = ((q.hour * 60 + q.minute) * 60 + q.second) * 1000;
  if (off !== 0) start -= off > 43_200_000 ? off - 86_400_000 : off;
  return start;
}

export function getChatDayStartIso(now: number = Date.now()): string {
  return new Date(getChatDayStartMs(now)).toISOString();
}

/** True when an ISO timestamp belongs to an earlier day than "today" (and so must be gone). */
export function isChatTimestampExpired(createdAtIso: string, now: number = Date.now()): boolean {
  if (!createdAtIso) return false;
  return createdAtIso < getChatDayStartIso(now);
}

export interface ChatSweepResult {
  roomsChecked: number;
  messagesDeleted: number;
  skipped: boolean;
}

/**
 * Deletes every chat message created before today's midnight, in every room.
 * Safe to call from many clients/servers at once: a `chat_meta/sweep` marker makes the
 * work happen once per day, and deleting an already-deleted doc is harmless.
 */
export async function sweepExpiredChatMessages(
  db: Firestore,
  opts: { force?: boolean } = {}
): Promise<ChatSweepResult> {
  const dayStartIso = getChatDayStartIso();
  const metaRef = doc(db, 'chat_meta', 'sweep');
  const result: ChatSweepResult = { roomsChecked: 0, messagesDeleted: 0, skipped: false };

  try {
    const meta = await getDoc(metaRef);
    const last = meta.exists() ? String(meta.data()?.lastCompletedDayStart || '') : '';
    if (!opts.force && last >= dayStartIso) {
      result.skipped = true;
      return result;
    }
  } catch {
    // If the marker can't be read we still try to clean up.
  }

  const rooms = await getDocs(collection(db, 'chat_rooms'));
  for (const roomDoc of rooms.docs) {
    result.roomsChecked += 1;
    const msgsCol = collection(roomDoc.ref, 'messages');
    // Loop in pages of 400 (Firestore batch limit is 500).
    for (let guard = 0; guard < 200; guard += 1) {
      const stale = await getDocs(
        query(msgsCol, where('createdAt', '<', dayStartIso), limit(400))
      );
      if (stale.empty) break;
      const batch = writeBatch(db);
      stale.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      result.messagesDeleted += stale.size;
      if (stale.size < 400) break;
    }

    const data = roomDoc.data();
    const lastAt = String(data.lastMessageAt || '');
    if (lastAt && lastAt < dayStartIso) {
      try {
        await updateDoc(roomDoc.ref, {
          lastMessageText: 'New day, fresh chat',
          lastMessageAt: dayStartIso,
        });
      } catch {}
    }
  }

  try {
    await setDoc(
      metaRef,
      { lastCompletedDayStart: dayStartIso, completedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch {}

  return result;
}
