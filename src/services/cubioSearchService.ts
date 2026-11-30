import { ChatMessage, ChatRoom, GameMap, GameWorld, PublishedAddon, PublishedPlugin } from '../types';
import { fetchAllExploreMaps, fetchUserMaps, getCurrentUsername, getMyCreatorId } from './mapStorage';
import { fetchAllExploreWorlds } from './worldStorage';
import { fetchCommunityAddons } from './addonService';
import { fetchCommunityPlugins } from './pluginService';
import { fetchDiscoverablePlayers, fetchMyChatsForSearch } from './chatService';

/**
 * Cubio Bar search. One flat list of everything searchable, filtered on the device.
 * The index is cached for a minute so opening the bar again feels instant.
 */

export type SearchKind = 'map' | 'world' | 'addon' | 'plugin' | 'person' | 'chat' | 'message' | 'page';

export const KIND_LABELS: Record<SearchKind, string> = {
  map: 'Maps',
  world: 'Worlds',
  addon: 'Add-ons',
  plugin: 'Plugins',
  person: 'People',
  chat: 'Chats',
  message: 'Messages',
  page: 'Pages',
};

export interface SearchItem {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle?: string;
  /** lower-cased text that the query is matched against */
  haystack: string;
  /** extra ranking boost, e.g. my own maps */
  boost?: number;
  map?: GameMap;
  world?: GameWorld;
  addon?: PublishedAddon;
  plugin?: PublishedPlugin;
  person?: { id: string; name: string };
  room?: ChatRoom;
  message?: ChatMessage;
  path?: string;
}

const PAGES: Array<{ id: string; title: string; path: string; words: string }> = [
  { id: 'explore', title: 'Explore', path: '/explore', words: 'explore browse discover maps worlds community' },
  { id: 'mashups', title: 'Cubio Mini Mashups', path: '/mashups', words: 'mashups mashup race random player versus 1v1 match' },
  { id: 'chat', title: 'Chat', path: '/chat', words: 'chat messages friends dm group' },
  { id: 'workshop', title: 'Workshop', path: '/workshop', words: 'workshop editor create build maps level editor' },
  { id: 'addons', title: 'Add-ons', path: '/addon', words: 'addons add-ons hats colors elements themes' },
  { id: 'plugins', title: 'Plugins', path: '/plugins', words: 'plugins items' },
  { id: 'pets', title: 'Pets', path: '/pets', words: 'pets companions' },
  { id: 'market', title: 'Pet Market', path: '/market', words: 'market shop trade pets coins' },
  { id: 'leaderboards', title: 'Leaderboards', path: '/leaderboards', words: 'leaderboards records ranks scores' },
  { id: 'survive', title: 'Survive', path: '/survive', words: 'survive survival' },
  { id: 'sound', title: 'Sound Editor', path: '/sound-editor', words: 'sound music editor audio' },
  { id: 'embed', title: 'Embed a map', path: '/embed', words: 'embed iframe website share map' },
  { id: 'terms', title: 'Terms of Service', path: '/terms', words: 'terms tos rules legal' },
];

let cache: { at: number; items: SearchItem[] } | null = null;
let inflight: Promise<SearchItem[]> | null = null;
const CACHE_MS = 60_000;

const lc = (s: unknown) => String(s ?? '').toLowerCase();

export function invalidateSearchIndex() {
  cache = null;
}

