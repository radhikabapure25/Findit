import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  CreateReportInput,
  ItemReport,
  UpdateReportInput,
  WebhookDelivery,
  WebhookEndpoint,
  WebhookEventType,
  WebhooksSnapshot,
} from '../types/findit';
import {
  IdempotencyLedger,
  generateWebhookSecret,
  maskWebhookSecret,
  signWebhookPayload,
  validateWebhookUrl,
  verifyWebhookSignature,
} from './webhooks';
import {
  SupabaseItemsClient,
  SupabaseTableMissingError,
} from './supabase-store';

interface StoredWebhook extends Omit<WebhookEndpoint, 'secretPreview'> {
  secret: string;
}

interface PersistedState {
  schemaVersion: number;
  items: ItemReport[];
  webhooks: StoredWebhook[];
  deliveries: WebhookDelivery[];
  processedDeliveryIds: string[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'findit-items-store.json');

function createSeedState(): PersistedState {
  const defaultSec =
    process.env.WEBHOOK_SIGNING_SECRET?.trim() || generateWebhookSecret();

  const items: ItemReport[] = [
    {
      id: 'item_101',
      type: 'found',
      title: 'Silver 14-inch Laptop',
      category: 'Electronics',
      location: 'Central Library, 2nd Floor North Desk',
      description:
        'Matte silver aluminum laptop left closed beside a black pen on the window table.',
      contact: 'library-desk@campus.edu',
      dateReported: '2026-12-10',
      status: 'open',
      createdAt: '2026-12-10T09:40:00.000Z',
      updatedAt: '2026-12-10T09:40:00.000Z',
    },
    {
      id: 'item_102',
      type: 'lost',
      title: 'Brown Leather Bifold Wallet',
      category: 'Wallets & IDs',
      location: 'West Courtyard Bench',
      description:
        'Stitched cognac brown leather wallet containing a student ID and transit pass.',
      contact: 'arjun.menon@campus.edu',
      dateReported: '2026-12-10',
      status: 'open',
      createdAt: '2026-12-10T08:15:00.000Z',
      updatedAt: '2026-12-10T08:15:00.000Z',
    },
    {
      id: 'item_103',
      type: 'found',
      title: 'Charcoal Over-Ear Wireless Headphones',
      category: 'Electronics',
      location: 'Computer Lab 3B',
      description:
        'Matte charcoal headphones inside a compact grey woven carrying case.',
      contact: 'lab-office@campus.edu',
      dateReported: '2026-12-09',
      status: 'open',
      createdAt: '2026-12-09T17:25:00.000Z',
      updatedAt: '2026-12-09T17:25:00.000Z',
    },
    {
      id: 'item_104',
      type: 'lost',
      title: 'MCA Data Structures Spiral Notebook',
      category: 'Books & Notes',
      location: 'Lecture Hall C, Row 4',
      description:
        'Graphite hardcover A5 notebook with handwritten exam notes and blue sticky tabs.',
      contact: '+91 98450 22190',
      dateReported: '2026-12-09',
      status: 'open',
      createdAt: '2026-12-09T13:05:00.000Z',
      updatedAt: '2026-12-09T13:05:00.000Z',
    },
    {
      id: 'item_105',
      type: 'found',
      title: 'Brass Keyring with Slate Strap',
      category: 'Keys',
      location: 'Main Cafeteria Counter',
      description:
        'Three brass house keys on a round ring attached to a dark grey woven fob.',
      contact: 'security-office@campus.edu',
      dateReported: '2026-12-08',
      status: 'returned',
      createdAt: '2026-12-08T15:30:00.000Z',
      updatedAt: '2026-12-09T11:10:00.000Z',
      returnedAt: '2026-12-09T11:10:00.000Z',
    },
    {
      id: 'item_106',
      type: 'found',
      title: 'Navy Waterproof Backpack',
      category: 'Bags',
      location: 'Main Gate Shuttle Stop',
      description:
        'Roll-top navy daypack with a black umbrella in the side pocket.',
      contact: 'reception@campus.edu',
      dateReported: '2026-12-07',
      status: 'returned',
      createdAt: '2026-12-07T18:20:00.000Z',
      updatedAt: '2026-12-08T09:45:00.000Z',
      returnedAt: '2026-12-08T09:45:00.000Z',
    },
  ];

  const webhooks: StoredWebhook[] = [
    {
      id: 'wh_security_desk',
      name: 'Campus Security Dispatch',
      url: 'internal://webhook-receiver/security-desk',
      events: ['report.created', 'report.updated', 'report.returned', 'report.deleted'],
      active: true,
      secret: defaultSec,
      createdAt: '2026-12-01T08:00:00.000Z',
    },
  ];

  return {
    schemaVersion: 2,
    items,
    webhooks,
    deliveries: [],
    processedDeliveryIds: [],
  };
}

class FindItStore {
  private state: PersistedState | null = null;
  private ledger: IdempotencyLedger = new IdempotencyLedger();
  private initPromise: Promise<void> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private supabaseUnavailableUntil = 0;
  private missingTableWarned = false;

