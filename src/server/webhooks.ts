import crypto from 'node:crypto';
import net from 'node:net';

export interface UrlValidationResult {
  ok: boolean;
  isInternalReceiver: boolean;
  error?: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice('::ffff:'.length);
    if (net.isIP(v4) === 4) {
      return isPrivateIpv4(v4);
    }
  }
  return false;
}

/**
 * Validates outbound webhook URLs against SSRF vectors.
 * Allows built-in `internal://webhook-receiver/<slug>` endpoints for safe sandboxed testing
 * or public `https://` destinations (blocking loopback, private RFC1918, and cloud metadata hosts).
 */
export function validateWebhookUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 300) {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'Webhook URL is required and must be under 300 characters.',
    };
  }

  if (trimmed.startsWith('internal://webhook-receiver/')) {
    const slug = trimmed.slice('internal://webhook-receiver/'.length);
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) {
      return {
        ok: false,
        isInternalReceiver: false,
        error: 'Internal receiver slug must use 2–41 lowercase letters, numbers, or hyphens.',
      };
    }
    return { ok: true, isInternalReceiver: true };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'Enter a valid HTTPS URL or internal://webhook-receiver/<name>.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'External webhook endpoints must use HTTPS.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'Webhook URLs cannot embed credentials.',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'Loopback, local, and internal metadata hostnames are blocked.',
    };
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4 && isPrivateIpv4(host)) {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'Private, loopback, and link-local IPv4 addresses are blocked.',
    };
  }
  if (ipVersion === 6 && isPrivateIpv6(host)) {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'Private and loopback IPv6 addresses are blocked.',
    };
  }

  if (ipVersion === 0 && !host.includes('.')) {
    return {
      ok: false,
      isInternalReceiver: false,
      error: 'External webhook hostname must be a fully qualified domain name.',
    };
  }

  return { ok: true, isInternalReceiver: false };
}

export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}

export function maskWebhookSecret(secret: string): string {
  if (secret.length <= 12) return 'whsec_••••••••';
  return `${secret.slice(0, 10)}••••${secret.slice(-4)}`;
}

export function signWebhookPayload(
  secret: string,
  timestampSec: string,
  payload: string,
): string {
  const signedContent = `${timestampSec}.${payload}`;
  const digest = crypto
    .createHmac('sha256', secret)
    .update(signedContent, 'utf8')
    .digest('hex');
  return `t=${timestampSec},v1=${digest}`;
}

export interface VerifySignatureResult {
  valid: boolean;
  reason: string;
}

export function verifyWebhookSignature(
  secret: string,
  signatureHeader: string,
  payload: string,
  nowMs: number = Date.now(),
  toleranceSec: number = 300,
): VerifySignatureResult {
  const parts = Object.fromEntries(
    signatureHeader
      .split(',')
      .map((segment) => segment.trim().split('='))
      .filter((pair): pair is [string, string] => pair.length === 2),
  );

  const timestampSec = parts.t;
  const providedSig = parts.v1;

  if (!timestampSec || !providedSig || !/^\d+$/.test(timestampSec)) {
    return { valid: false, reason: 'Malformed signature header (expected t=<sec>,v1=<hex>).' };
  }

  const ageSec = Math.abs(Math.floor(nowMs / 1000) - Number(timestampSec));
  if (ageSec > toleranceSec) {
    return {
      valid: false,
      reason: `Timestamp outside ${toleranceSec}s replay tolerance window.`,
    };
  }

  const expectedDigest = crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${payload}`, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(expectedDigest, 'utf8');
  const providedBuf = Buffer.from(providedSig, 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return { valid: false, reason: 'HMAC-SHA256 digest length mismatch.' };
  }

  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return { valid: false, reason: 'HMAC-SHA256 signature mismatch.' };
  }

  return { valid: true, reason: 'Signature verified via constant-time HMAC-SHA256.' };
}

export class IdempotencyLedger {
  private readonly processedIds: Set<string>;
  private readonly maxEntries: number;

  constructor(initialIds: string[] = [], maxEntries = 500) {
    this.processedIds = new Set(initialIds);
    this.maxEntries = maxEntries;
  }

  has(deliveryId: string): boolean {
    return this.processedIds.has(deliveryId);
  }

  record(deliveryId: string): boolean {
    if (this.processedIds.has(deliveryId)) {
      return false;
    }
    this.processedIds.add(deliveryId);
    if (this.processedIds.size > this.maxEntries) {
      const oldest = this.processedIds.values().next().value;
      if (oldest) this.processedIds.delete(oldest);
    }
    return true;
  }

  size(): number {
    return this.processedIds.size;
  }

  toArray(): string[] {
    return Array.from(this.processedIds);
  }
}
