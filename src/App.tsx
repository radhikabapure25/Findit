import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  CreateReportInput,
  ItemReport,
  ReportMetrics,
} from './types/findit';
import {
  createItem,
  deleteItem,
  fetchItems,
  markItemReturned,
  updateItem,
} from './lib/api';
import { Header, type FilterTab } from './components/Header';
import { ReportsView } from './components/ReportsView';
import { ReportFormModal } from './components/ReportFormModal';

const EMPTY_METRICS: ReportMetrics = {
  total: 0,
  lostOpen: 0,
  foundOpen: 0,
  returned: 0,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [items, setItems] = useState<ItemReport[]>([]);
  const [metrics, setMetrics] = useState<ReportMetrics>(EMPTY_METRICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemReport | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchItems();
      setItems(data.items);
      setMetrics(data.metrics);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load reports right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  const handleOpenNewReport = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: ItemReport) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleSaveReport = async (input: CreateReportInput) => {
    if (editingItem) {
      await updateItem(editingItem.id, input);
      await loadItems();
      showToast('Item report updated.');
    } else {
      await createItem(input);
      await loadItems();
      setActiveTab('all');
      showToast('Item report published.');
    }
  };

  const handleMarkReturned = async (id: string) => {
    try {
      await markItemReturned(id);
      await loadItems();
      showToast('Marked as returned.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteItem(id);
      await loadItems();
      showToast('Item report removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete report.');
    }
  };

  const handleCopyContact = useCallback(
    (contact: string) => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(contact).catch(() => {
          // Clipboard write may be restricted in non-HTTPS contexts
        });
      }
      showToast('Contact details copied.');
    },
    [showToast],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenNewReport={handleOpenNewReport}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20 sm:pt-10">
        <ReportsView
          items={items}
          metrics={metrics}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          loading={loading}
          error={error}
          onRetry={loadItems}
          onEdit={handleOpenEdit}
          onMarkReturned={handleMarkReturned}
          onDelete={handleDelete}
          onOpenNewReport={handleOpenNewReport}
          onCopyContact={handleCopyContact}
        />
      </main>

      <footer className="border-t border-slate-200/80 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>FindIt — Lost &amp; Found Management System</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="hover:text-slate-900 transition-colors"
            >
              All Items
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lost')}
              className="hover:text-slate-900 transition-colors"
            >
              Lost
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('found')}
              className="hover:text-slate-900 transition-colors"
            >
              Found
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('returned')}
              className="hover:text-slate-900 transition-colors"
            >
              Returned
            </button>
          </div>
        </div>
      </footer>

      <ReportFormModal
        open={formOpen}
        editingItem={editingItem}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSaveReport}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-enter fixed bottom-5 right-5 z-50 max-w-sm bg-slate-950 text-white text-sm px-4 py-3 rounded-xl shadow-lg shadow-slate-950/20 flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2
              className="w-4 h-4 text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <span>{toast}</span>
          </span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white p-0.5 shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