export async function loadSearchIndex(myId: string, myName: string, force = false): Promise<SearchItem[]> {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.items;
  if (inflight) return inflight;

  inflight = (async () => {
    const items: SearchItem[] = [];
    const seenMaps = new Set<string>();
    const safe = async <T,>(p: Promise<T>, fallback: T): Promise<T> => {
      try {
        return await p;
      } catch {
        return fallback;
      }
    };

    const [mine, allMaps, worlds, addons, plugins, people, chats] = await Promise.all([
      safe(fetchUserMaps(getCurrentUsername(), getMyCreatorId()), [] as GameMap[]),
      safe(fetchAllExploreMaps(), [] as GameMap[]),
      safe(fetchAllExploreWorlds(), [] as GameWorld[]),
      safe(fetchCommunityAddons(), [] as PublishedAddon[]),
      safe(fetchCommunityPlugins(), [] as PublishedPlugin[]),
      safe(fetchDiscoverablePlayers(), [] as Array<{ id: string; name: string }>),
      safe(fetchMyChatsForSearch(myId, myName), { rooms: [] as ChatRoom[], messages: [] as ChatMessage[] }),
    ]);

    const addMap = (m: GameMap, isMine: boolean) => {
      if (!m?.id || seenMaps.has(m.id)) return;
      seenMaps.add(m.id);
      items.push({
        kind: 'map',
        id: m.id,
        title: m.title || 'Untitled map',
        subtitle: `${isMine ? 'Your map' : `by ${m.authorName || 'Unknown'}`} · ${m.id}${m.verified ? '' : ' · draft'}`,
        haystack: lc(`${m.title} ${m.id} ${m.authorName} ${m.difficulty ?? ''} ${m.description ?? ''}`),
        boost: isMine ? 25 : 0,
        map: m,
      });
    };
    mine.forEach((m) => addMap(m, true));
    allMaps.forEach((m) => addMap(m, false));

    worlds.forEach((w) =>
      items.push({
        kind: 'world',
        id: w.id,
        title: w.title || 'Untitled world',
        subtitle: `World by ${w.authorName || 'Unknown'} · ${w.levels?.length ?? 0} stages`,
        haystack: lc(`${w.title} ${w.id} ${w.authorName} ${w.description}`),
        world: w,
      })
    );
    addons.forEach((a) =>
      items.push({
        kind: 'addon',
        id: a.id,
        title: a.title,
        subtitle: `Add-on by ${a.authorName || 'Unknown'}`,
        haystack: lc(`${a.title} ${a.id} ${a.authorName} ${a.description}`),
        addon: a,
      })
    );
    plugins.forEach((p) =>
      items.push({
        kind: 'plugin',
        id: p.id,
        title: p.title,
        subtitle: `Plugin by ${p.authorName || 'Unknown'}`,
        haystack: lc(`${p.title} ${p.id} ${p.authorName} ${p.description}`),
        plugin: p,
      })
    );
    people.forEach((p) =>
      items.push({
        kind: 'person',
        id: p.id,
        title: p.name,
        subtitle: 'Player',
        haystack: lc(p.name),
        person: { id: p.id, name: p.name },
      })
    );
    chats.rooms.forEach((r) =>
      items.push({
        kind: 'chat',
        id: r.id,
        title: r.name || r.memberNames.join(', '),
        subtitle: r.isGroup ? `Group · ${r.memberNames.length} members` : 'Direct message',
        haystack: lc(`${r.name} ${r.memberNames.join(' ')}`),
        room: r,
      })
    );
    const roomName = new Map(chats.rooms.map((r) => [r.id, r.name || r.memberNames.join(', ')]));
    chats.messages.forEach((m) => {
      if (!m.text) return;
      items.push({
        kind: 'message',
        id: m.id,
        title: m.text.length > 90 ? `${m.text.slice(0, 90)}…` : m.text,
        subtitle: `${m.senderName} in ${roomName.get(m.roomId) || 'a chat'} · today`,
        haystack: lc(`${m.text} ${m.senderName}`),
        message: m,
        room: chats.rooms.find((r) => r.id === m.roomId),
      });
    });
    PAGES.forEach((pg) =>
      items.push({
        kind: 'page',
        id: pg.id,
        title: pg.title,
        subtitle: pg.path,
        haystack: lc(`${pg.title} ${pg.words}`),
        path: pg.path,
        boost: 5,
      })
    );

    cache = { at: Date.now(), items };
    return items;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

/** Score one item for a query. 0 = no match. Higher = better. */
export function scoreItem(item: SearchItem, q: string): number {
  if (!q) return 1 + (item.boost ?? 0);
  const title = lc(item.title);
  const tokens = q.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const t of tokens) {
    let s = 0;
    if (title === t || lc(item.id) === t) s = 100;
    else if (title.startsWith(t)) s = 70;
    else if (title.split(/\s+/).some((w) => w.startsWith(t))) s = 55;
    else if (title.includes(t)) s = 40;
    else if (lc(item.id).includes(t)) s = 35;
    else if (item.haystack.includes(t)) s = 15;
    if (s === 0) return 0; // every word has to match something
    total += s;
  }
  return total + (item.boost ?? 0);
}

export interface SearchOptions {
  kind?: SearchKind | 'all';
  perKind?: number;
  limit?: number;
}

export function searchItems(items: SearchItem[], rawQuery: string, opts: SearchOptions = {}): SearchItem[] {
  let q = rawQuery.trim().toLowerCase();
  let kind: SearchKind | 'all' = opts.kind ?? 'all';
  // Shortcuts: "@name" finds people, "#CODE" finds maps by code.
  if (q.startsWith('@')) {
    kind = 'person';
    q = q.slice(1).trim();
  } else if (q.startsWith('#')) {
    kind = 'map';
    q = q.slice(1).trim();
  }
  const perKind = opts.perKind ?? (kind === 'all' ? 5 : 30);
  const limit = opts.limit ?? 40;

  const scored = items
    .filter((it) => kind === 'all' || it.kind === kind)
    .map((it) => ({ it, s: scoreItem(it, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);

  const counts: Partial<Record<SearchKind, number>> = {};
  const out: SearchItem[] = [];
  for (const { it } of scored) {
    const c = counts[it.kind] ?? 0;
    if (c >= perKind) continue;
    counts[it.kind] = c + 1;
    out.push(it);
    if (out.length >= limit) break;
  }
  // Keep results grouped by kind in a stable order so the list reads like sections.
  const order: SearchKind[] = ['map', 'world', 'person', 'chat', 'message', 'addon', 'plugin', 'page'];
  return kind === 'all' && q ? out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)) : out;
}
