import { useEffect, useState } from 'react';
import { ElementType } from '../types';

export type ScheduledEventId =
  | 'spring'
  | 'fall'
  | 'cubio'
  | 'halloween'
  | 'thanksgiving'
  | 'christmas';

export interface ScheduledEventProp {
  type: ElementType;
  name: string;
  desc: string;
  behavior: 'decor' | 'coin' | 'solid';
  defaultW: number;
  defaultH: number;
}

export interface ScheduledEventDef {
  id: ScheduledEventId;
  name: string;
  themeName: string;
  description: string;
  accentColor: string;
  ruleSummary: string;
  props: ScheduledEventProp[];
}

export interface ScheduledEventStatus extends ScheduledEventDef {
  startDate: Date;
  endDate: Date;
  dateRangeLabel: string;
  isInWindow: boolean;
  isDisabledByUser: boolean;
  isActive: boolean; // in date window AND not disabled in Settings
  daysUntilStart: number;
  daysLeft: number;
}

const DISABLED_EVENTS_STORAGE_KEY = 'cag_disabled_events_v1';
export const EVENT_SCHEDULE_UPDATE_EVENT = 'cag_event_schedule_update';

export const SCHEDULED_EVENT_DEFS: ScheduledEventDef[] = [
  {
    id: 'spring',
    name: 'Spring',
    themeName: 'Spring',
    description: 'Bright blossom skies, painted eggs, garden bunnies, and picnic meadows.',
    accentColor: '#ec4899',
    ruleSummary: 'First day of Spring to first day of Summer',
    props: [
      {
        type: 'cherryblossom',
        name: 'Cherry Blossom',
        desc: 'Flowering pink spring tree with soft petals',
        behavior: 'decor',
        defaultW: 44,
        defaultH: 56,
      },
      {
        type: 'bunny',
        name: 'Garden Bunny',
        desc: 'Friendly hopping spring bunny decoration',
        behavior: 'decor',
        defaultW: 28,
        defaultH: 32,
      },
      {
        type: 'rainbowegg',
        name: 'Painted Egg',
        desc: 'Collectible pastel spring egg (counts as coin)',
        behavior: 'coin',
        defaultW: 24,
        defaultH: 28,
      },
      {
        type: 'picnicbasket',
        name: 'Picnic Basket',
        desc: 'Woven spring basket with checkered cloth',
        behavior: 'decor',
        defaultW: 32,
        defaultH: 26,
      },
    ],
  },
  {
    id: 'fall',
    name: 'Fall',
    themeName: 'Fall',
    description: 'Golden amber skies, crunching leaf piles, maple trees, acorns, and scarecrows.',
    accentColor: '#d97706',
    ruleSummary: 'First day of Fall to last day of Fall',
    props: [
      {
        type: 'mapletree',
        name: 'Maple Tree',
        desc: 'Tall red and orange autumn maple tree',
        behavior: 'decor',
        defaultW: 44,
        defaultH: 56,
      },
      {
        type: 'leafpile',
        name: 'Leaf Pile',
        desc: 'Mound of golden and crimson fallen leaves',
        behavior: 'decor',
        defaultW: 42,
        defaultH: 22,
      },
      {
        type: 'acorn',
        name: 'Golden Acorn',
        desc: 'Collectible shiny autumn acorn (counts as coin)',
        behavior: 'coin',
        defaultW: 24,
        defaultH: 26,
      },
      {
        type: 'scarecrow',
        name: 'Scarecrow',
        desc: 'Friendly straw scarecrow with patched hat',
        behavior: 'decor',
        defaultW: 34,
        defaultH: 50,
      },
    ],
  },
  {
    id: 'cubio',
    name: 'Cubio Event',
    themeName: 'Cubio',
    description: 'Birthday theme with yellow grass, purple sky, balloons, and stars. This is a time when the Devs will add lots of things.',
    accentColor: '#a855f7',
    ruleSummary: 'Oct 13 to Oct 25',
    props: [
      {
        type: 'balloon',
        name: 'Party Balloon',
        desc: 'Floating pink birthday balloon decoration',
        behavior: 'decor',
        defaultW: 28,
        defaultH: 48,
      },
      {
        type: 'bdaycake',
        name: 'Birthday Cake',
        desc: 'Two-tier purple and pink cake with a lit candle',
        behavior: 'decor',
        defaultW: 36,
        defaultH: 40,
      },
      {
        type: 'partystar',
        name: 'Birthday Star',
        desc: 'Collectible glowing golden birthday star (counts as coin)',
        behavior: 'coin',
        defaultW: 26,
        defaultH: 26,
      },
      {
        type: 'giftbanner',
        name: 'Party Banner',
        desc: 'Colorful birthday pennant banner for celebrations',
        behavior: 'decor',
        defaultW: 56,
        defaultH: 26,
      },
    ],
  },
  {
    id: 'halloween',
    name: 'Halloween',
    themeName: 'Halloween',
    description: 'Spooky night skies, pumpkins, jack-o-lanterns, ghost lanterns, and cauldrons.',
    accentColor: '#f97316',
    ruleSummary: '12 days before Oct 31 to 5 days after',
    props: [
      {
        type: 'pumpkin',
        name: 'Pumpkin',
        desc: 'Carved decorative pass-through pumpkin',
        behavior: 'decor',
        defaultW: 24,
        defaultH: 24,
      },
      {
        type: 'jackolantern',
        name: 'Jack-o-lantern',
        desc: 'Glowing candle-lit jack-o-lantern',
        behavior: 'decor',
        defaultW: 26,
        defaultH: 26,
      },
      {
        type: 'ghostlantern',
        name: 'Ghost Lantern',
        desc: 'Floating lantern shaped like a glowing ghost',
        behavior: 'decor',
        defaultW: 26,
        defaultH: 34,
      },
      {
        type: 'cauldron',
        name: 'Spooky Cauldron',
        desc: 'Bubbling green potion cauldron',
        behavior: 'decor',
        defaultW: 34,
        defaultH: 30,
      },
    ],
  },
  {
    id: 'thanksgiving',
    name: 'Thanksgiving',
    themeName: 'Thanksgiving',
    description: 'Warm harvest skies, Tom Turkey, cornucopias, pumpkin pies, and hay bales.',
    accentColor: '#b45309',
    ruleSummary: '7 days before Thanksgiving to 3 days after',
    props: [
      {
        type: 'turkey',
        name: 'Tom Turkey',
        desc: 'Festive puffed turkey with fanned tail feathers',
        behavior: 'decor',
        defaultW: 36,
        defaultH: 38,
      },
      {
        type: 'cornucopia',
        name: 'Cornucopia',
        desc: 'Woven horn of plenty with harvest produce',
        behavior: 'decor',
        defaultW: 40,
        defaultH: 34,
      },
      {
        type: 'pumpkinpie',
        name: 'Pumpkin Pie',
        desc: 'Collectible whipped-cream pie slice (counts as coin)',
        behavior: 'coin',
        defaultW: 26,
        defaultH: 26,
      },
      {
        type: 'haybale',
        name: 'Hay Bale',
        desc: 'Solid walkable golden autumn hay bale',
        behavior: 'solid',
        defaultW: 36,
        defaultH: 36,
      },
    ],
  },
  {
    id: 'christmas',
    name: 'Christmas',
    themeName: 'Christmas',
    description: 'Snowy night skies, snowmen, presents, Christmas trees, and candy canes.',
    accentColor: '#dc2626',
    ruleSummary: 'Dec 1 to Dec 31',
    props: [
      {
        type: 'snowman',
        name: 'Snowman',
        desc: 'Smiling snowman with top hat and scarf',
        behavior: 'decor',
        defaultW: 32,
        defaultH: 48,
      },
      {
        type: 'present',
        name: 'Present',
        desc: 'Collectible wrapped holiday gift (counts as coin)',
        behavior: 'coin',
        defaultW: 26,
        defaultH: 26,
      },
      {
        type: 'christmastree',
        name: 'Christmas Tree',
        desc: 'Decorated pine tree with star and ornaments',
        behavior: 'decor',
        defaultW: 40,
        defaultH: 56,
      },
      {
        type: 'candycane',
        name: 'Candy Cane',
        desc: 'Striped red and white peppermint candy cane',
        behavior: 'decor',
        defaultW: 24,
        defaultH: 36,
      },
    ],
  },
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 0, 0, 0, 0);
  return next;
}

