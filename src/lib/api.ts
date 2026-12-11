import type {
  CreateReportInput,
  ItemReport,
  ReportMetrics,
  UpdateReportInput,
} from '../types/findit';
import { LocalItemsStore, LocalStoreError } from './local-store';
import {
  BrowserSupabaseClient,
  BrowserSupabaseError,
} from './supabase-client';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const directSupabase = BrowserSupabaseClient.fromEnv();
const localStore = new LocalItemsStore();

function isStaticGitHubPagesHost(): boolean {
  if (directSupabase) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host === 'github.io';
}

let useBrowserStore = isStaticGitHubPagesHost();

class StaticHostFallbackSignal extends Error {
  constructor() {
    super('Static host fallback');
    this.name = 'StaticHostFallbackSignal';
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch {
    useBrowserStore = true;
    throw new StaticHostFallbackSignal();
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');

  // On static hosts without a local Express server, switch cleanly to browser storage.
  if (
    !isJson &&
    (response.status === 404 ||
      response.status === 405 ||
      response.status === 501 ||
      response.ok)
  ) {
    useBrowserStore = true;
    throw new StaticHostFallbackSignal();
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    fieldErrors?: Record<string, string>;
  };

  if (!response.ok) {
    throw new ApiError(
      data.error ?? `Request failed with status ${response.status}`,
      response.status,
      data.fieldErrors,
    );
  }

  return data as T;
}

function runLocal<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof LocalStoreError) {
      throw new ApiError(err.message, err.status, err.fieldErrors);
    }
    throw err;
  }
}

async function runDirectSupabase<T>(
  supabaseFn: (client: BrowserSupabaseClient) => Promise<T>,
  fallbackFn: () => T,
): Promise<T> {
  if (!directSupabase) {
    return runLocal(fallbackFn);
  }
  try {
    return await supabaseFn(directSupabase);
  } catch (err) {
    if (err instanceof BrowserSupabaseError) {
      if (err.tableMissing) {
        return runLocal(fallbackFn);
      }
      throw new ApiError(err.message, err.status, err.fieldErrors);
    }
    throw err;
  }
}

export async function fetchItems(search?: string): Promise<{
  items: ItemReport[];
  metrics: ReportMetrics;
}> {
  if (directSupabase) {
    return runDirectSupabase(
      (client) => client.list(search),
      () => localStore.list(search),
    );
  }
  if (useBrowserStore) {
    return runLocal(() => localStore.list(search));
  }
  const query = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : '';
  try {
    return await requestJson(`/api/items${query}`);
  } catch (err) {
    if (err instanceof StaticHostFallbackSignal) {
      return runLocal(() => localStore.list(search));
    }
    throw err;
  }
}

export async function createItem(
  input: CreateReportInput,
): Promise<{ item: ItemReport }> {
  if (directSupabase) {
    return runDirectSupabase(
      (client) => client.create(input),
      () => localStore.create(input),
    );
  }
  if (useBrowserStore) {
    return runLocal(() => localStore.create(input));
  }
  try {
    return await requestJson('/api/items', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  } catch (err) {
    if (err instanceof StaticHostFallbackSignal) {
      return runLocal(() => localStore.create(input));
    }
    throw err;
  }
}

export async function updateItem(
  id: string,
  patch: UpdateReportInput,
): Promise<{ item: ItemReport }> {
  if (directSupabase) {
    return runDirectSupabase(
      (client) => client.update(id, patch),
      () => localStore.update(id, patch),
    );
  }
  if (useBrowserStore) {
    return runLocal(() => localStore.update(id, patch));
  }
  try {
    return await requestJson(`/api/items/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  } catch (err) {
    if (err instanceof StaticHostFallbackSignal) {
      return runLocal(() => localStore.update(id, patch));
    }
    throw err;
  }
}

export async function markItemReturned(
  id: string,
): Promise<{ item: ItemReport }> {
  if (directSupabase) {
    return runDirectSupabase(
      (client) => client.markReturned(id),
      () => localStore.markReturned(id),
    );
  }
  if (useBrowserStore) {
    return runLocal(() => localStore.markReturned(id));
  }
  try {
    return await requestJson(`/api/items/${encodeURIComponent(id)}/return`, {
      method: 'PATCH',
    });
  } catch (err) {
    if (err instanceof StaticHostFallbackSignal) {
      return runLocal(() => localStore.markReturned(id));
    }
    throw err;
  }
}

export async function deleteItem(id: string): Promise<{ deletedId: string }> {
  if (directSupabase) {
    return runDirectSupabase(
      (client) => client.remove(id),
      () => localStore.remove(id),
    );
  }
  if (useBrowserStore) {
    return runLocal(() => localStore.remove(id));
  }
  try {
    return await requestJson(`/api/items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (err instanceof StaticHostFallbackSignal) {
      return runLocal(() => localStore.remove(id));
    }
    throw err;
  }
}
