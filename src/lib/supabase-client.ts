import {
  ITEM_CATEGORIES,
  type CreateReportInput,
  type ItemCategory,
  type ItemReport,
  type ReportMetrics,
  type UpdateReportInput,
} from '../types/findit';
import {
  computeReportMetrics,
  filterReports,
  validatePartialReportUpdate,
  validateReportInput,
} from '../utils/reports';

export const DEFAULT_PUBLIC_SUPABASE_URL =
  'https://yqrhumxjrjbypwhlwugm.supabase.co';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

interface SupabaseItemRow {
  id: string | number;
  type: 'lost' | 'found';
  title: string;
  category: string;
  location: string;
  description: string | null;
  contact: string;
  date_reported: string;
  status: 'open' | 'returned';
  created_at: string;
  updated_at?: string | null;
  returned_at?: string | null;
}

export class BrowserSupabaseError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;
  tableMissing?: boolean;

  constructor(
    message: string,
    status: number,
    options?: {
      fieldErrors?: Record<string, string>;
      tableMissing?: boolean;
    },
  ) {
    super(message);
    this.name = 'BrowserSupabaseError';
    this.status = status;
    this.fieldErrors = options?.fieldErrors;
    this.tableMissing = options?.tableMissing;
  }
}

export function normalizePublicSupabaseUrl(raw?: string): string | null {
  const candidate = (raw ?? '').trim().replace(/\/+$/, '');
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.endsWith('.supabase.co')) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Guard against accidentally bundling a privileged Supabase secret / service_role
 * key into client-side Vite environment variables.
 */
export function isLikelyPrivilegedSupabaseKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('sb_secret_')) return true;

  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(
        normalized.length + ((4 - (normalized.length % 4)) % 4),
        '=',
      );
      const decoded =
        typeof atob === 'function'
          ? atob(padded)
          : Buffer.from(padded, 'base64').toString('utf8');
      const payload = JSON.parse(decoded) as { role?: string };
      if (payload.role === 'service_role') return true;
    } catch {
      // Not a decodable JWT; allow standard publishable keys
    }
  }
  return false;
}

function mapRow(row: SupabaseItemRow): ItemReport {
  const category = ITEM_CATEGORIES.includes(row.category as ItemCategory)
    ? (row.category as ItemCategory)
    : 'Other';
  const createdAt = row.created_at || new Date().toISOString();
  const updatedAt = row.updated_at || createdAt;
  return {
    id: String(row.id),
    type: row.type === 'found' ? 'found' : 'lost',
    title: row.title,
    category,
    location: row.location,
    description: row.description ?? '',
    contact: row.contact,
    dateReported: String(row.date_reported).slice(0, 10),
    status: row.status === 'returned' ? 'returned' : 'open',
    createdAt,
    updatedAt,
    returnedAt: row.returned_at ?? undefined,
  };
}

function isMissingTableResponse(status: number, body: string): boolean {
  if (status !== 404 && status !== 400) return false;
  try {
    const parsed = JSON.parse(body) as { code?: string };
    return parsed.code === 'PGRST205' || parsed.code === '42P01';
  } catch {
    return body.includes('PGRST205');
  }
}

export class BrowserSupabaseClient {
  private readonly baseUrl: string;
  private readonly anonKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(
    baseUrl: string,
    anonKey: string,
    fetchImpl: typeof fetch = (...args) => fetch(...args),
  ) {
    if (isLikelyPrivilegedSupabaseKey(anonKey)) {
      throw new BrowserSupabaseError(
        'Refusing to use a Supabase service_role or secret key in the browser. Use the public anon/publishable key instead.',
        400,
      );
    }
    this.baseUrl = baseUrl;
    this.anonKey = anonKey;
    this.fetchImpl = fetchImpl;
  }

  static fromEnv(
    env?: Record<string, string | undefined>,
    fetchImpl?: typeof fetch,
  ): BrowserSupabaseClient | null {
    const source =
      env ??
      ((import.meta as unknown as { env?: Record<string, string | undefined> })
        .env ?? {});
    const anonKey = (source.VITE_SUPABASE_ANON_KEY ?? '').trim();
    if (!anonKey || isLikelyPrivilegedSupabaseKey(anonKey)) {
      return null;
    }
    const url = normalizePublicSupabaseUrl(
      source.VITE_SUPABASE_URL || DEFAULT_PUBLIC_SUPABASE_URL,
    );
    if (!url) return null;
    return new BrowserSupabaseClient(url, anonKey, fetchImpl);
  }

