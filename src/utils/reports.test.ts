import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReportMetrics,
  filterReports,
  validateReportInput,
} from './reports';
import type { ItemReport } from '../types/findit';

const SAMPLE_ITEMS: ItemReport[] = [
  {
    id: 'item-1',
    type: 'found',
    title: 'Silver 14-inch Laptop',
    category: 'Electronics',
    location: 'Central Library, 2nd Floor',
    description: 'Silver laptop left on the north study table.',
    contact: 'library-desk@campus.edu',
    dateReported: '2026-12-09',
    status: 'open',
    createdAt: '2026-12-09T14:20:00.000Z',
    updatedAt: '2026-12-09T14:20:00.000Z',
  },
  {
    id: 'item-2',
    type: 'lost',
    title: 'Brown Leather Wallet',
    category: 'Wallets & IDs',
    location: 'West Courtyard Bench',
    description: 'Bifold wallet containing campus ID and metro card.',
    contact: 'arjun.k@campus.edu',
    dateReported: '2026-12-10',
    status: 'open',
    createdAt: '2026-12-10T09:15:00.000Z',
    updatedAt: '2026-12-10T09:15:00.000Z',
  },
  {
    id: 'item-3',
    type: 'found',
    title: 'Brass Keyring with Slate Strap',
    category: 'Keys',
    location: 'Engineering Cafe',
    description: 'Three brass keys on a round ring.',
    contact: '555-0148',
    dateReported: '2026-12-07',
    status: 'returned',
    createdAt: '2026-12-07T11:00:00.000Z',
    updatedAt: '2026-12-08T16:00:00.000Z',
    returnedAt: '2026-12-08T16:00:00.000Z',
  },
];

test('validateReportInput rejects empty required fields and enforces column limits', () => {
  const emptyRes = validateReportInput({
    type: 'lost',
    title: '',
    category: 'Electronics',
    location: '',
    description: 'a'.repeat(305),
    contact: '',
    dateReported: 'not-a-date',
  });
  assert.equal(emptyRes.ok, false);
  assert.ok(emptyRes.errors.title);
  assert.ok(emptyRes.errors.location);
  assert.ok(emptyRes.errors.description);
  assert.ok(emptyRes.errors.contact);
  assert.ok(emptyRes.errors.dateReported);
});

test('validateReportInput accepts valid input with optional description and trims whitespace', () => {
  const validRes = validateReportInput({
    type: 'lost',
    title: '  Black Casio Calculator  ',
    category: 'Electronics',
    location: '  Room 204 ',
    description: '',
    contact: '  radhika@campus.edu ',
    dateReported: '2026-12-10',
  });
  assert.equal(validRes.ok, true);
  assert.equal(validRes.data?.title, 'Black Casio Calculator');
  assert.equal(validRes.data?.location, 'Room 204');
  assert.equal(validRes.data?.contact, 'radhika@campus.edu');
});

test('filterReports filters by status tab, category, keyword, and sorts cleanly', () => {
  const lostOnly = filterReports(SAMPLE_ITEMS, { filterTab: 'lost' });
  assert.equal(lostOnly.length, 1);
  assert.equal(lostOnly[0].id, 'item-2');

  const returnedOnly = filterReports(SAMPLE_ITEMS, { filterTab: 'returned' });
  assert.equal(returnedOnly.length, 1);
  assert.equal(returnedOnly[0].id, 'item-3');

  const searchHit = filterReports(SAMPLE_ITEMS, { search: 'library' });
  assert.equal(searchHit.length, 1);
  assert.equal(searchHit[0].id, 'item-1');

  const newestFirst = filterReports(SAMPLE_ITEMS, { sort: 'newest' });
  assert.equal(newestFirst[0].id, 'item-2');
  assert.equal(newestFirst[2].id, 'item-3');
});

test('computeReportMetrics calculates total, open lost, open found, and returned counts', () => {
  const metrics = computeReportMetrics(SAMPLE_ITEMS);
  assert.deepEqual(metrics, {
    total: 3,
    lostOpen: 1,
    foundOpen: 1,
    returned: 1,
  });
});
