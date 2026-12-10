import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCAL_STORAGE_KEY,
  LocalItemsStore,
  LocalStoreError,
  type StorageLike,
} from './local-store';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

test('LocalItemsStore initializes deterministic seed reports and persists to storage', () => {
  const storage = createMemoryStorage();
  const store = new LocalItemsStore(storage);

  const initial = store.list();
  assert.equal(initial.items.length, 6);
  assert.deepEqual(initial.metrics, {
    total: 6,
    lostOpen: 2,
    foundOpen: 2,
    returned: 2,
  });
  assert.ok(storage.getItem(LOCAL_STORAGE_KEY));
});

test('LocalItemsStore supports create, edit, markReturned, search, and delete across reloads', () => {
  const storage = createMemoryStorage();
  const store = new LocalItemsStore(storage);

  const { item } = store.create({
    type: 'found',
    title: 'Blue Insulated Water Bottle',
    category: 'Accessories',
    location: 'Science Block Lobby',
    description: 'Matte navy bottle with silver cap.',
    contact: 'frontdesk@campus.edu',
    dateReported: '2026-12-10',
  });

  assert.equal(item.status, 'open');
  assert.equal(store.list().metrics.total, 7);
  assert.equal(store.list('Insulated').items.length, 1);

  const updated = store.update(item.id, { location: 'Main Reception Desk' });
  assert.equal(updated.item.location, 'Main Reception Desk');

  const returned = store.markReturned(item.id);
  assert.equal(returned.item.status, 'returned');
  assert.ok(returned.item.returnedAt);

  // Reload from the same storage instance
  const reloadedStore = new LocalItemsStore(storage);
  assert.equal(reloadedStore.list().metrics.returned, 3);

  const removed = reloadedStore.remove(item.id);
  assert.equal(removed.deletedId, item.id);
  assert.equal(reloadedStore.list().metrics.total, 6);
});

test('LocalItemsStore rejects invalid report input with fieldErrors', () => {
  const store = new LocalItemsStore(createMemoryStorage());

  assert.throws(
    () =>
      store.create({
        type: 'lost',
        title: '',
        category: 'Electronics',
        location: 'A',
        contact: 'x',
        dateReported: 'bad-date',
      }),
    (err: unknown) => {
      assert.ok(err instanceof LocalStoreError);
      assert.equal(err.status, 400);
      assert.ok(err.fieldErrors?.title);
      assert.ok(err.fieldErrors?.location);
      assert.ok(err.fieldErrors?.contact);
      assert.ok(err.fieldErrors?.dateReported);
      return true;
    },
  );
});
