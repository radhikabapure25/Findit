import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IdempotencyLedger,
  signWebhookPayload,
  validateWebhookUrl,
  verifyWebhookSignature,
} from './webhooks';

test('validateWebhookUrl blocks SSRF private, loopback, metadata, and non-HTTPS targets', () => {
  const blockedUrls = [
    'http://127.0.0.1:3000/hook',
    'https://localhost/hook',
    'https://169.254.169.254/latest/meta-data/',
    'https://192.168.1.25/events',
    'https://10.0.0.5/events',
    'https://172.16.4.2/events',
    'https://[::1]/events',
    'https://metadata.google.internal/computeMetadata/v1/',
    'http://hooks.example.com/findit',
    'ftp://hooks.example.com/findit',
    'https://user:pass@hooks.example.com/findit',
  ];

  for (const url of blockedUrls) {
    const result = validateWebhookUrl(url);
    assert.equal(result.ok, false, `Expected ${url} to be blocked`);
  }
});

test('validateWebhookUrl permits valid public HTTPS endpoints and sandboxed internal receivers', () => {
  const external = validateWebhookUrl('https://hooks.campus-security.example/findit');
  assert.equal(external.ok, true);
  assert.equal(external.isInternalReceiver, false);

  const internal = validateWebhookUrl('internal://webhook-receiver/security-desk');
  assert.equal(internal.ok, true);
  assert.equal(internal.isInternalReceiver, true);
});

test('signWebhookPayload and verifyWebhookSignature validate intact payloads and reject tampering or expiry', () => {
  const secret = 'whsec_test_secret_1234567890';
  const payload = JSON.stringify({ event: 'report.returned', id: 'rep-1' });
  const nowMs = 1_765_400_000_000;
  const ts = String(Math.floor(nowMs / 1000));

  const header = signWebhookPayload(secret, ts, payload);
  assert.equal(verifyWebhookSignature(secret, header, payload, nowMs).valid, true);

  // Tampered payload fails
  const tampered = verifyWebhookSignature(secret, header, `${payload} `, nowMs);
  assert.equal(tampered.valid, false);

  // Wrong secret fails
  const wrongSecret = verifyWebhookSignature('whsec_wrong_secret', header, payload, nowMs);
  assert.equal(wrongSecret.valid, false);

  // Expired timestamp fails
  const expired = verifyWebhookSignature(secret, header, payload, nowMs + 600_000);
  assert.equal(expired.valid, false);
});

test('IdempotencyLedger blocks duplicate delivery IDs', () => {
  const ledger = new IdempotencyLedger();
  assert.equal(ledger.record('dlv_001'), true);
  assert.equal(ledger.record('dlv_001'), false);
  assert.equal(ledger.has('dlv_001'), true);
  assert.equal(ledger.size(), 1);
});
