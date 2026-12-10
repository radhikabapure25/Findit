import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, PackageCheck, X } from 'lucide-react';
import {
  ITEM_CATEGORIES,
  type CreateReportInput,
  type ItemCategory,
  type ItemReport,
  type ReportType,
} from '../types/findit';
import { validateReportInput } from '../utils/reports';
import { ApiError } from '../lib/api';

interface ReportFormModalProps {
  open: boolean;
  editingItem: ItemReport | null;
  onClose: () => void;
  onSubmit: (input: CreateReportInput) => Promise<void>;
}

function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReportFormModal({
  open,
  editingItem,
  onClose,
  onSubmit,
}: ReportFormModalProps) {
  const [type, setType] = useState<ReportType>('lost');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [location, setLocation] = useState('');
  const [dateReported, setDateReported] = useState(getTodayYmd);
  const [contact, setContact] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setType(editingItem.type);
      setTitle(editingItem.title);
      setCategory(editingItem.category);
      setLocation(editingItem.location);
      setDateReported(editingItem.dateReported);
      setContact(editingItem.contact);
      setDescription(editingItem.description);
    } else {
      setType('lost');
      setTitle('');
      setCategory('Electronics');
      setLocation('');
      setDateReported(getTodayYmd());
      setContact('');
      setDescription('');
    }
    setFieldErrors({});
    setSubmitError(null);
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateReportInput({
      type,
      title,
      category,
      location,
      dateReported,
      contact,
      description,
    });

    if (!validation.ok || !validation.data) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit(validation.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save report.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputBaseClass =
    'w-full h-10 px-3.5 text-sm bg-white border border-slate-200/90 rounded-xl text-slate-900 placeholder:text-slate-400 shadow-2xs transition-colors duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[3px]"
    >
      <div className="animate-modal-enter bg-white border border-slate-200/90 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl shadow-slate-950/15">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100">
          <div>
            <h2
              id="report-form-title"
              className="font-display text-xl font-bold tracking-tight text-slate-950"
            >
              {editingItem ? 'Edit Report' : 'Report Lost or Found Item'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {editingItem
                ? 'Update the listing details below and save your changes.'
                : 'Share clear details so owners and finders can connect quickly.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close form"
            onClick={onClose}
            className="p-2 -mr-1 -mt-1 text-slate-400 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl"
            >
              {submitError}
            </div>
          )}

          <fieldset>
            <legend className="text-sm font-medium text-slate-800 mb-2">
              Report Type
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {(['lost', 'found'] as const).map((option) => {
                const selected = type === option;
                const isLostOption = option === 'lost';
                const Icon = isLostOption ? AlertCircle : PackageCheck;
                const activeClasses = isLostOption
                  ? 'border-red-500/80 bg-red-50/70 text-red-900'
                  : 'border-emerald-600/80 bg-emerald-50/70 text-emerald-900';

                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setType(option)}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border transition-all duration-150 ${
                      selected
                        ? activeClasses
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        selected
                          ? isLostOption
                            ? 'text-red-600'
                            : 'text-emerald-600'
                          : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{isLostOption ? 'Lost Item' : 'Found Item'}</span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.type && (
              <p className="mt-1.5 text-xs text-red-700">{fieldErrors.type}</p>
            )}
          </fieldset>

          <div>
            <label
              htmlFor="item-title"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Item Name
            </label>
            <input
              id="item-title"
              type="text"
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Black Casio Calculator or Student ID Card"
              className={inputBaseClass}
            />
            {fieldErrors.title && (
              <p className="mt-1.5 text-xs text-red-700">{fieldErrors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="item-category"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Category
              </label>
              <select
                id="item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className={inputBaseClass}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1.5 text-xs text-red-700">
                  {fieldErrors.category}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="item-date"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                {type === 'lost' ? 'Date Lost' : 'Date Found'}
              </label>
              <input
                id="item-date"
                type="date"
                value={dateReported}
                onChange={(e) => setDateReported(e.target.value)}
                className={`${inputBaseClass} tabular-nums`}
              />
              {fieldErrors.dateReported && (
                <p className="mt-1.5 text-xs text-red-700">
                  {fieldErrors.dateReported}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="item-location"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Location
            </label>
            <input
              id="item-location"
              type="text"
              maxLength={80}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Central Library 2nd Floor or Room 204"
              className={inputBaseClass}
            />
            {fieldErrors.location && (
              <p className="mt-1.5 text-xs text-red-700">
                {fieldErrors.location}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="item-contact"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Contact Details
            </label>
            <input
              id="item-contact"
              type="text"
              maxLength={80}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone number or email address"
              className={inputBaseClass}
            />
            {fieldErrors.contact && (
              <p className="mt-1.5 text-xs text-red-700">
                {fieldErrors.contact}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="item-description"
                className="block text-sm font-medium text-slate-800"
              >
                Description{' '}
                <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <span className="text-xs text-slate-400 tabular-nums">
                {description.length}/300
              </span>
            </div>
            <textarea
              id="item-description"
              rows={3}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Colour, brand, or identifying details"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200/90 rounded-xl text-slate-900 placeholder:text-slate-400 shadow-2xs transition-colors duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
            />
            {fieldErrors.description && (
              <p className="mt-1.5 text-xs text-red-700">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60 rounded-xl shadow-xs shadow-indigo-600/20 transition-all duration-150"
            >
              {submitting
                ? 'Saving...'
                : editingItem
                  ? 'Save Changes'
                  : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
