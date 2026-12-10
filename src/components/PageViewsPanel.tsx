import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import {
  PageViewAnalyticsReport,
  fetchPageViewAnalytics,
} from '../services/pageViewService';
import { FullScreenGlassShell } from './FullScreenGlassShell';

type SubTab = 'totals' | 'users' | 'daily';
type RangeOption = 365 | 30 | 7 | 1;

const glassCard =
  'rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/75 dark:border-white/15 p-4 sm:p-5 shadow-lg';
const glassInput =
  'w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/45 border border-white/75 dark:border-white/20 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-sky-400/70';

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatTimeOnly(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const PageViewsPanel: React.FC = () => {
  const [report, setReport] = useState<PageViewAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<SubTab>('totals');
  const [rangeDays, setRangeDays] = useState<RangeOption>(365);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPageViewAnalytics(rangeDays);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load page view data.');
    } finally {
      setLoading(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    void load();
  }, [load]);

  const queryLower = search.trim().toLowerCase();

  const filteredPages = useMemo(() => {
    if (!report) return [];
    if (!queryLower) return report.pages;
    return report.pages.filter(
      (p) =>
        p.pageLabel.toLowerCase().includes(queryLower) ||
        p.pageKey.toLowerCase().includes(queryLower)
    );
  }, [report, queryLower]);

  const filteredUsers = useMemo(() => {
    if (!report) return [];
    if (!queryLower) return report.users;
    return report.users.filter(
      (u) =>
        u.username.toLowerCase().includes(queryLower) ||
        u.userId.toLowerCase().includes(queryLower) ||
        u.pages.some(
          (p) =>
            p.pageLabel.toLowerCase().includes(queryLower) ||
            p.pageKey.toLowerCase().includes(queryLower)
        )
    );
  }, [report, queryLower]);

  const filteredDays = useMemo(() => {
    if (!report) return [];
    if (!queryLower) return report.days;
    return report.days
      .map((day) => {
        if (day.dayKey.toLowerCase().includes(queryLower)) return day;
        const matchingEntries = day.entries.filter(
          (e) =>
            e.username.toLowerCase().includes(queryLower) ||
            e.pageLabel.toLowerCase().includes(queryLower) ||
            e.pageKey.toLowerCase().includes(queryLower) ||
            e.lastPath.toLowerCase().includes(queryLower)
        );
        if (matchingEntries.length === 0) return null;
        return {
          ...day,
          totalViews: matchingEntries.reduce((sum, item) => sum + item.count, 0),
          entries: matchingEntries,
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null);
  }, [report, queryLower]);

  const rangeOptions: Array<{ days: RangeOption; label: string }> = [
    { days: 365, label: 'Last Year (365d)' },
    { days: 30, label: '30 Days' },
    { days: 7, label: '7 Days' },
    { days: 1, label: 'Today' },
  ];

  const subTabs: Array<{ id: SubTab; label: string }> = [
    { id: 'totals', label: 'Totals Overview' },
    { id: 'users', label: 'Per User by Page' },
    { id: 'daily', label: 'Daily Log' },
  ];

  return (
    <div className="space-y-4">
      {/* Filter & Navigation Bar */}
      <div className={glassCard + ' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
            {subTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  subTab === t.id
                    ? 'bg-sky-500/85 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
              {rangeOptions.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setRangeDays(opt.days)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                    rangeDays === opt.days
                      ? 'bg-white/85 dark:bg-white/20 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-sky-500/85 hover:bg-sky-400 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 shadow-sm transition"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 opacity-55" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by username, page name, path, or YYYY-MM-DD..."
            className={glassInput + ' pl-10'}
          />
        </div>
      </div>

      {/* KPI Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={glassCard}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Total Page Views</span>
            <Eye className="w-4 h-4 opacity-70" />
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {loading && !report ? '...' : (report?.grandTotalViews ?? 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            All views added up
          </div>
        </div>

        <div className={glassCard}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Active Viewers</span>
            <Users className="w-4 h-4 opacity-70" />
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {loading && !report ? '...' : (report?.uniqueUsersCount ?? 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Distinct accounts tracked
          </div>
        </div>

        <div className={glassCard}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Pages Seen</span>
            <BarChart3 className="w-4 h-4 opacity-70" />
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            {loading && !report ? '...' : (report?.uniquePagesCount ?? 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Across {report?.activeDaysCount ?? 0} tracked days
          </div>
        </div>

        <div className={glassCard}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Retention</span>
            <Calendar className="w-4 h-4 opacity-70" />
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
            365 Days
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            {report ? `Purged before ${report.retentionCutoffDayKey}` : 'Deletes after 1 year'}
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-3xl backdrop-blur-2xl bg-rose-500/20 border border-rose-400/50 p-4 text-xs font-bold text-rose-900 dark:text-rose-100 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/30 hover:bg-white/45 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !report && (
        <div className={glassCard + ' space-y-2.5'}>
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/5 animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && report && report.grandTotalViews === 0 && (
        <div className={glassCard + ' text-center py-8 space-y-2'}>
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            No page views recorded in this window yet
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Page visits are saved automatically each day per user and page, summed into totals, and automatically deleted after 365 days.
          </p>
        </div>
      )}

      {/* Tab 1: Totals Overview */}
      {report && report.grandTotalViews > 0 && subTab === 'totals' && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          {/* Total Views Per Page */}
          <div className={glassCard + ' space-y-3'}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Total Views by Page
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {filteredPages.length} pages
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/50 dark:border-white/15 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    <th className="py-2 pr-3">Page</th>
                    <th className="py-2 px-2 text-right">Users</th>
                    <th className="py-2 px-2 text-right">Days</th>
                    <th className="py-2 pl-2 text-right">Total Views</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPages.map((p) => (
                    <tr
                      key={p.pageKey}
                      className="border-b border-white/35 dark:border-white/10 last:border-b-0 hover:bg-white/25 dark:hover:bg-white/[0.05] transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {p.pageLabel}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                          {p.pageKey} · {formatTimestamp(p.lastViewedAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {p.uniqueUsers.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-2 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {p.daysActive.toLocaleString()}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white">
                        {p.totalViews.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {filteredPages.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-xs font-semibold opacity-70">
                        No matching pages.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Total Per User Summary */}
          <div className={glassCard + ' space-y-3'}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Total Views per User (By Page)
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {filteredUsers.length} users
              </span>
            </div>

            <div className="max-h-[58vh] overflow-y-auto divide-y divide-white/40 dark:divide-white/10 pr-1">
              {filteredUsers.map((u) => (
                <div key={u.userKey} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {u.username}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-600 dark:text-slate-300">
                        {u.uniquePages} pages · {u.daysActive} days · {formatTimestamp(u.lastViewedAt)}
                      </span>
                    </div>
                    <span className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white shrink-0">
                      {u.totalViews.toLocaleString()} total
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed font-mono tabular-nums">
                    {u.pages
                      .map((pg) => `${pg.pageLabel}: ${pg.totalViews.toLocaleString()}`)
                      .join(' · ')}
                  </div>
                </div>
              ))}
              {filteredUsers.length === 0 && (
                <div className="py-4 text-center text-xs font-semibold opacity-70">
                  No matching users.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Detailed Per User Who Sees Each Page */}
      {report && report.grandTotalViews > 0 && subTab === 'users' && (
        <div className="space-y-3">
          {filteredUsers.map((u) => (
            <div key={u.userKey} className={glassCard + ' space-y-3'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {u.username}
                  </h3>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    {u.uniquePages} pages viewed · {u.daysActive} active days · Last seen {formatTimestamp(u.lastViewedAt)}
                  </div>
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  {u.totalViews.toLocaleString()} total views
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/50 dark:border-white/15 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <th className="py-2 pr-3">Page Viewed</th>
                      <th className="py-2 px-2 text-right">Days Seen</th>
                      <th className="py-2 px-2 text-right">First Seen</th>
                      <th className="py-2 px-2 text-right">Last Seen</th>
                      <th className="py-2 pl-2 text-right">User Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.pages.map((pg) => (
                      <tr
                        key={pg.pageKey}
                        className="border-b border-white/35 dark:border-white/10 last:border-b-0 hover:bg-white/25 dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <td className="py-2 pr-3 text-xs font-bold text-slate-900 dark:text-white">
                          {pg.pageLabel}{' '}
                          <span className="font-mono font-normal text-[11px] opacity-65">
                            ({pg.pageKey})
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {pg.daysViewed.toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-right text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatTimestamp(pg.firstViewedAt)}
                        </td>
                        <td className="py-2 px-2 text-right text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatTimestamp(pg.lastViewedAt)}
                        </td>
                        <td className="py-2 pl-2 text-right text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white">
                          {pg.totalViews.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {filteredUsers.length === 0 && (
            <div className={glassCard + ' text-center py-6 text-xs font-semibold opacity-70'}>
              No users match your filter.
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Everyday Daily Log (Who, When, What Page) */}
      {report && report.grandTotalViews > 0 && subTab === 'daily' && (
        <div className="space-y-3">
          {filteredDays.map((day) => (
            <div key={day.dayKey} className={glassCard + ' space-y-3'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  {day.dayKey}
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {day.totalViews.toLocaleString()} views · {day.uniqueUsers} users · {day.uniquePages} pages
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/50 dark:border-white/15 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <th className="py-2 pr-3">Who</th>
                      <th className="py-2 px-2">What Page</th>
                      <th className="py-2 px-2 text-right">First Time</th>
                      <th className="py-2 px-2 text-right">Latest Time</th>
                      <th className="py-2 pl-2 text-right">Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {day.entries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="border-b border-white/35 dark:border-white/10 last:border-b-0 hover:bg-white/25 dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <td className="py-2 pr-3 text-xs font-bold text-slate-900 dark:text-white">
                          {entry.username}
                        </td>
                        <td className="py-2 px-2 text-xs text-slate-800 dark:text-slate-100">
                          <span className="font-semibold">{entry.pageLabel}</span>{' '}
                          <span className="font-mono text-[11px] opacity-65">
                            {entry.lastPath}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatTimeOnly(entry.firstViewedAt)}
                        </td>
                        <td className="py-2 px-2 text-right text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatTimeOnly(entry.lastViewedAt)}
                        </td>
                        <td className="py-2 pl-2 text-right text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white">
                          {entry.count.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {filteredDays.length === 0 && (
            <div className={glassCard + ' text-center py-6 text-xs font-semibold opacity-70'}>
              No daily records match your filter.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const PageViewsView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  return (
    <FullScreenGlassShell
      title="Page Views"
      subtitle="Daily tracker showing who viewed each page, when, total views, and per-user page totals over the last 365 days"
      icon={<BarChart3 className="w-5 h-5" />}
      onBack={onBack}
      backLabel="Home"
    >
      <PageViewsPanel />
    </FullScreenGlassShell>
  );
};
