import { Plus } from 'lucide-react';
import type { ReportFilterOptions } from '../types/findit';

export type FilterTab = NonNullable<ReportFilterOptions['filterTab']>;

interface HeaderProps {
  activeTab: FilterTab;
  onSelectTab: (tab: FilterTab) => void;
  onOpenNewReport: () => void;
}

const NAV_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All Items' },
  { id: 'lost', label: 'Lost' },
  { id: 'found', label: 'Found' },
  { id: 'returned', label: 'Returned' },
];

export function Header({
  activeTab,
  onSelectTab,
  onOpenNewReport,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark + wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('all')}
          className="inline-flex items-center gap-2.5 font-display text-[1.35rem] font-bold tracking-tight text-slate-950 hover:text-indigo-600 transition-colors duration-150 whitespace-nowrap shrink-0"
        >
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-lg bg-indigo-600 text-white inline-flex items-center justify-center shadow-xs shadow-indigo-600/25"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <circle
                cx="9"
                cy="9"
                r="5.25"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M13 13L16.5 16.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="9" cy="9" r="1.5" fill="currentColor" />
            </svg>
          </span>
          <span>FindIt</span>
        </button>

        {/* Zone 2: 4 concise single-line filter nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(tab.id)}
                className={`py-5 text-sm border-b-2 transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-indigo-600 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-600 font-medium hover:text-slate-950 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenNewReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] rounded-xl shadow-xs shadow-indigo-600/20 transition-all duration-150 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Report Item</span>
          </button>
        </div>
      </div>

      {/* Compact single-row mobile navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-slate-100 px-4 overflow-x-auto"
      >
        <div className="flex items-center gap-5 min-w-max">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(tab.id)}
                className={`py-2.5 text-sm border-b-2 transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-indigo-600 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-600 font-medium'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
