import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Menu,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  WIKI_CATEGORIES,
  WikiCategoryId,
  WikiPageEntry,
  findWikiPageBySlug,
  getWikiCategoriesWithPages,
  getWikiPages,
} from '../services/wikiService';
import { CUBIO_DEFAULT_AVATAR } from '../services/cubioService';
import {
  GlobalSeasonalBackdrop,
  getThemeBackgroundClass,
  getThemeHeaderClass,
  useAppTheme,
} from '../services/appTheme';
import { sounds } from '../services/sound';
import { AvatarRenderer } from './AvatarRenderer';
import {
  WikiItemIcon,
  WikiRichText,
  WikiVisualExample,
} from './WikiPreviewWidgets';

interface WikiViewProps {
  slug?: string | null;
  onSelectSlug: (slug: string | null) => void;
  onBack?: () => void;
  onOpenAppRoute?: (path: string) => void;
}

const GLASS_PANEL =
  'rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/45 border border-white/60 dark:border-white/15 shadow-lg';
const GLASS_TILE =
  'rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] hover:bg-white/65 dark:hover:bg-white/[0.14] border border-white/55 dark:border-white/15 transition-all';

export const WikiView: React.FC<WikiViewProps> = ({
  slug = null,
  onSelectSlug,
  onBack,
  onOpenAppRoute,
}) => {
  const theme = useAppTheme();
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<WikiCategoryId | 'all'>('all');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const allPages = useMemo(() => getWikiPages(), []);
  const categoriesWithPages = useMemo(() => getWikiCategoriesWithPages(), []);

  const activePage = useMemo(() => {
    if (!slug) return undefined;
    return findWikiPageBySlug(slug);
  }, [slug]);

  // All sidebar categories open by default for fast encyclopedia browsing
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [slug]);

  useEffect(() => {
    const prevTitle = document.title;
    if (activePage) {
      document.title = `${activePage.title} - Cubio Wiki`;
    } else if (slug) {
      document.title = `Article Not Found - Cubio Wiki`;
    } else {
      document.title = 'Cubio Wiki - Cubio Wikipedia';
    }
    return () => {
      document.title = prevTitle;
    };
  }, [activePage, slug]);

  const handleNavigateSlug = (nextSlug: string | null) => {
    sounds.playClick();
    setMobileSidebarOpen(false);
    onSelectSlug(nextSlug);
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCats((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const cleanQuery = searchQuery.trim().toLowerCase();

  // Filtered categories for Home Grid and Search
  const filteredCategories = useMemo(() => {
    return categoriesWithPages
      .filter(
        (cat) => selectedCategoryFilter === 'all' || cat.meta.id === selectedCategoryFilter
      )
      .map((cat) => {
        const filteredPages = cleanQuery
          ? cat.pages.filter(
              (p) =>
                p.title.toLowerCase().includes(cleanQuery) ||
                p.summary.toLowerCase().includes(cleanQuery) ||
                p.slug.toLowerCase().includes(cleanQuery) ||
                (p.aliases || []).some((a) => a.toLowerCase().includes(cleanQuery))
            )
          : cat.pages;
        return {
          ...cat,
          pages: filteredPages,
        };
      })
      .filter((cat) => cat.pages.length > 0);
  }, [categoriesWithPages, selectedCategoryFilter, cleanQuery]);

  // Related pages for an article
  const relatedPages = useMemo(() => {
    if (!activePage) return [];
    const bySlug = new Map(allPages.map((p) => [p.slug, p]));
    const picked: WikiPageEntry[] = [];
    const seen = new Set<string>([activePage.slug]);

    for (const rel of activePage.relatedSlugs || []) {
      const target = bySlug.get(rel) || findWikiPageBySlug(rel);
      if (target && !seen.has(target.slug)) {
        seen.add(target.slug);
        picked.push(target);
      }
    }

    if (picked.length < 6) {
      for (const p of allPages) {
        if (p.category === activePage.category && !seen.has(p.slug)) {
          seen.add(p.slug);
          picked.push(p);
          if (picked.length >= 6) break;
        }
      }
    }
    return picked;
  }, [activePage, allPages]);

  // Suggestions for unknown /wiki/<slug>
  const unknownSuggestions = useMemo(() => {
    if (!slug || activePage) return [];
    const q = slug.toLowerCase().replace(/-/g, ' ');
    return allPages
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.includes(q.replace(/\s+/g, '-')) ||
          p.summary.toLowerCase().includes(q)
      )
      .slice(0, 9);
  }, [slug, activePage, allPages]);

  const activeCategoryMeta = activePage
    ? WIKI_CATEGORIES.find((c) => c.id === activePage.category)
    : undefined;

  const sidebarContent = (
    <div className="flex flex-col h-full gap-3">
      <div className="px-1">
        <a
          href="/wiki"
          onClick={(e) => {
            e.preventDefault();
            handleNavigateSlug(null);
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-black border transition-all cursor-pointer ${
            !slug
              ? 'bg-[#ff6b00] text-white border-[#ff6b00] shadow-md'
              : 'backdrop-blur-xl bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-900 dark:text-white hover:bg-white/70 dark:hover:bg-white/20'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> All Pages Grid
          </span>
          <span className="text-[10px] opacity-85">{allPages.length}</span>
        </a>
      </div>

      <div className="relative px-1">
        <Search className="w-3.5 h-3.5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter pages..."
          className="w-full pl-9 pr-8 py-2 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/65 dark:border-white/15 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#ff6b00]/60"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
            aria-label="Clear filter"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-1 space-y-2 pr-1.5">
        {categoriesWithPages.map((cat) => {
          const matchingPages = cleanQuery
            ? cat.pages.filter(
                (p) =>
                  p.title.toLowerCase().includes(cleanQuery) ||
                  p.slug.toLowerCase().includes(cleanQuery)
              )
            : cat.pages;

          if (matchingPages.length === 0) return null;
          const isCollapsed = Boolean(collapsedCats[cat.meta.id]) && !cleanQuery;

          return (
            <div
              key={cat.meta.id}
              className="rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.05] border border-white/50 dark:border-white/10 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleCategoryCollapse(cat.meta.id)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 hover:bg-white/40 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="truncate">{cat.meta.title}</span>
                <span className="flex items-center gap-1 shrink-0 opacity-75">
                  <span>{matchingPages.length}</span>
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {!isCollapsed && (
                <div className="px-1.5 pb-1.5 space-y-0.5">
                  {matchingPages.map((p) => {
                    const isActive = activePage?.slug === p.slug;
                    return (
                      <a
                        key={p.slug}
                        href={`/wiki/${p.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleNavigateSlug(p.slug);
                        }}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#ff6b00] text-white shadow-sm font-black'
                            : 'text-slate-800 dark:text-slate-200 hover:bg-white/55 dark:hover:bg-white/10'
                        }`}
                      >
                        <WikiItemIcon page={p} size={22} />
                        <span className="truncate">{p.title}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div
      ref={mainScrollRef}
      className={`fixed inset-0 z-50 w-screen h-screen overflow-y-auto flex flex-col ${getThemeBackgroundClass(
        theme.active
      )} text-slate-900 dark:text-slate-100`}
    >
      <GlobalSeasonalBackdrop withParticles={true} fixed={true} />

      {/* Top Sticky Blurred Glass Header */}
      <header
        className={`sticky top-0 z-30 w-full ${getThemeHeaderClass(
          theme.active
        )} shadow-sm px-3 sm:px-6 py-3 shrink-0`}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Top-Left: Cubio Icon + Cubio Wiki Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              className="lg:hidden p-2 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/20 text-slate-900 dark:text-white cursor-pointer shrink-0"
              aria-label="Toggle categories sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            <a
              href="/wiki"
              onClick={(e) => {
                e.preventDefault();
                handleNavigateSlug(null);
              }}
              className="flex items-center gap-2.5 group cursor-pointer min-w-0"
            >
              <div className="w-10 h-10 rounded-2xl backdrop-blur-xl bg-orange-500/20 border border-orange-400/55 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <AvatarRenderer avatar={CUBIO_DEFAULT_AVATAR} size={28} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white truncate">
                    Cubio Wiki
                  </span>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-xl backdrop-blur-md bg-[#ff6b00]/15 border border-[#ff6b00]/40 text-[#cc5500] dark:text-[#ff944d] text-[10px] font-black uppercase tracking-wider">
                    Wikipedia
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                  {allPages.length} Articles · Blocks, Modes, Extensions & Live Records
                </p>
              </div>
            </a>
          </div>

          {/* Search & Back Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {onBack && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onBack();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black shadow-sm transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Cubio Home</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Categories Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full backdrop-blur-2xl bg-white/75 dark:bg-slate-900/85 border-r border-white/60 dark:border-white/15 p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-black text-slate-900 dark:text-white">Categories</span>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="p-1.5 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Encyclopedia Layout: Persistent Left Sidebar + Main Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 flex gap-5 flex-1">
        {/* Desktop Persistent Left Category Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0">
          <div
            className={`${GLASS_PANEL} p-3.5 sticky top-[76px] h-[calc(100vh-96px)] flex flex-col`}
          >
            {sidebarContent}
          </div>
        </aside>

        {/* Main Content Pane */}
        <main className="flex-1 min-w-0 space-y-5 pb-12">
          {/* 1. Article Detail View (/wiki/<slug>) */}
          {slug ? (
            activePage ? (
              <>
                {/* Breadcrumb & Header Card */}
                <div className={`${GLASS_PANEL} p-5 sm:p-6 space-y-4`}>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <a
                      href="/wiki"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavigateSlug(null);
                      }}
                      className="text-[#ff6b00] dark:text-[#ff8533] hover:underline font-black cursor-pointer"
                    >
                      Cubio Wiki
                    </a>
                    <span>/</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryFilter(activePage.category);
                        handleNavigateSlug(null);
                      }}
                      className="hover:underline cursor-pointer"
                    >
                      {activeCategoryMeta?.title || activePage.category}
                    </button>
                    <span>/</span>
                    <span className="text-slate-900 dark:text-white font-black">{activePage.title}</span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <WikiItemIcon page={activePage} size={64} />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                            {activePage.title}
                          </h1>
                          {activePage.autoDiscovered && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-700 dark:text-sky-200 text-[10px] font-black uppercase">
                              <Sparkles className="w-3 h-3" /> Auto-Indexed
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                          <WikiRichText
                            text={activePage.summary}
                            currentSlug={activePage.slug}
                            onNavigate={(s) => handleNavigateSlug(s)}
                          />
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {activePage.externalUrl && (
                        <a
                          href={activePage.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2.5 rounded-2xl bg-[#ff6b00] hover:bg-[#ff8533] text-white text-xs font-black inline-flex items-center gap-1.5 shadow cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Open Site
                        </a>
                      )}
                      {activePage.appAction && onOpenAppRoute && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            onOpenAppRoute(activePage.appAction!.path);
                          }}
                          className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-slate-900/85 hover:bg-slate-900 dark:bg-white/20 dark:hover:bg-white/30 text-white text-xs font-black inline-flex items-center gap-1.5 shadow cursor-pointer border border-white/30"
                        >
                          {activePage.appAction.label}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Interactive Example / Special Live Lists */}
                <WikiVisualExample
                  page={activePage}
                  onNavigate={(s) => handleNavigateSlug(s)}
                  onOpenAppRoute={onOpenAppRoute}
                />

                {/* Full Description Card with Bright Orange Links */}
                <section className={`${GLASS_PANEL} p-5 sm:p-6 space-y-3`}>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Overview & Mechanics
                  </h2>
                  <p className="text-sm sm:text-[15px] font-semibold text-slate-800 dark:text-slate-100 leading-relaxed select-text">
                    <WikiRichText
                      text={activePage.description}
                      currentSlug={activePage.slug}
                      onNavigate={(s) => handleNavigateSlug(s)}
                    />
                  </p>
                </section>

                {/* Structured Details & Fact List */}
                {activePage.facts.length > 0 && (
                  <section className={`${GLASS_PANEL} p-5 sm:p-6 space-y-3`}>
                    <h2 className="text-base font-black text-slate-900 dark:text-white">
                      Quick Facts & Item Reference
                    </h2>
                    <ul className="space-y-2 list-disc pl-5 text-sm font-semibold text-slate-800 dark:text-slate-100 select-text">
                      {activePage.facts.map((fact, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <WikiRichText
                            text={fact}
                            currentSlug={activePage.slug}
                            onNavigate={(s) => handleNavigateSlug(s)}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Related Articles Grid */}
                {relatedPages.length > 0 && (
                  <section className={`${GLASS_PANEL} p-5 sm:p-6 space-y-3`}>
                    <h2 className="text-base font-black text-slate-900 dark:text-white">
                      Related Wiki Articles
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {relatedPages.map((rel) => (
                        <a
                          key={rel.slug}
                          href={`/wiki/${rel.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleNavigateSlug(rel.slug);
                          }}
                          className={`${GLASS_TILE} p-3 flex items-center gap-3 cursor-pointer`}
                        >
                          <WikiItemIcon page={rel} size={38} />
                          <div className="min-w-0">
                            <div className="text-xs font-black text-[#ff6b00] dark:text-[#ff8533] truncate">
                              {rel.title}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 line-clamp-1">
                              {rel.summary}
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              /* Unknown /wiki/<slug> Not Found View */
              <div className={`${GLASS_PANEL} p-6 sm:p-8 space-y-5`}>
                <div className="space-y-2">
                  <h1 className="text-2xl font-black text-slate-900 dark:text-white">
                    Wiki Page Not Found
                  </h1>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No Cubio Wiki article matched <span className="font-mono text-[#ff6b00]">/wiki/{slug}</span>.
                  </p>
                </div>

                {unknownSuggestions.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Closest Matches
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {unknownSuggestions.map((p) => (
                        <a
                          key={p.slug}
                          href={`/wiki/${p.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleNavigateSlug(p.slug);
                          }}
                          className={`${GLASS_TILE} p-3 flex items-center gap-3 cursor-pointer`}
                        >
                          <WikiItemIcon page={p} size={36} />
                          <span className="text-xs font-black text-[#ff6b00] dark:text-[#ff8533] truncate">
                            {p.title}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleNavigateSlug(null)}
                  className="px-5 py-2.5 rounded-2xl bg-[#ff6b00] hover:bg-[#ff8533] text-white text-xs font-black shadow cursor-pointer"
                >
                  Return to Cubio Wiki Home
                </button>
              </div>
            )
          ) : (
            /* 2. /wiki Encyclopedia Grid Home View */
            <>
              <section className={`${GLASS_PANEL} p-5 sm:p-6 space-y-4`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl backdrop-blur-xl bg-orange-500/20 border border-orange-400/55 flex items-center justify-center shadow shrink-0">
                      <AvatarRenderer avatar={CUBIO_DEFAULT_AVATAR} size={40} />
                    </div>
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                        Cubio Wikipedia
                      </h1>
                      <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {allPages.length} items across {WIKI_CATEGORIES.length} categories · New blocks, addons, and extensions are added automatically.
                      </p>
                    </div>
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search blocks, modes, links..."
                      className="w-full pl-10 pr-8 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#ff6b00]/60"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                      selectedCategoryFilter === 'all'
                        ? 'bg-[#ff6b00] text-white border-[#ff6b00] shadow'
                        : 'backdrop-blur-xl bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/20'
                    }`}
                  >
                    All ({allPages.length})
                  </button>
                  {categoriesWithPages.map((cat) => (
                    <button
                      key={cat.meta.id}
                      type="button"
                      onClick={() => setSelectedCategoryFilter(cat.meta.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                        selectedCategoryFilter === cat.meta.id
                          ? 'bg-[#ff6b00] text-white border-[#ff6b00] shadow'
                          : 'backdrop-blur-xl bg-white/45 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/20'
                      }`}
                    >
                      {cat.meta.title} ({cat.pages.length})
                    </button>
                  ))}
                </div>
              </section>

              {/* Categorized Encyclopedia Grids */}
              {filteredCategories.length === 0 ? (
                <div className={`${GLASS_PANEL} p-8 text-center space-y-2`}>
                  <div className="text-base font-black text-slate-900 dark:text-white">
                    No matching articles found
                  </div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Try clearing your search or switching category filters.
                  </p>
                </div>
              ) : (
                filteredCategories.map((cat) => (
                  <section key={cat.meta.id} className={`${GLASS_PANEL} p-5 space-y-3.5`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-black text-slate-900 dark:text-white">
                          {cat.meta.title}
                        </h2>
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {cat.meta.subtitle}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/15 text-[11px] font-black text-slate-800 dark:text-white">
                        {cat.pages.length} entries
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                      {cat.pages.map((p) => (
                        <a
                          key={p.slug}
                          href={`/wiki/${p.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleNavigateSlug(p.slug);
                          }}
                          className={`${GLASS_TILE} p-3 flex items-center gap-3 cursor-pointer group`}
                        >
                          <WikiItemIcon page={p} size={44} />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-black text-slate-900 dark:text-white group-hover:text-[#ff6b00] dark:group-hover:text-[#ff8533] transition-colors truncate">
                              {p.title}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 line-clamp-2">
                              {p.summary}
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
