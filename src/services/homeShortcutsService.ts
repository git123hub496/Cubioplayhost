import { useState, useEffect } from 'react';

export const HOME_SHORTCUTS_STORAGE_KEY = 'cag_home_shortcuts_v1';
export const HOME_SHORTCUTS_UPDATED_EVENT = 'cag_home_shortcuts_updated';

export const DEFAULT_PINNED_HOME_APP_IDS: string[] = [
  'play',
  'create',
  'my-maps',
  'explore',
  'cubio-servers',
  'friends',
  'survive',
  'avatar',
  'settings',
];

export interface HomeShortcutsPreferences {
  order: string[];
  hiddenIds: string[];
  pinnedIds?: string[];
}

const DEFAULT_PREFS: HomeShortcutsPreferences = {
  order: [],
  hiddenIds: [],
  pinnedIds: undefined,
};

function dedupeStrings(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    const id = String(val || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function getHomeShortcutsPreferences(): HomeShortcutsPreferences {
  try {
    const raw = localStorage.getItem(HOME_SHORTCUTS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<HomeShortcutsPreferences>;
    return {
      order: dedupeStrings(parsed?.order),
      hiddenIds: dedupeStrings(parsed?.hiddenIds),
      pinnedIds: Array.isArray(parsed?.pinnedIds) ? dedupeStrings(parsed.pinnedIds) : undefined,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveHomeShortcutsPreferences(
  prefs: HomeShortcutsPreferences
): HomeShortcutsPreferences {
  const sanitizedPinned = Array.isArray(prefs.pinnedIds)
    ? dedupeStrings([...prefs.pinnedIds, 'settings'])
    : undefined;
  const sanitized: HomeShortcutsPreferences = {
    order: dedupeStrings(prefs.order),
    hiddenIds: dedupeStrings(prefs.hiddenIds).filter((id) => id !== 'settings'),
    ...(sanitizedPinned !== undefined ? { pinnedIds: sanitizedPinned } : {}),
  };
  try {
    localStorage.setItem(HOME_SHORTCUTS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(HOME_SHORTCUTS_UPDATED_EVENT, { detail: sanitized }));
  }
  return sanitized;
}

export function resetHomeShortcutsPreferences(): HomeShortcutsPreferences {
  return saveHomeShortcutsPreferences(DEFAULT_PREFS);
}

export function applyHomeShortcutPreferences<T extends { id: string }>(
  items: T[],
  prefs: HomeShortcutsPreferences = getHomeShortcutsPreferences()
): {
  orderedItems: T[];
  visibleItems: T[];
  hiddenItems: T[];
  pinnedItems: T[];
  otherItems: T[];
  effectivePinnedIds: string[];
} {
  const byId = new Map<string, T>();
  for (const item of items) {
    byId.set(item.id, item);
  }

  const orderedItems: T[] = [];
  const used = new Set<string>();

  for (const id of prefs.order) {
    const found = byId.get(id);
    if (found && !used.has(id)) {
      used.add(id);
      orderedItems.push(found);
    }
  }
  for (const item of items) {
    if (!used.has(item.id)) {
      used.add(item.id);
      orderedItems.push(item);
    }
  }

  const hiddenSet = new Set(prefs.hiddenIds.filter((id) => id !== 'settings'));
  const effectivePinnedIds = dedupeStrings([
    ...(prefs.pinnedIds !== undefined ? prefs.pinnedIds : DEFAULT_PINNED_HOME_APP_IDS),
    'settings',
  ]);
  const pinnedSet = new Set(effectivePinnedIds);

  const visibleItems: T[] = [];
  const hiddenItems: T[] = [];
  const pinnedItems: T[] = [];
  const otherItems: T[] = [];

  for (const item of orderedItems) {
    if (hiddenSet.has(item.id)) {
      hiddenItems.push(item);
    } else {
      visibleItems.push(item);
      if (pinnedSet.has(item.id)) {
        pinnedItems.push(item);
      } else {
        otherItems.push(item);
      }
    }
  }

  return { orderedItems, visibleItems, hiddenItems, pinnedItems, otherItems, effectivePinnedIds };
}

export function moveHomeShortcutInOrder(
  currentOrderedIds: string[],
  sourceId: string,
  directionOrTargetId: 'prev' | 'next' | 'first' | string
): string[] {
  const list = dedupeStrings(currentOrderedIds);
  const idx = list.indexOf(sourceId);
  if (idx === -1) return list;

  if (directionOrTargetId === 'prev') {
    if (idx <= 0) return list;
    const next = [...list];
    const tmp = next[idx - 1];
    next[idx - 1] = next[idx];
    next[idx] = tmp;
    return next;
  }

  if (directionOrTargetId === 'next') {
    if (idx >= list.length - 1) return list;
    const next = [...list];
    const tmp = next[idx + 1];
    next[idx + 1] = next[idx];
    next[idx] = tmp;
    return next;
  }

  if (directionOrTargetId === 'first') {
    if (idx <= 0) return list;
    const next = list.filter((id) => id !== sourceId);
    next.unshift(sourceId);
    return next;
  }

  const targetIdx = list.indexOf(directionOrTargetId);
  if (targetIdx === -1 || targetIdx === idx) return list;
  const next = list.filter((id) => id !== sourceId);
  next.splice(targetIdx, 0, sourceId);
  return next;
}

export function toggleHomeShortcutVisibility(hiddenIds: string[], id: string): string[] {
  if (!id || id === 'settings') return dedupeStrings(hiddenIds);
  const nextSet = new Set(dedupeStrings(hiddenIds));
  if (nextSet.has(id)) {
    nextSet.delete(id);
  } else {
    nextSet.add(id);
  }
  return Array.from(nextSet);
}

export function toggleHomeShortcutPinned(pinnedIds: string[], id: string): string[] {
  if (!id || id === 'settings') return dedupeStrings([...pinnedIds, 'settings']);
  const nextSet = new Set(dedupeStrings([...pinnedIds, 'settings']));
  if (nextSet.has(id)) {
    nextSet.delete(id);
  } else {
    nextSet.add(id);
  }
  nextSet.add('settings');
  return Array.from(nextSet);
}

export function useHomeShortcutsPreferences(): HomeShortcutsPreferences {
  const [prefs, setPrefs] = useState<HomeShortcutsPreferences>(() => getHomeShortcutsPreferences());

  useEffect(() => {
    const sync = () => setPrefs(getHomeShortcutsPreferences());
    const handleCustom = (ev: Event) => {
      const custom = ev as CustomEvent<HomeShortcutsPreferences>;
      if (custom.detail) setPrefs(custom.detail);
      else sync();
    };
    window.addEventListener(HOME_SHORTCUTS_UPDATED_EVENT, handleCustom);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(HOME_SHORTCUTS_UPDATED_EVENT, handleCustom);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return prefs;
}
