export type ReportType = 'lost' | 'found';

export type ReportStatus = 'open' | 'returned';

export type ItemCategory =
  | 'Electronics'
  | 'Bags'
  | 'Keys'
  | 'Wallets & IDs'
  | 'Books & Notes'
  | 'Accessories'
  | 'Other';

export const ITEM_CATEGORIES: readonly ItemCategory[] = [
  'Electronics',
  'Bags',
  'Keys',
  'Wallets & IDs',
  'Books & Notes',
  'Accessories',
  'Other',
] as const;

export type WebhookEventType =
  | 'report.created'
  | 'report.updated'
  | 'report.returned'
  | 'report.deleted';

export const WEBHOOK_EVENTS: readonly WebhookEventType[] = [
  'report.created',
  'report.updated',
  'report.returned',
  'report.deleted',
] as const;

export interface ItemReport {
  id: string;
  type: ReportType;
  title: string;
  category: ItemCategory;
  location: string;
  description: string;
  contact: string;
  dateReported: string; // YYYY-MM-DD
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  returnedAt?: string;
}

export interface CreateReportInput {
  type: ReportType;
  title: string;
  category: ItemCategory;
  location: string;
  description?: string;
  contact: string;
  dateReported: string;
}

export interface UpdateReportInput {
  type?: ReportType;
  title?: string;
  category?: ItemCategory;
  location?: string;
  description?: string;
  contact?: string;
  dateReported?: string;
}

export interface ReportFilterOptions {
  search?: string;
  filterTab?: 'all' | 'lost' | 'found' | 'returned';
  category?: string;
  sort?: 'newest' | 'oldest' | 'title';
}

export interface ReportMetrics {
  total: number;
  lostOpen: number;
  foundOpen: number;
  returned: number;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  active: boolean;
  secretPreview: string;
  createdAt: string;
}

export interface WebhookDelivery {
  id: string;
  deliveryId: string;
  webhookId: string;
  webhookName: string;
  endpointUrl: string;
  event: WebhookEventType;
  statusCode: number;
  outcome: 'delivered' | 'duplicate_blocked' | 'failed';
  signatureHeader: string;
  signatureVerified: boolean;
  timestamp: string;
  attempts: number;
  latencyMs: number;
  payload: string;
  responseNote: string;
}

export interface WebhooksSnapshot {
  endpoints: WebhookEndpoint[];
  deliveries: WebhookDelivery[];
  processedDeliveryCount: number;
}
