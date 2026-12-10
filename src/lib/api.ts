import type {
  CreateReportInput,
  ItemReport,
  ReportMetrics,
  UpdateReportInput,
} from '../types/findit';
import { LocalItemsStore, LocalStoreError } from './local-store';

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

const configuredBase = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_BASE_URL ?? ''
)
  .trim()
  .replace(/\/+$/, '');

const localStore = new LocalItemsStore();

function isStaticGitHubPagesHost(): boolean {
  if (configuredBase) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host === 'github.io';
}

let useBrowserStore = isStaticGitHubPagesHost();

function apiUrl(path: string): string {
  return configuredBase ? `${configuredBase}${path}` : path;
}

class StaticHostFallbackSignal extends Error {
  constructor() {
    super('Static host fallback');
    this.name = 'StaticHostFallbackSignal';
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch {
    if (!configuredBase) {
      useBrowserStore = true;
      throw new StaticHostFallbackSignal();
    }
    throw new ApiError(
      'Unable to connect to the server. Please try again.',
      503,
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');

  // On static hosts (such as GitHub Pages or custom-domain static builds),
  // /api/* returns HTML or 404/405 without JSON. Switch cleanly to browser storage.
  if (
    !configuredBase &&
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

export async function fetchItems(search?: string): Promise<{
  items: ItemReport[];
  metrics: ReportMetrics;
}> {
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
