import { createSeedItems } from '../data/seed-items';
import type {
  CreateReportInput,
  ItemReport,
  ReportMetrics,
  UpdateReportInput,
} from '../types/findit';
import {
  computeReportMetrics,
  filterReports,
  validatePartialReportUpdate,
  validateReportInput,
} from '../utils/reports';

export const LOCAL_STORAGE_KEY = 'findit_reports_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class LocalStoreError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'LocalStoreError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function createId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `item_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class LocalItemsStore {
  private readonly storage: StorageLike | null;
  private memoryFallback: ItemReport[] | null = null;

  constructor(storage?: StorageLike | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
  }

  private readAll(): ItemReport[] {
    if (this.storage) {
      try {
        const raw = this.storage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            return parsed as ItemReport[];
          }
        }
      } catch {
        // Fall through to seed data if storage is unavailable or corrupted
      }
      const seeded = createSeedItems();
      this.writeAll(seeded);
      return seeded;
    }

    if (!this.memoryFallback) {
      this.memoryFallback = createSeedItems();
    }
    return this.memoryFallback.map((item) => ({ ...item }));
  }

  private writeAll(items: ItemReport[]): void {
    if (this.storage) {
      try {
        this.storage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
        return;
      } catch {
        // Fall back to in-memory copy if browser storage quota is exceeded
      }
    }
    this.memoryFallback = items.map((item) => ({ ...item }));
  }

  list(search?: string): { items: ItemReport[]; metrics: ReportMetrics } {
    const all = this.readAll();
    const filtered = search?.trim()
      ? filterReports(all, { search: search.trim() })
      : all;
    return {
      items: filtered.map((item) => ({ ...item })),
      metrics: computeReportMetrics(all),
    };
  }

  create(input: CreateReportInput): { item: ItemReport } {
    const validation = validateReportInput(input);
    if (!validation.ok || !validation.data) {
      throw new LocalStoreError(
        'Please fix the highlighted fields.',
        400,
        validation.errors,
      );
    }

    const now = new Date().toISOString();
    const item: ItemReport = {
      id: createId(),
      type: validation.data.type,
      title: validation.data.title,
      category: validation.data.category,
      location: validation.data.location,
      description: validation.data.description ?? '',
      contact: validation.data.contact,
      dateReported: validation.data.dateReported,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };

    const all = this.readAll();
    all.unshift(item);
    this.writeAll(all);
    return { item: { ...item } };
  }

  update(id: string, patch: UpdateReportInput): { item: ItemReport } {
    const validation = validatePartialReportUpdate(patch);
    if (!validation.ok || !validation.data) {
      throw new LocalStoreError(
        'Please fix the highlighted fields.',
        400,
        validation.errors,
      );
    }

    const all = this.readAll();
    const idx = all.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new LocalStoreError('Item report not found.', 404);
    }

    const updated: ItemReport = {
      ...all[idx],
      ...validation.data,
      updatedAt: new Date().toISOString(),
    };
    all[idx] = updated;
    this.writeAll(all);
    return { item: { ...updated } };
  }

  markReturned(id: string): { item: ItemReport } {
    const all = this.readAll();
    const idx = all.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new LocalStoreError('Item report not found.', 404);
    }

    const now = new Date().toISOString();
    const updated: ItemReport = {
      ...all[idx],
      status: 'returned',
      returnedAt: now,
      updatedAt: now,
    };
    all[idx] = updated;
    this.writeAll(all);
    return { item: { ...updated } };
  }

  remove(id: string): { deletedId: string } {
    const all = this.readAll();
    const idx = all.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new LocalStoreError('Item report not found.', 404);
    }
    all.splice(idx, 1);
    this.writeAll(all);
    return { deletedId: id };
  }
}