// 4th Thursday of November (US Thanksgiving)
function getThanksgivingDate(year: number): Date {
  const nov1 = new Date(year, 10, 1);
  const dow = nov1.getDay(); // 0=Sun..4=Thu..6=Sat
  const offsetToFirstThu = (4 - dow + 7) % 7;
  const fourthThuDay = 1 + offsetToFirstThu + 21;
  return new Date(year, 10, fourthThuDay, 0, 0, 0, 0);
}

function getEventWindowForYear(id: ScheduledEventId, year: number): { start: Date; end: Date } {
  switch (id) {
    case 'spring':
      // First day of Spring (Mar 20) to first day of Summer (Jun 20)
      return {
        start: startOfLocalDay(new Date(year, 2, 20)),
        end: endOfLocalDay(new Date(year, 5, 20)),
      };
    case 'fall':
      // First day of Fall (Sep 22) to last day of Fall (Dec 20, day before Winter Solstice)
      return {
        start: startOfLocalDay(new Date(year, 8, 22)),
        end: endOfLocalDay(new Date(year, 11, 20)),
      };
    case 'cubio':
      // Oct 13 to Oct 25
      return {
        start: startOfLocalDay(new Date(year, 9, 13)),
        end: endOfLocalDay(new Date(year, 9, 25)),
      };
    case 'halloween': {
      const oct31 = new Date(year, 9, 31);
      return {
        start: startOfLocalDay(addDays(oct31, -12)), // Oct 19
        end: endOfLocalDay(addDays(oct31, 5)), // Nov 5
      };
    }
    case 'thanksgiving': {
      const tg = getThanksgivingDate(year);
      return {
        start: startOfLocalDay(addDays(tg, -7)),
        end: endOfLocalDay(addDays(tg, 3)),
      };
    }
    case 'christmas':
      // Dec 1 to Dec 31
      return {
        start: startOfLocalDay(new Date(year, 11, 1)),
        end: endOfLocalDay(new Date(year, 11, 31)),
      };
  }
}

