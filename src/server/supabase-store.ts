import {
  ITEM_CATEGORIES,
  type CreateReportInput,
  type ItemCategory,
  type ItemReport,
  type UpdateReportInput,
} from '../types/findit';

export const DEFAULT_SUPABASE_URL = 'https://yqrhumxjrjbypwhlwugm.supabase.co';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export interface SupabaseItemRow {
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

export function isValidSupabaseId(id: string): boolean {
  return SAFE_ID_PATTERN.test(id);
}

export function normalizeSupabaseUrl(raw?: string): string | null {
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

export function mapRowToItemReport(row: SupabaseItemRow): ItemReport {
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

export function buildSupabaseInsertPayload(
  input: CreateReportInput,
): Record<string, unknown> {
  return {
    type: input.type,
    title: input.title,
    category: input.category,
    location: input.location,
    description: input.description ?? '',
    contact: input.contact,
    date_reported: input.dateReported,
    status: 'open',
  };
}

export function buildSupabaseUpdatePayload(
  patch: UpdateReportInput,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.type !== undefined) payload.type = patch.type;
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.category !== undefined) payload.category = patch.category;
  if (patch.location !== undefined) payload.location = patch.location;
  if (patch.description !== undefined) payload.description = patch.description;
  if (patch.contact !== undefined) payload.contact = patch.contact;
  if (patch.dateReported !== undefined) payload.date_reported = patch.dateReported;
  return payload;
}

export class SupabaseTableMissingError extends Error {
  constructor() {
    super('Supabase table public.items has not been created yet.');
    this.name = 'SupabaseTableMissingError';
  }
}

export class SupabasePermissionError extends Error {
  constructor() {
    super(
      'Unable to modify this report due to Supabase access permissions. Use your service_role key or run the updated policies in supabase/schema.sql.',
    );
    this.name = 'SupabasePermissionError';
  }
}

export function isMissingTablePostgrestError(
  status: number,
  responseBody: string,
): boolean {
  if (status !== 404 && status !== 400) return false;
  try {
    const parsed = JSON.parse(responseBody) as { code?: string };
    return parsed.code === 'PGRST205' || parsed.code === '42P01';
  } catch {
    return responseBody.includes('PGRST205');
  }
}

export class SupabaseItemsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }

  static fromEnv(): SupabaseItemsClient | null {
    const url = normalizeSupabaseUrl(
      process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL,
    );
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.SUPABASE_ANON_KEY?.trim() ||
      '';
    if (!url || !key) {
      return null;
    }
    return new SupabaseItemsClient(url, key);
  }

  private async request<T>(
    pathWithQuery: string,
    init: RequestInit = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`${this.baseUrl}/rest/v1/${pathWithQuery}`, {
        ...init,
        signal: controller.signal,
        headers: {
          apikey: this.apiKey,
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...init.headers,
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        if (isMissingTablePostgrestError(response.status, detail)) {
          throw new SupabaseTableMissingError();
        }
        console.error(
          `Supabase REST error (${response.status}) on ${pathWithQuery}:`,
          detail,
        );
        throw new Error('Database request failed. Please try again later.');
      }

      if (response.status === 204) {
        return [] as unknown as T;
      }

      return (await response.json()) as T;
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof SupabaseTableMissingError) {
        throw error;
      }
      if (error instanceof Error && error.message.startsWith('Database request failed')) {
        throw error;
      }
      console.error(`Supabase network failure on ${pathWithQuery}:`, error);
      throw new Error('Unable to reach database service.', { cause: error });
    }
  }

  async listItems(): Promise<ItemReport[]> {
    const rows = await this.request<SupabaseItemRow[]>(
      'items?select=*&order=created_at.desc&limit=200',
    );
    return rows.map(mapRowToItemReport);
  }

  async getItemById(id: string): Promise<ItemReport | null> {
    if (!isValidSupabaseId(id)) return null;
    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
    );
    return rows[0] ? mapRowToItemReport(rows[0]) : null;
  }

  async createItem(input: CreateReportInput): Promise<ItemReport> {
    const rows = await this.request<SupabaseItemRow[]>('items', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(buildSupabaseInsertPayload(input)),
    });
    if (!rows[0]) {
      throw new Error('Database request failed. Please try again later.');
    }
    return mapRowToItemReport(rows[0]);
  }

  async updateItem(
    id: string,
    patch: UpdateReportInput,
  ): Promise<ItemReport | null> {
    if (!isValidSupabaseId(id)) return null;
    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(buildSupabaseUpdatePayload(patch)),
      },
    );
    if (rows[0]) return mapRowToItemReport(rows[0]);
    if (await this.getItemById(id)) {
      throw new SupabasePermissionError();
    }
    return null;
  }

  async markItemReturned(id: string): Promise<ItemReport | null> {
    if (!isValidSupabaseId(id)) return null;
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
    if (rows[0]) return mapRowToItemReport(rows[0]);
    if (await this.getItemById(id)) {
      throw new SupabasePermissionError();
    }
    return null;
  }

  async deleteItem(id: string): Promise<ItemReport | null> {
    if (!isValidSupabaseId(id)) return null;
    const rows = await this.request<SupabaseItemRow[]>(
      `items?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' },
      },
    );
    if (rows[0]) return mapRowToItemReport(rows[0]);
    if (await this.getItemById(id)) {
      throw new SupabasePermissionError();
    }
    return null;
  }
}