  private async ensureLoaded(): Promise<PersistedState> {
    if (this.state) return this.state;
    if (!this.initPromise) {
      this.initPromise = this.loadFromDisk();
    }
    await this.initPromise;
    return this.state!;
  }

  private async loadFromDisk(): Promise<void> {
    try {
      const raw = await fs.readFile(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed.schemaVersion === 2 && Array.isArray(parsed.items)) {
        this.state = parsed;
        this.ledger = new IdempotencyLedger(parsed.processedDeliveryIds ?? []);
        return;
      }
    } catch {
      // Initialize fresh seed data
    }
    this.state = createSeedState();
    this.ledger = new IdempotencyLedger(this.state.processedDeliveryIds);
    await this.persist();
  }

  private async persist(): Promise<void> {
    if (!this.state) return;
    this.state.processedDeliveryIds = this.ledger.toArray();
    const snapshot = JSON.stringify(this.state, null, 2);
    this.writeQueue = this.writeQueue
      .then(async () => {
        await fs.mkdir(DATA_DIR, { recursive: true });
        await fs.writeFile(STORE_PATH, snapshot, 'utf8');
      })
      .catch((err) => {
        console.error('Failed to persist FindIt store:', err);
      });
    await this.writeQueue;
  }

  private getSupabaseClient(): SupabaseItemsClient | null {
    if (Date.now() < this.supabaseUnavailableUntil) {
      return null;
    }
    return SupabaseItemsClient.fromEnv();
  }

  private handleMissingTableFallback(): void {
    this.supabaseUnavailableUntil = Date.now() + 15_000;
    if (!this.missingTableWarned) {
      this.missingTableWarned = true;
      console.warn(
        'Supabase table public.items was not found (PGRST205). Run supabase/schema.sql in your Supabase SQL Editor; using local persistence until the table exists.',
      );
    }
  }

  async listItems(): Promise<ItemReport[]> {
    const supabase = this.getSupabaseClient();
    if (supabase) {
      try {
        return await supabase.listItems();
      } catch (err) {
        if (err instanceof SupabaseTableMissingError) {
          this.handleMissingTableFallback();
        } else {
          throw err;
        }
      }
    }
    const state = await this.ensureLoaded();
    return state.items.map((item) => ({ ...item }));
  }

  async getItemById(id: string): Promise<ItemReport | null> {
    const supabase = this.getSupabaseClient();
    if (supabase) {
      try {
        return await supabase.getItemById(id);
      } catch (err) {
        if (err instanceof SupabaseTableMissingError) {
          this.handleMissingTableFallback();
        } else {
          throw err;
        }
      }
    }
    const state = await this.ensureLoaded();
    const found = state.items.find((item) => item.id === id);
    return found ? { ...found } : null;
  }

