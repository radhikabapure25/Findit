import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BrowserSupabaseClient,
  BrowserSupabaseError,
  isLikelyPrivilegedSupabaseKey,
  normalizePublicSupabaseUrl,
} from './supabase-client';

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url',
  );
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

test('isLikelyPrivilegedSupabaseKey rejects service_role JWTs and sb_secret_ keys while allowing anon keys', () => {
  assert.equal(isLikelyPrivilegedSupabaseKey('sb_secret_abc123'), true);
  assert.equal(
    isLikelyPrivilegedSupabaseKey(makeJwt({ role: 'service_role' })),
    true,
  );
  assert.equal(isLikelyPrivilegedSupabaseKey('sb_publishable_xyz987'), false);
  assert.equal(
    isLikelyPrivilegedSupabaseKey(makeJwt({ role: 'anon' })),
    false,
  );
});

test('normalizePublicSupabaseUrl accepts https supabase.co origins and rejects non-supabase URLs', () => {
  assert.equal(
    normalizePublicSupabaseUrl('https://yqrhumxjrjbypwhlwugm.supabase.co/'),
    'https://yqrhumxjrjbypwhlwugm.supabase.co',
  );
  assert.equal(normalizePublicSupabaseUrl('http://yqrhumxjrjbypwhlwugm.supabase.co'), null);
  assert.equal(normalizePublicSupabaseUrl('https://evil.example.com'), null);
});

test('BrowserSupabaseClient lists, creates, updates, returns, and deletes items directly via PostgREST', async () => {
  const calls: { url: string; method: string }[] = [];
  const sampleRow = {
    id: 'uuid_item_1',
    type: 'found',
    title: 'Silver 14-inch Laptop',
    category: 'Electronics',
    location: 'Central Library',
    description: 'Left near window.',
    contact: 'desk@campus.edu',
    date_reported: '2026-12-10',
    status: 'open',
    created_at: '2026-12-10T10:00:00.000Z',
    updated_at: '2026-12-10T10:00:00.000Z',
    returned_at: null,
  };

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    calls.push({ url, method });

    if (method === 'GET') {
      return new Response(JSON.stringify([sampleRow]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (method === 'POST') {
      return new Response(JSON.stringify([sampleRow]), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (method === 'PATCH') {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify([
          {
            ...sampleRow,
            ...body,
          },
        ]),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }
    if (method === 'DELETE') {
      return new Response(JSON.stringify([sampleRow]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('[]', { status: 200 });
  };

  const client = new BrowserSupabaseClient(
    'https://yqrhumxjrjbypwhlwugm.supabase.co',
    'sb_publishable_demo_key',
    mockFetch,
  );

  const listed = await client.list();
  assert.equal(listed.items.length, 1);
  assert.equal(listed.metrics.foundOpen, 1);

  const created = await client.create({
    type: 'found',
    title: 'Silver 14-inch Laptop',
    category: 'Electronics',
    location: 'Central Library',
    description: 'Left near window.',
    contact: 'desk@campus.edu',
    dateReported: '2026-12-10',
  });
  assert.equal(created.item.id, 'uuid_item_1');

  const returned = await client.markReturned('uuid_item_1');
  assert.equal(returned.item.status, 'returned');

  const removed = await client.remove('uuid_item_1');
  assert.equal(removed.deletedId, 'uuid_item_1');
  assert.equal(calls.length, 4);
});

test('BrowserSupabaseClient surfaces 403 permission error when RLS blocks DELETE', async () => {
  const mockFetch: typeof fetch = async (_input, init) => {
    const method = init?.method ?? 'GET';
    if (method === 'DELETE') {
      return new Response('[]', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    // Follow-up GET confirms row still exists
    return new Response(
      JSON.stringify([
        {
          id: 'uuid_item_1',
          type: 'lost',
          title: 'Wallet',
          category: 'Wallets & IDs',
          location: 'Hall A',
          description: '',
          contact: 'user@campus.edu',
          date_reported: '2026-12-10',
          status: 'open',
          created_at: '2026-12-10T10:00:00.000Z',
        },
      ]),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const client = new BrowserSupabaseClient(
    'https://yqrhumxjrjbypwhlwugm.supabase.co',
    'sb_publishable_demo_key',
    mockFetch,
  );

  await assert.rejects(
    () => client.remove('uuid_item_1'),
    (err: unknown) => {
      assert.ok(err instanceof BrowserSupabaseError);
      assert.equal(err.status, 403);
      return true;
    },
  );
});
