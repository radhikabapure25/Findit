import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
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

const DEFAULT_DATE = '2026-12-10';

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
  const [dateReported, setDateReported] = useState(DEFAULT_DATE);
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
      setDateReported(DEFAULT_DATE);
      setContact('');
      setDescription('');
    }
    setFieldErrors({});
    setSubmitError(null);
  }, [open, editingItem]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            id="report-form-title"
            className="font-display text-xl font-bold text-slate-900"
          >
            {editingItem ? 'Edit Report' : 'Report Lost or Found Item'}
          </h2>
          <button
            type="button"
            aria-label="Close form"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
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
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setType(option)}
                    className={`px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {option === 'lost' ? 'Lost Item' : 'Found Item'}
                  </button>
                );
              })}
            </div>
            {fieldErrors.type && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.type}</p>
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
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.title}</p>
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.category}</p>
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
              />
              {fieldErrors.dateReported && (
                <p className="mt-1 text-xs text-red-700">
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
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
            />
            {fieldErrors.location && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.location}</p>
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
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
            />
            {fieldErrors.contact && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.contact}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="item-description"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Description{' '}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="item-description"
              rows={3}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Colour, brand, or identifying details"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.description}</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors"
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
