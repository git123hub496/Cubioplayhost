import { useEffect, useState } from 'react';

export type PinnedHomeId =
  | 'title'
  | 'workshop'
  | 'explore'
  | 'explore-worlds'
  | 'survive'
  | 'pets'
  | 'chat'
  | 'sound-editor';

const PINNED_HOME_KEY = 'cag_pinned_homescreen_v1';
const PINNED_HOME_EVENT = 'cag_pinned_home_changed';

export interface PinnedHomeOption {
  id: PinnedHomeId;
  label: string;
  description: string;
  path: string;
}

export const PINNED_HOME_OPTIONS: PinnedHomeOption[] = [
  { id: 'title', label: 'Cubio Home', description: 'Main app grid & featured maps', path: '/' },
  { id: 'workshop', label: 'Workshop', description: 'Random 5 maps & My Maps hub', path: '/Workshop' },
  { id: 'explore', label: 'Community Maps', description: 'Browse all published levels', path: '/explore' },
  { id: 'explore-worlds', label: 'Community Worlds', description: 'Browse multi-stage worlds', path: '/explore/worlds' },
  { id: 'survive', label: 'Survive', description: '2D cloud survival adventure', path: '/survive' },
  { id: 'pets', label: 'Pets', description: 'Eggs, shop & pet storage', path: '/pets' },
  { id: 'chat', label: 'Chat', description: 'Direct messages, groups & quick parties', path: '/chat' },
  { id: 'sound-editor', label: 'Sound Editor', description: 'Music tracker & voice recorder', path: '/sound-editor' },
];

const VALID_PIN_IDS = new Set<PinnedHomeId>(PINNED_HOME_OPTIONS.map((o) => o.id));

export function getPinnedHomescreen(): PinnedHomeId {
  try {
    const raw = localStorage.getItem(PINNED_HOME_KEY) as PinnedHomeId | null;
    if (raw && VALID_PIN_IDS.has(raw)) {
      return raw;
    }
  } catch {}
  return 'title';
}

export function setPinnedHomescreen(id: PinnedHomeId): PinnedHomeId {
  const safeId: PinnedHomeId = VALID_PIN_IDS.has(id) ? id : 'title';
  try {
    localStorage.setItem(PINNED_HOME_KEY, safeId);
  } catch {}
  window.dispatchEvent(new CustomEvent(PINNED_HOME_EVENT, { detail: safeId }));
  return safeId;
}

export function togglePinnedHomescreen(id: PinnedHomeId): PinnedHomeId {
  const current = getPinnedHomescreen();
  if (current === id && id !== 'title') {
    return setPinnedHomescreen('title');
  }
  return setPinnedHomescreen(id);
}

export function usePinnedHomescreen(): PinnedHomeId {
  const [pinned, setPinned] = useState<PinnedHomeId>(() => getPinnedHomescreen());

  useEffect(() => {
    const sync = () => setPinned(getPinnedHomescreen());
    window.addEventListener(PINNED_HOME_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PINNED_HOME_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return pinned;
}
