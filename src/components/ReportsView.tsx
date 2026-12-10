import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  PackageCheck,
  Pencil,
  Phone,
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
  onCopyContact: (contact: string) => void;
}

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'lost', label: 'Lost' },
  { id: 'found', label: 'Found' },
  { id: 'returned', label: 'Returned' },
];

type LayoutMode = 'grid' | 'list';

function isPhoneLike(contact: string): boolean {
  return /^[+\d(][\d\s().-]{5,}$/.test(contact.trim());
}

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
  onCopyContact,
}: ReportsViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] =
    useState<NonNullable<ReportFilterOptions['sort']>>('newest');
  const [layout, setLayout] = useState<LayoutMode>('grid');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleItems = useMemo(
    () => filterReports(items, { search, filterTab: activeTab, category, sort }),
    [items, search, activeTab, category, sort],
  );

  const hasFilters =
    search.trim() !== '' || activeTab !== 'all' || category !== 'All';

  const openTotal = metrics.lostOpen + metrics.foundOpen;

  const tabCounts: Record<FilterTab, number> = {
    all: metrics.total,
    lost: metrics.lostOpen,
    found: metrics.foundOpen,
    returned: metrics.returned,
  };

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

  const handleCopy = (item: ItemReport) => {
    onCopyContact(item.contact);
    setCopiedId(item.id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === item.id ? null : current));
    }, 1800);
  };

  const statCards: {
    id: FilterTab;
    label: string;
    helper: string;
    value: number;
    testId: string;
    valueClass: string;
  }[] = [
    {
      id: 'all',
      label: 'Total Reports',
      helper: 'All logged items',
      value: metrics.total,
      testId: 'metric-total',
      valueClass: 'text-slate-950',
    },
    {
      id: 'lost',
      label: 'Lost Items',
      helper: 'Awaiting recovery',
      value: metrics.lostOpen,
      testId: 'metric-lost',
      valueClass: 'text-red-700',
    },
    {
      id: 'found',
      label: 'Found Items',
      helper: 'Ready for pickup',
      value: metrics.foundOpen,
      testId: 'metric-found',
      valueClass: 'text-emerald-700',
    },
    {
      id: 'returned',
      label: 'Returned Items',
      helper: 'Reunited with owners',
      value: metrics.returned,
      testId: 'metric-returned',
      valueClass: 'text-slate-600',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Masthead */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-[2.25rem] font-bold tracking-[-0.025em] text-slate-950 text-balance leading-tight">
            Lost &amp; Found Board
          </h1>
          <p className="mt-2.5 text-[15px] text-slate-600 leading-relaxed">
            Report lost or found belongings, search active listings, and mark items as
            returned once claimed by their owner.
          </p>
        </div>
        {!loading && metrics.total > 0 && (
          <p className="text-xs font-medium text-slate-500 tabular-nums lg:pb-1">
            {openTotal} active {openTotal === 1 ? 'listing' : 'listings'}
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            {metrics.returned} {metrics.returned === 1 ? 'item' : 'items'} returned
          </p>
        )}
      </section>

      {/* Interactive Dashboard Statistics Strip */}
      <section
        aria-label="Dashboard statistics"
        className="bg-slate-200/80 border border-slate-200/90 rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px shadow-2xs"
      >
        {statCards.map((stat) => {
          const isSelected = activeTab === stat.id;
          return (
            <button
              key={stat.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectTab(stat.id)}
              className={`relative text-left p-5 transition-colors duration-150 focus-visible:z-10 ${
                isSelected
                  ? 'bg-slate-50/90'
                  : 'bg-white hover:bg-slate-50/60'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-0.5 transition-opacity duration-150 ${
                  isSelected ? 'bg-indigo-600 opacity-100' : 'opacity-0'
                }`}
              />
              <span className="block text-xs font-medium text-slate-500">
                {stat.label}
              </span>
              <span
                data-testid={stat.testId}
                className={`mt-2 block font-display text-3xl font-bold tracking-tight tabular-nums ${stat.valueClass}`}
              >
                {stat.value}
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                {stat.helper}
              </span>
            </button>
          );
        })}
      </section>

      {/* Search, Filter & View Controls */}
      <section aria-label="Search and filter items" className="space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex items-center p-1 bg-slate-200/65 rounded-xl self-start overflow-x-auto max-w-full"
          >
            {FILTER_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-950 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      active ? 'text-indigo-600 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {tabCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-2xl lg:justify-end">
            <div className="relative flex-1 min-w-[200px]">
              <label htmlFor="items-search" className="sr-only">
                Search items
              </label>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="items-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items, locations, or categories..."
                className="w-full h-10 pl-10 pr-9 text-sm bg-white border border-slate-200/90 rounded-xl text-slate-900 placeholder:text-slate-400 shadow-2xs transition-colors duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <label htmlFor="category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="category-filter"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 px-3 text-sm bg-white border border-slate-200/90 rounded-xl text-slate-700 shadow-2xs transition-colors duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none flex-1 sm:flex-none"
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
                className="h-10 px-3 text-sm bg-white border border-slate-200/90 rounded-xl text-slate-700 shadow-2xs transition-colors duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none flex-1 sm:flex-none"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Name A–Z</option>
              </select>

              <div
                role="group"
                aria-label="Switch layout"
                className="hidden sm:inline-flex items-center p-1 bg-slate-200/65 rounded-xl shrink-0"
              >
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={layout === 'grid'}
                  onClick={() => setLayout('grid')}
                  className={`p-1.5 rounded-lg transition-colors duration-150 ${
                    layout === 'grid'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={layout === 'list'}
                  onClick={() => setLayout('list')}
                  className={`p-1.5 rounded-lg transition-colors duration-150 ${
                    layout === 'list'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <List className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5">
          <span className="tabular-nums">
            Showing {visibleItems.length} of {items.length}{' '}
            {items.length === 1 ? 'report' : 'reports'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-indigo-600 hover:text-indigo-700 font-medium transition-colors"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-4"
        >
          <p className="text-sm text-red-800">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-3.5 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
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
              className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-4 w-16 bg-slate-200 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
              </div>
              <div className="h-5 w-4/5 bg-slate-200 rounded" />
              <div className="space-y-2">
                <div className="h-3.5 w-full bg-slate-100 rounded" />
                <div className="h-3.5 w-2/3 bg-slate-100 rounded" />
              </div>
              <div className="pt-3.5 border-t border-slate-100 flex justify-between">
                <div className="flex gap-2">
                  <div className="h-8 w-16 bg-slate-100 rounded-lg" />
                  <div className="h-8 w-16 bg-slate-100 rounded-lg" />
                </div>
                <div className="h-8 w-28 bg-slate-100 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && visibleItems.length === 0 && (
        <div className="bg-white border border-slate-200/90 rounded-2xl py-16 px-6 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 inline-flex items-center justify-center mb-4">
            <Search className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-lg font-semibold text-slate-950">
            {hasFilters ? 'No matching items found' : 'No reports yet'}
          </p>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            {hasFilters
              ? 'Try another search keyword or clear your active filters to see all listings.'
              : 'Report a lost or found item to help reunite belongings with their owners.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenNewReport}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors"
              >
                Report First Item
              </button>
            )}
          </div>
        </div>
      )}

      {/* Populated Grid View */}
      {!loading && visibleItems.length > 0 && layout === 'grid' && (
        <section
          aria-label="Reported items"
          data-testid="reports-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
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
            const ContactIcon = isPhoneLike(item.contact) ? Phone : Mail;
            const isDeleting = confirmDeleteId === item.id;
            const isCopied = copiedId === item.id;

            return (
              <article
                key={item.id}
                className={`bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between gap-5 transition-all duration-150 ${
                  isReturned
                    ? 'bg-slate-50/50 border-slate-200/75'
                    : 'hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/[0.04]'
                }`}
              >
                <div className="space-y-3.5">
                  {/* Top unboxed metadata row */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${statusColor}`}
                    >
                      <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{statusText}</span>
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-500 min-w-0">
                      <span className="truncate">{item.category}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="tabular-nums whitespace-nowrap shrink-0">
                        {formatDisplayDate(item.dateReported)}
                      </span>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h2
                      className={`font-display text-[1.125rem] font-semibold tracking-tight leading-snug ${
                        isReturned ? 'text-slate-700' : 'text-slate-950'
                      }`}
                    >
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Location & Contact details */}
                  <dl className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <dt className="sr-only">Location</dt>
                      <MapPin
                        className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <dd className="text-slate-700 font-medium leading-snug">
                        {item.location}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <dt className="sr-only">Contact</dt>
                        <ContactIcon
                          className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <dd className="text-slate-600 break-all leading-snug">
                          {item.contact}
                        </dd>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        aria-label={`Copy contact for ${item.title}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-indigo-700 hover:bg-indigo-50/70 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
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
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `delete-${item.id}`}
                          onClick={() => handleDeleteConfirm(item.id)}
                          aria-label={`Confirm delete ${item.title}`}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors"
                        >
                          {busyId === `delete-${item.id}` ? 'Deleting...' : 'Confirm'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          aria-label={`Edit ${item.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>

                      {!isReturned ? (
                        <button
                          type="button"
                          disabled={busyId === `return-${item.id}`}
                          onClick={() => handleReturnClick(item.id)}
                          aria-label={`Mark ${item.title} as returned`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100 border border-indigo-200/70 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {busyId === `return-${item.id}`
                              ? 'Updating...'
                              : 'Mark Returned'}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {item.returnedAt
                            ? `Returned ${formatDisplayDate(item.returnedAt)}`
                            : 'Returned'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Populated Compact List View */}
      {!loading && visibleItems.length > 0 && layout === 'list' && (
        <section
          aria-label="Reported items"
          data-testid="reports-list"
          className="bg-white border border-slate-200/90 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-2xs"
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
            const ContactIcon = isPhoneLike(item.contact) ? Phone : Mail;
            const isDeleting = confirmDeleteId === item.id;
            const isCopied = copiedId === item.id;

            return (
              <article
                key={item.id}
                className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors duration-150 ${
                  isReturned ? 'bg-slate-50/45' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${statusColor}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{statusText}</span>
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-500">{item.category}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatDisplayDate(item.dateReported)}
                    </span>
                  </div>

                  <h2
                    className={`font-display text-base font-semibold tracking-tight ${
                      isReturned ? 'text-slate-700' : 'text-slate-950'
                    }`}
                  >
                    {item.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-700">
                        {item.location}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ContactIcon
                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item.contact}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        aria-label={`Copy contact for ${item.title}`}
                        className="ml-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:text-indigo-700 hover:bg-indigo-50/70 rounded transition-colors"
                      >
                        {isCopied ? (
                          <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                      </button>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isDeleting ? (
                    <>
                      <span className="text-xs font-medium text-red-800 mr-1">
                        Delete?
                      </span>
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
                    </>
                  ) : (
                    <>
                      {!isReturned && (
                        <button
                          type="button"
                          disabled={busyId === `return-${item.id}`}
                          onClick={() => handleReturnClick(item.id)}
                          aria-label={`Mark ${item.title} as returned`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100 border border-indigo-200/70 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {busyId === `return-${item.id}`
                              ? 'Updating...'
                              : 'Mark Returned'}
                          </span>
                        </button>
                      )}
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
                    </>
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
