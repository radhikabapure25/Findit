import type {
  CreateReportInput,
  ItemReport,
  ReportMetrics,
  UpdateReportInput,
} from '../types/findit';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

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

export async function fetchItems(search?: string): Promise<{
  items: ItemReport[];
  metrics: ReportMetrics;
}> {
  const query = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : '';
  return requestJson(`/api/items${query}`);
}

export async function createItem(
  input: CreateReportInput,
): Promise<{ item: ItemReport }> {
  return requestJson('/api/items', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateItem(
  id: string,
  patch: UpdateReportInput,
): Promise<{ item: ItemReport }> {
  return requestJson(`/api/items/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function markItemReturned(
  id: string,
): Promise<{ item: ItemReport }> {
  return requestJson(`/api/items/${encodeURIComponent(id)}/return`, {
    method: 'PATCH',
  });
}

export async function deleteItem(id: string): Promise<{ deletedId: string }> {
  return requestJson(`/api/items/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