  async createItem(input: CreateReportInput): Promise<ItemReport> {
    const supabase = this.getSupabaseClient();
    if (supabase) {
      try {
        const created = await supabase.createItem(input);
        await this.dispatchEvent('report.created', created);
        await this.persist();
        return created;
      } catch (err) {
        if (err instanceof SupabaseTableMissingError) {
          this.handleMissingTableFallback();
        } else {
          throw err;
        }
      }
    }
    const state = await this.ensureLoaded();
    const now = new Date().toISOString();
    const item: ItemReport = {
      id: `item_${crypto.randomBytes(6).toString('hex')}`,
      type: input.type,
      title: input.title,
      category: input.category,
      location: input.location,
      description: input.description ?? '',
      contact: input.contact,
      dateReported: input.dateReported,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };

    state.items.unshift(item);
    await this.dispatchEvent('report.created', item);
    await this.persist();
    return { ...item };
  }

  async updateItem(
    id: string,
    patch: UpdateReportInput,
  ): Promise<ItemReport | null> {
    const supabase = this.getSupabaseClient();
    if (supabase) {
      try {
        const updated = await supabase.updateItem(id, patch);
        if (updated) {
          await this.dispatchEvent('report.updated', updated);
          await this.persist();
        }
        return updated;
      } catch (err) {
        if (err instanceof SupabaseTableMissingError) {
          this.handleMissingTableFallback();
        } else {
          throw err;
        }
      }
    }
    const state = await this.ensureLoaded();
    const idx = state.items.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const updated: ItemReport = {
      ...state.items[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    state.items[idx] = updated;
    await this.dispatchEvent('report.updated', updated);
    await this.persist();
    return { ...updated };
  }

  async markItemReturned(id: string): Promise<ItemReport | null> {
    const supabase = this.getSupabaseClient();
    if (supabase) {
      try {
        const updated = await supabase.markItemReturned(id);
        if (updated) {
          await this.dispatchEvent('report.returned', updated);
          await this.persist();
        }
        return updated;
      } catch (err) {
        if (err instanceof SupabaseTableMissingError) {
          this.handleMissingTableFallback();
        } else {
          throw err;
        }
      }
    }
    const state = await this.ensureLoaded();
    const idx = state.items.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const now = new Date().toISOString();
    const updated: ItemReport = {
      ...state.items[idx],
      status: 'returned',
      returnedAt: now,
      updatedAt: now,
    };
    state.items[idx] = updated;
    await this.dispatchEvent('report.returned', updated);
    await this.persist();
    return { ...updated };
  }

  async deleteItem(id: string): Promise<ItemReport | null> {
    const supabase = this.getSupabaseClient();
    if (supabase) {
      try {
        const deleted = await supabase.deleteItem(id);
        if (deleted) {
          await this.dispatchEvent('report.deleted', deleted);
          await this.persist();
        }
        return deleted;
      } catch (err) {
        if (err instanceof SupabaseTableMissingError) {
          this.handleMissingTableFallback();
        } else {
          throw err;
        }
      }
    }
    const state = await this.ensureLoaded();
    const idx = state.items.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const [deleted] = state.items.splice(idx, 1);
    await this.dispatchEvent('report.deleted', deleted);
    await this.persist();
    return { ...deleted };
  }

  async getWebhooksSnapshot(): Promise<WebhooksSnapshot> {
    const state = await this.ensureLoaded();
    return {
      endpoints: state.webhooks.map(({ secret, ...rest }) => ({
        ...rest,
        secretPreview: maskWebhookSecret(secret),
      })),
      deliveries: state.deliveries.slice(0, 50),
      processedDeliveryCount: this.ledger.size(),
    };
  }

  async createWebhook(input: {
    name: string;
    url: string;
    events: WebhookEventType[];
  }): Promise<{ endpoint: WebhookEndpoint; signingSecret: string }> {
    const state = await this.ensureLoaded();
    const secret = generateWebhookSecret();
    const stored: StoredWebhook = {
      id: `wh_${crypto.randomBytes(5).toString('hex')}`,
      name: input.name,
      url: input.url,
      events: input.events,
      active: true,
      secret,
      createdAt: new Date().toISOString(),
    };
    state.webhooks.unshift(stored);
    await this.persist();

    const { secret: _secret, ...publicFields } = stored;
    return {
      endpoint: {
        ...publicFields,
        secretPreview: maskWebhookSecret(secret),
      },
      signingSecret: secret,
    };
  }

  private async dispatchEvent(
    event: WebhookEventType,
    item: ItemReport,
  ): Promise<void> {
    const state = await this.ensureLoaded();
    const subscribed = state.webhooks.filter(
      (hook) => hook.active && hook.events.includes(event),
    );

    for (const hook of subscribed) {
      const delivery = await this.executeWebhookDelivery(hook, event, item);
      state.deliveries.unshift(delivery);
    }
    state.deliveries = state.deliveries.slice(0, 60);
  }

  private async executeWebhookDelivery(
    hook: StoredWebhook,
    event: WebhookEventType,
    data: ItemReport,
  ): Promise<WebhookDelivery> {
    const start = Date.now();
    const deliveryId = `dlv_${crypto.randomBytes(6).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const timestampSec = String(Math.floor(Date.now() / 1000));
    const payload = JSON.stringify({ event, deliveryId, occurredAt: nowIso, data });
    const signatureHeader = signWebhookPayload(hook.secret, timestampSec, payload);
    const urlCheck = validateWebhookUrl(hook.url);

    if (urlCheck.ok && urlCheck.isInternalReceiver) {
      const verified = verifyWebhookSignature(hook.secret, signatureHeader, payload).valid;
      const isFresh = this.ledger.record(deliveryId);
      return {
        id: `log_${crypto.randomBytes(5).toString('hex')}`,
        deliveryId,
        webhookId: hook.id,
        webhookName: hook.name,
        endpointUrl: hook.url,
        event,
        statusCode: !verified ? 401 : !isFresh ? 409 : 200,
        outcome: !verified ? 'failed' : !isFresh ? 'duplicate_blocked' : 'delivered',
        signatureHeader,
        signatureVerified: verified,
        timestamp: nowIso,
        attempts: 1,
        latencyMs: Math.max(4, Date.now() - start + 5),
        payload,
        responseNote: verified && isFresh ? '200 OK' : 'Rejected',
      };
    }

    if (!urlCheck.ok) {
      return {
        id: `log_${crypto.randomBytes(5).toString('hex')}`,
        deliveryId,
        webhookId: hook.id,
        webhookName: hook.name,
        endpointUrl: hook.url,
        event,
        statusCode: 400,
        outcome: 'failed',
        signatureHeader,
        signatureVerified: false,
        timestamp: nowIso,
        attempts: 1,
        latencyMs: Math.max(1, Date.now() - start),
        payload,
        responseNote: urlCheck.error ?? 'Blocked URL',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-FindIt-Event': event,
          'X-FindIt-Delivery-Id': deliveryId,
          'X-FindIt-Signature': signatureHeader,
        },
        body: payload,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const ok = response.status >= 200 && response.status < 300;
      if (ok) this.ledger.record(deliveryId);
      return {
        id: `log_${crypto.randomBytes(5).toString('hex')}`,
        deliveryId,
        webhookId: hook.id,
        webhookName: hook.name,
        endpointUrl: hook.url,
        event,
        statusCode: response.status,
        outcome: ok ? 'delivered' : 'failed',
        signatureHeader,
        signatureVerified: ok,
        timestamp: nowIso,
        attempts: 1,
        latencyMs: Math.max(1, Date.now() - start),
        payload,
        responseNote: `HTTP ${response.status}`,
      };
    } catch {
      clearTimeout(timer);
      return {
        id: `log_${crypto.randomBytes(5).toString('hex')}`,
        deliveryId,
        webhookId: hook.id,
        webhookName: hook.name,
        endpointUrl: hook.url,
        event,
        statusCode: 504,
        outcome: 'failed',
        signatureHeader,
        signatureVerified: false,
        timestamp: nowIso,
        attempts: 1,
        latencyMs: Math.max(1, Date.now() - start),
        payload,
        responseNote: 'Timeout',
      };
    }
  }
}

export const findItStore = new FindItStore();
