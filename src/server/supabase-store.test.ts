import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUPABASE_URL,
  buildSupabaseInsertPayload,
  buildSupabaseUpdatePayload,
  isMissingTablePostgrestError,
  isValidSupabaseId,
  mapRowToItemReport,
  normalizeSupabaseUrl,
} from './supabase-store';

test('normalizeSupabaseUrl accepts valid https Supabase project origins and rejects others', () => {
  assert.equal(
    normalizeSupabaseUrl(`${DEFAULT_SUPABASE_URL}/`),
    'https://yqrhumxjrjbypwhlwugm.supabase.co',
  );
  assert.equal(normalizeSupabaseUrl('http://yqrhumxjrjbypwhlwugm.supabase.co'), null);
  assert.equal(normalizeSupabaseUrl('https://evil.example.com'), null);
  assert.equal(normalizeSupabaseUrl('not-a-url'), null);
});

test('isValidSupabaseId blocks PostgREST filter injection characters', () => {
  assert.equal(isValidSupabaseId('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidSupabaseId('42'), true);
  assert.equal(isValidSupabaseId('1,status.eq.open'), false);
  assert.equal(isValidSupabaseId('1&select=*'), false);
  assert.equal(isValidSupabaseId(''), false);
});

test('isMissingTablePostgrestError detects PGRST205 and ignores auth/server errors', () => {
  assert.equal(
    isMissingTablePostgrestError(
      404,
      JSON.stringify({
        code: 'PGRST205',
        message: "Could not find the table 'public.items' in the schema cache",
      }),
    ),
    true,
  );
  assert.equal(isMissingTablePostgrestError(401, '{"message":"Invalid API key"}'), false);
  assert.equal(isMissingTablePostgrestError(500, '{"code":"500"}'), false);
});

test('mapRowToItemReport maps snake_case PostgreSQL rows to camelCase ItemReport', () => {
  const mapped = mapRowToItemReport({
    id: 17,
    type: 'lost',
    title: 'Silver Watch',
    category: 'Accessories',
    location: 'Auditorium',
    description: null,
    contact: 'student@campus.edu',
    date_reported: '2026-12-10',
    status: 'open',
    created_at: '2026-12-10T10:00:00.000Z',
  });

  assert.equal(mapped.id, '17');
  assert.equal(mapped.dateReported, '2026-12-10');
  assert.equal(mapped.description, '');
  assert.equal(mapped.updatedAt, '2026-12-10T10:00:00.000Z');
});

test('buildSupabaseInsertPayload and buildSupabaseUpdatePayload produce snake_case fields', () => {
  const insert = buildSupabaseInsertPayload({
    type: 'found',
    title: 'Blue Umbrella',
    category: 'Other',
    location: 'Main Gate',
    description: 'Compact folding umbrella',
    contact: '555-0199',
    dateReported: '2026-12-10',
  });
  assert.equal(insert.date_reported, '2026-12-10');
  assert.equal(insert.status, 'open');

  const update = buildSupabaseUpdatePayload({
    location: 'Main Gate Security Desk',
    dateReported: '2026-12-11',
  });
  assert.equal(update.location, 'Main Gate Security Desk');
  assert.equal(update.date_reported, '2026-12-11');
  assert.ok(typeof update.updated_at === 'string');
});
