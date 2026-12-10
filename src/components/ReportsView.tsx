import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  MapPin,
  PackageCheck,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ITEM_CATEGORIES,
  type ItemReport,
  type ReportFilterOptions,
  type ReportMetrics,
} from '../types/findit';
import { filterReports, formatDisplayDate } from '../utils/reports';
import type { FilterTab } from './Header';

interface ReportsViewProps {
  items: ItemReport[];
  metrics: ReportMetrics;
  activeTab: FilterTab;
  onSelectTab: (tab: FilterTab) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onEdit: (item: ItemReport) => void;
  onMarkReturned: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenNewReport: () => void;
}

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'lost', label: 'Lost' },
  { id: 'found', label: 'Found' },
  { id: 'returned', label: 'Returned' },
];

export function ReportsView({
  items,
  metrics,
  activeTab,
  onSelectTab,
  loading,
  error,
  onRetry,
  onEdit,
  onMarkReturned,
  onDelete,
  onOpenNewReport,
}: ReportsViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] =
    useState<NonNullable<ReportFilterOptions['sort']>>('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleItems = useMemo(
    () => filterReports(items, { search, filterTab: activeTab, category, sort }),
    [items, search, activeTab, category, sort],
  );

  const hasFilters =
    search.trim() !== '' || activeTab !== 'all' || category !== 'All';

  const resetFilters = () => {
    setSearch('');
    onSelectTab('all');
    setCategory('All');
    setSort('newest');
  };

  const handleReturnClick = async (id: string) => {
    setBusyId(`return-${id}`);
    try {
      await onMarkReturned(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    setBusyId(`delete-${id}`);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <section className="max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
          Lost &amp; Found Board
        </h1>
        <p className="mt-2 text-base text-slate-600 leading-relaxed">
          Report lost or found belongings, search active listings, and mark items as
          returned once claimed by their owner.
        </p>
      </section>

      {/* Dashboard Statistics (Total, Lost, Found, Returned) */}
      <section
        aria-label="Dashboard statistics"
        className="bg-slate-200 border border-slate-200 rounded-xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px"
      >
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Reports</p>
          <p
            data-testid="metric-total"
            className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums"
          >
            {metrics.total}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Lost Items</p>
          <p
            data-testid="metric-lost"
            className="mt-1.5 font-display text-2xl font-bold text-red-700 tabular-nums"
          >
            {metrics.lostOpen}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Found Items</p>
          <p
            data-testid="metric-found"
            className="mt-1.5 font-display text-2xl font-bold text-emerald-700 tabular-nums"
          >
            {metrics.foundOpen}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Returned Items</p>
          <p
            data-testid="metric-returned"
            className="mt-1.5 font-display text-2xl font-bold text-slate-600 tabular-nums"
          >
            {metrics.returned}
          </p>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section aria-label="Search and filter items" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start"
          >
            {FILTER_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTab(tab.id)}
                  className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 lg:max-w-2xl lg:justify-end">
            <div className="relative flex-1 min-w-[200px]">
              <label htmlFor="items-search" className="sr-only">
                Search items
              </label>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="items-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by item name, location, or category..."
                className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="category-filter"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-indigo-600 focus:outline-none"
              >
                <option value="All">All categories</option>
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <label htmlFor="sort-filter" className="sr-only">
                Sort items
              </label>
              <select
                id="sort-filter"
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as NonNullable<ReportFilterOptions['sort']>)
                }
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-indigo-600 focus:outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Name A–Z</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing {visibleItems.length} of {items.length} reports
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Server Error State */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4"
        >
          <p className="text-sm text-red-800">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div
          aria-label="Loading reports"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-4 w-16 bg-slate-200 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded" />
              </div>
              <div className="h-5 w-4/5 bg-slate-200 rounded" />
              <div className="space-y-2">
                <div className="h-3.5 w-full bg-slate-100 rounded" />
                <div className="h-3.5 w-2/3 bg-slate-100 rounded" />
              </div>
              <div className="pt-3 border-t border-slate-100 flex gap-2">
                <div className="h-8 w-16 bg-slate-100 rounded-lg" />
                <div className="h-8 w-28 bg-slate-100 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && visibleItems.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center">
          <p className="font-display text-lg font-semibold text-slate-900">
            {hasFilters ? 'No matching items found' : 'No reports yet'}
          </p>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            {hasFilters
              ? 'Try another search keyword or clear your active filters.'
              : 'Report a lost or found item to help reunite belongings with their owners.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenNewReport}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
              >
                Report First Item
              </button>
            )}
          </div>
        </div>
      )}

      {/* Populated Card Grid */}
      {!loading && visibleItems.length > 0 && (
        <section
          aria-label="Reported items"
          data-testid="reports-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {visibleItems.map((item) => {
            const isReturned = item.status === 'returned';
            const isLost = item.type === 'lost';
            const statusText = isReturned
              ? 'Returned'
              : isLost
                ? 'Lost'
                : 'Found';
            const statusColor = isReturned
              ? 'text-slate-500'
              : isLost
                ? 'text-red-700'
                : 'text-emerald-700';
            const StatusIcon = isReturned
              ? CheckCircle2
              : isLost
                ? AlertCircle
                : PackageCheck;

            const isDeleting = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className={`bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors ${
                  isReturned ? 'opacity-85' : 'hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Top unboxed metadata row */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${statusColor}`}
                    >
                      <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{statusText}</span>
                    </span>
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatDisplayDate(item.dateReported)}
                      </span>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Location & Contact details */}
                  <dl className="pt-2 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <dt className="sr-only">Location</dt>
                      <MapPin
                        className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <dd className="text-slate-700 font-medium">{item.location}</dd>
                    </div>
                    <div className="flex items-start gap-2">
                      <dt className="sr-only">Contact</dt>
                      <Mail
                        className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <dd className="text-slate-600 break-all">{item.contact}</dd>
                    </div>
                  </dl>
                </div>

                {/* Card Actions or Inline Delete Confirmation */}
                <div className="pt-3.5 border-t border-slate-100">
                  {isDeleting ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-red-800">
                        Delete this report?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `delete-${item.id}`}
                          onClick={() => handleDeleteConfirm(item.id)}
                          aria-label={`Confirm delete ${item.title}`}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
                        >
                          {busyId === `delete-${item.id}` ? 'Deleting...' : 'Confirm'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          aria-label={`Edit ${item.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>

                      {!isReturned && (
                        <button
                          type="button"
                          disabled={busyId === `return-${item.id}`}
                          onClick={() => handleReturnClick(item.id)}
                          aria-label={`Mark ${item.title} as returned`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {busyId === `return-${item.id}`
                              ? 'Updating...'
                              : 'Mark Returned'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
