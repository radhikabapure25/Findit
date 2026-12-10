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
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('all')}
          className="font-display text-2xl font-bold tracking-tight text-indigo-600 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          FindIt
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
                className={`py-5 text-sm border-b-2 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-indigo-600 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 font-medium hover:text-slate-900 hover:border-slate-300'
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
                className={`py-2.5 text-sm border-b-2 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-indigo-600 text-slate-900 font-semibold'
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