function resolveRelevantWindow(id: ScheduledEventId, now: Date): { start: Date; end: Date } {
  const year = now.getFullYear();
  const current = getEventWindowForYear(id, year);
  if (now.getTime() <= current.end.getTime()) {
    return current;
  }
  return getEventWindowForYear(id, year + 1);
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getDisabledEventMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(DISABLED_EVENTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function isEventDisabledByUser(id: ScheduledEventId): boolean {
  return Boolean(getDisabledEventMap()[id]);
}

export function setEventDisabledByUser(id: ScheduledEventId, disabled: boolean): void {
  const map = getDisabledEventMap();
  if (disabled) {
    map[id] = true;
  } else {
    delete map[id];
  }
  try {
    localStorage.setItem(DISABLED_EVENTS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(EVENT_SCHEDULE_UPDATE_EVENT));
    window.dispatchEvent(new CustomEvent('cag_addon_update'));
  } catch {}
}

export function getEventScheduleEntries(now: Date = new Date()): ScheduledEventStatus[] {
  const disabledMap = getDisabledEventMap();
  const todayStart = startOfLocalDay(now).getTime();

  return SCHEDULED_EVENT_DEFS.map((def) => {
    const win = resolveRelevantWindow(def.id, now);
    const isInWindow = now.getTime() >= win.start.getTime() && now.getTime() <= win.end.getTime();
    const isDisabledByUser = Boolean(disabledMap[def.id]);
    const isActive = isInWindow && !isDisabledByUser;
    const daysUntilStart = isInWindow
      ? 0
      : Math.max(1, Math.ceil((startOfLocalDay(win.start).getTime() - todayStart) / MS_PER_DAY));
    const daysLeft = isInWindow
      ? Math.max(1, Math.floor((startOfLocalDay(win.end).getTime() - todayStart) / MS_PER_DAY) + 1)
      : 0;

    return {
      ...def,
      startDate: win.start,
      endDate: win.end,
      dateRangeLabel: `${formatShortDate(win.start)} - ${formatShortDate(win.end)}`,
      isInWindow,
      isDisabledByUser,
      isActive,
      daysUntilStart,
      daysLeft,
    };
  });
}

export function getEventStatus(id: ScheduledEventId, now: Date = new Date()): ScheduledEventStatus {
  const entries = getEventScheduleEntries(now);
  return entries.find((e) => e.id === id) || entries[0];
}

export function isEventInWindow(id: ScheduledEventId, now: Date = new Date()): boolean {
  const win = getEventWindowForYear(id, now.getFullYear());
  return now.getTime() >= win.start.getTime() && now.getTime() <= win.end.getTime();
}

export function isEventEnabled(id: ScheduledEventId, now: Date = new Date()): boolean {
  return isEventInWindow(id, now) && !isEventDisabledByUser(id);
}

export function getActiveScheduledEvents(now: Date = new Date()): ScheduledEventStatus[] {
  return getEventScheduleEntries(now).filter((e) => e.isActive);
}

export function getInWindowScheduledEvents(now: Date = new Date()): ScheduledEventStatus[] {
  return getEventScheduleEntries(now).filter((e) => e.isInWindow);
}

const THEME_TO_EVENT_ID: Record<string, ScheduledEventId> = {
  spring: 'spring',
  fall: 'fall',
  cubio: 'cubio',
  halloween: 'halloween',
  thanksgiving: 'thanksgiving',
  christmas: 'christmas',
};

const ELEMENT_TO_EVENT_ID: Record<string, ScheduledEventId> = {};
for (const def of SCHEDULED_EVENT_DEFS) {
  for (const prop of def.props) {
    ELEMENT_TO_EVENT_ID[prop.type] = def.id;
  }
}

export function getEventIdForTheme(themeName: string): ScheduledEventId | null {
  return THEME_TO_EVENT_ID[(themeName || '').trim().toLowerCase()] || null;
}

export function getEventIdForElementType(type: string): ScheduledEventId | null {
  return ELEMENT_TO_EVENT_ID[type] || null;
}

export function isThemeAllowedInEditor(themeName: string, now: Date = new Date()): boolean {
  const evId = getEventIdForTheme(themeName);
  if (!evId) return true;
  return isEventEnabled(evId, now);
}

export function isElementTypeAllowedInEditor(type: string, now: Date = new Date()): boolean {
  const evId = getEventIdForElementType(type);
  if (!evId) return true;
  return isEventEnabled(evId, now);
}

export function isSeasonalCoinElementType(type: string): boolean {
  return (
    type === 'present' ||
    type === 'pumpkinpie' ||
    type === 'rainbowegg' ||
    type === 'acorn' ||
    type === 'partystar'
  );
}

export function useEventSchedule(): ScheduledEventStatus[] {
  const [entries, setEntries] = useState<ScheduledEventStatus[]>(() =>
    getEventScheduleEntries()
  );

  useEffect(() => {
    const sync = () => setEntries(getEventScheduleEntries());
    window.addEventListener(EVENT_SCHEDULE_UPDATE_EVENT, sync);
    window.addEventListener('cag_addon_update', sync);
    window.addEventListener('storage', sync);
    const interval = window.setInterval(sync, 60_000);
    return () => {
      window.removeEventListener(EVENT_SCHEDULE_UPDATE_EVENT, sync);
      window.removeEventListener('cag_addon_update', sync);
      window.removeEventListener('storage', sync);
      window.clearInterval(interval);
    };
  }, []);

  return entries;
}