  private async request<T>(
    pathWithQuery: string,
    init: RequestInit = {},
  ): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/rest/v1/${pathWithQuery}`,
        {
          ...init,
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${this.anonKey}`,
            Accept: 'application/json',
            ...(init.body ? { 'Content-Type': 'application/json' } : {}),
            ...init.headers,
          },
        },
      );
    } catch {
      throw new BrowserSupabaseError(
        'Unable to reach Supabase right now. Please try again.',
        503,
      );
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      if (isMissingTableResponse(response.status, text)) {
        throw new BrowserSupabaseError(
          'The items table has not been created in Supabase yet.',
          404,
          { tableMissing: true },
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new BrowserSupabaseError(
          'Permission denied by Supabase Row Level Security. Run supabase/schema.sql in your Supabase SQL Editor.',
          response.status,
        );
      }
      throw new BrowserSupabaseError(
        'Database request failed. Please try again.',
        response.status,
      );
    }

    if (response.status === 204) {
      return [] as unknown as T;
    }

    return (await response.json()) as T;
  }

  private async getById(id: string): Promise<ItemReport | null> {
    if (!SAFE_ID_PATTERN.test(id)) return null;
    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async list(search?: string): Promise<{
    items: ItemReport[];
    metrics: ReportMetrics;
  }> {
    const rows = await this.request<SupabaseItemRow[]>(
      'items?select=*&order=created_at.desc&limit=200',
    );
    const all = rows.map(mapRow);
    const items = search?.trim()
      ? filterReports(all, { search: search.trim() })
      : all;
    return {
      items,
      metrics: computeReportMetrics(all),
    };
  }

  async create(input: CreateReportInput): Promise<{ item: ItemReport }> {
    const validation = validateReportInput(input);
    if (!validation.ok || !validation.data) {
      throw new BrowserSupabaseError(
        'Please check the required fields and try again.',
        400,
        { fieldErrors: validation.errors },
      );
    }

    const rows = await this.request<SupabaseItemRow[]>('items', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        type: validation.data.type,
        title: validation.data.title,
        category: validation.data.category,
        location: validation.data.location,
        description: validation.data.description ?? '',
        contact: validation.data.contact,
        date_reported: validation.data.dateReported,
        status: 'open',
      }),
    });

    if (!rows[0]) {
      throw new BrowserSupabaseError('Unable to save report right now.', 500);
    }

    return { item: mapRow(rows[0]) };
  }

  async update(
    id: string,
    patch: UpdateReportInput,
  ): Promise<{ item: ItemReport }> {
    if (!SAFE_ID_PATTERN.test(id)) {
      throw new BrowserSupabaseError('Report not found.', 404);
    }
    const validation = validatePartialReportUpdate(patch);
    if (!validation.ok || !validation.data) {
      throw new BrowserSupabaseError('Please check the highlighted fields.', 400, {
        fieldErrors: validation.errors,
      });
    }

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (validation.data.type !== undefined) payload.type = validation.data.type;
    if (validation.data.title !== undefined) payload.title = validation.data.title;
    if (validation.data.category !== undefined)
      payload.category = validation.data.category;
    if (validation.data.location !== undefined)
      payload.location = validation.data.location;
    if (validation.data.description !== undefined)
      payload.description = validation.data.description;
    if (validation.data.contact !== undefined)
      payload.contact = validation.data.contact;
    if (validation.data.dateReported !== undefined)
      payload.date_reported = validation.data.dateReported;

    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      },
    );

    if (rows[0]) return { item: mapRow(rows[0]) };
    if (await this.getById(id)) {
      throw new BrowserSupabaseError(
        'Update blocked by Supabase Row Level Security. Run the updated policies in supabase/schema.sql.',
        403,
      );
    }
    throw new BrowserSupabaseError('Report not found.', 404);
  }

  async markReturned(id: string): Promise<{ item: ItemReport }> {
    if (!SAFE_ID_PATTERN.test(id)) {
      throw new BrowserSupabaseError('Report not found.', 404);
    }
    const now = new Date().toISOString();
    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status: 'returned',
          returned_at: now,
          updated_at: now,
        }),
      },
    );

    if (rows[0]) return { item: mapRow(rows[0]) };
    if (await this.getById(id)) {
      throw new BrowserSupabaseError(
        'Status update blocked by Supabase Row Level Security. Run the updated policies in supabase/schema.sql.',
        403,
      );
    }
    throw new BrowserSupabaseError('Report not found.', 404);
  }

  async remove(id: string): Promise<{ deletedId: string }> {
    if (!SAFE_ID_PATTERN.test(id)) {
      throw new BrowserSupabaseError('Report not found.', 404);
    }
    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' },
      },
    );

    if (rows[0]) return { deletedId: String(rows[0].id) };
    if (await this.getById(id)) {
      throw new BrowserSupabaseError(
        'Delete blocked by Supabase Row Level Security. Run the updated policies in supabase/schema.sql.',
        403,
      );
    }
    throw new BrowserSupabaseError('Report not found.', 404);
  }
}
