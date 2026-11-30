import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Globe2,
  Loader2,
  Map as MapIcon,
  MessageCircle,
  MessageSquare,
  Plug,
  Puzzle,
  Search,
  User,
  Zap,
} from 'lucide-react';
import {
  KIND_LABELS,
  SearchItem,
  SearchKind,
  loadSearchIndex,
  searchItems,
} from '../services/cubioSearchService';

const KIND_ICON: Record<SearchKind, React.ReactNode> = {
  map: <MapIcon className="w-4 h-4" />,
  world: <Globe2 className="w-4 h-4" />,
  addon: <Puzzle className="w-4 h-4" />,
  plugin: <Plug className="w-4 h-4" />,
  person: <User className="w-4 h-4" />,
  chat: <MessageSquare className="w-4 h-4" />,
  message: <MessageCircle className="w-4 h-4" />,
  page: <Compass className="w-4 h-4" />,
};

const FILTERS: Array<SearchKind | 'all'> = ['all', 'map', 'world', 'person', 'chat', 'message', 'addon', 'plugin'];

interface CubioBarProps {
  open: boolean;
  myId: string;
  myName: string;
  onClose: () => void;
  onSelect: (item: SearchItem) => void;
}

export const CubioBar: React.FC<CubioBarProps> = ({ open, myId, myName, onClose, onSelect }) => {
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchKind | 'all'>('all');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setFilter('all');
    setActive(0);
    let cancelled = false;
    setLoading(true);
    loadSearchIndex(myId, myName)
      .then((list) => {
        if (!cancelled) setItems(list);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, myId, myName]);

  const results = useMemo(() => searchItems(items, query, { kind: filter }), [items, query, filter]);
  useEffect(() => setActive(0), [query, filter]);

  // Counts shown on the filter chips (for the current text, ignoring the chip itself).
  const counts = useMemo(() => {
    const out: Partial<Record<SearchKind | 'all', number>> = {};
    for (const k of FILTERS) {
      out[k] = searchItems(items, query, { kind: k, perKind: 999, limit: 999 }).length;
    }
    return out;
  }, [items, query]);

  const choose = useCallback(
    (item: SearchItem | undefined) => {
      if (!item) return;
      onSelect(item);
      onClose();
    },
    [onSelect, onClose]
  );

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(results[active]);
    }
  };

  let lastKind: SearchKind | null = null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[10vh] px-3 backdrop-blur-md bg-slate-950/45"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl rounded-3xl backdrop-blur-3xl bg-white/85 dark:bg-slate-900/90 border border-white/85 dark:border-white/20 shadow-2xl overflow-hidden"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-black/5 dark:border-white/10">
          <Search className="w-5 h-5 opacity-60 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search maps, worlds, add-ons, people, chats…"
            className="flex-1 bg-transparent outline-none text-base font-bold placeholder:opacity-50"
            autoComplete="off"
            spellCheck={false}
          />
          {loading && <Loader2 className="w-4 h-4 animate-spin opacity-60" />}
          <kbd className="hidden sm:inline text-[10px] font-black px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">Esc</kbd>
        </div>

        <div className="flex gap-1.5 px-3 py-2 overflow-x-auto border-b border-black/5 dark:border-white/10">
          {FILTERS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                inputRef.current?.focus();
              }}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-black cursor-pointer border ${
                filter === k
                  ? 'bg-sky-500 text-white border-sky-300'
                  : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/20'
              }`}
            >
              {k === 'all' ? 'All' : KIND_LABELS[k]}
              {counts[k] ? <span className="opacity-70"> {counts[k]}</span> : null}
            </button>
          ))}
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-2">
          {!loading && results.length === 0 && (
            <div className="px-4 py-10 text-center text-sm font-bold opacity-60">
              {query ? `Nothing found for "${query}".` : 'Start typing to search.'}
            </div>
          )}
          {results.map((item, idx) => {
            const showHeader = filter === 'all' && item.kind !== lastKind;
            lastKind = item.kind;
            return (
              <React.Fragment key={`${item.kind}:${item.id}`}>
                {showHeader && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-black uppercase tracking-wider opacity-55">
                    {KIND_LABELS[item.kind]}
                  </div>
                )}
                <button
                  type="button"
                  data-idx={idx}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => choose(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-left cursor-pointer ${
                    idx === active ? 'bg-sky-500/20 ring-1 ring-sky-400/60' : 'hover:bg-white/50 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="w-8 h-8 shrink-0 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                    {KIND_ICON[item.kind]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black truncate">{item.title}</span>
                    {item.subtitle && (
                      <span className="block text-[11px] font-semibold opacity-60 truncate">{item.subtitle}</span>
                    )}
                  </span>
                  {idx === active && (
                    <kbd className="hidden sm:inline text-[10px] font-black px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                      Enter
                    </kbd>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="px-4 py-2 text-[10px] font-bold opacity-55 border-t border-black/5 dark:border-white/10 flex flex-wrap gap-x-4 gap-y-0.5">
          <span>↑↓ to move</span>
          <span>Enter to open</span>
          <span>@name finds people</span>
          <span>#CODE finds a map</span>
        </div>
      </div>
    </div>
  );
};

/** Small floating launcher: opens the Cubio Bar, with a shortcut to Mashups. */
export const CubioBarDock: React.FC<{ onOpen: () => void; onMashups: () => void }> = ({ onOpen, onMashups }) => (
  <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 max-w-[calc(100vw-1.5rem)]">
    <button
      type="button"
      onClick={onOpen}
      className="flex items-center gap-2.5 pl-3.5 pr-3 py-2 rounded-full backdrop-blur-2xl bg-white/80 dark:bg-slate-900/70 border border-white/80 dark:border-white/20 shadow-xl text-sm font-black cursor-pointer hover:scale-[1.02] transition"
      title="Search everything (Ctrl+K)"
    >
      <Search className="w-4 h-4 text-sky-500" />
      <span className="opacity-70">Search Cubio</span>
      <kbd className="hidden sm:inline text-[10px] font-black px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">Ctrl K</kbd>
    </button>
    <button
      type="button"
      onClick={onMashups}
      className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-sm font-black shadow-xl cursor-pointer"
      title="Cubio Mini Mashups: race a random player"
    >
      <Zap className="w-4 h-4" /> Mashups
    </button>
  </div>
);
