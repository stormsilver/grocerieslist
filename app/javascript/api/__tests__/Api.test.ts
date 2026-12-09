import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Category } from '../../models/Category';
import { Item } from '../../models/Item';
import { Store } from '../../models/Store';
import { StoreItem } from '../../models/StoreItem';
import type { RecordId } from '../../types/api';

interface MockBagInstance {
  key: string;
  klass: unknown;
  data: unknown[];
  isEmpty: boolean;
  save: ReturnType<typeof vi.fn<() => Promise<void>>>;
  fetchAllIfEmpty: ReturnType<typeof vi.fn<() => Promise<unknown[]>>>;
  fetchAll: ReturnType<typeof vi.fn<() => Promise<unknown[]>>>;
  findOne: ReturnType<typeof vi.fn<(id: RecordId | null | undefined) => unknown>>;
  createOne: ReturnType<typeof vi.fn<(item: unknown) => number>>;
}

const { instances } = vi.hoisted(() => ({
  instances: new Map<string, MockBagInstance>(),
}));

vi.mock('../BagOfHolding', () => {
  class MockBagOfHolding {
    key: string;
    klass: unknown;
    data: Array<{ id?: RecordId }> = [];
    isEmpty = false;
    save = vi.fn(async () => {});
    fetchAllIfEmpty = vi.fn(() => Promise.resolve(this.data));
    fetchAll = vi.fn(() => Promise.resolve(this.data));
    findOne = vi.fn((id: RecordId | null | undefined) => this.data.find((item) => item.id === id));
    createOne = vi.fn((item: { id?: RecordId }) => this.data.push(item));

    constructor({ key, klass }: { key: string; klass: unknown }) {
      this.key = key;
      this.klass = klass;
      instances.set(key, this as unknown as MockBagInstance);
    }
  }

  return { BagOfHolding: MockBagOfHolding };
});

import { Api, UNASSIGNED_STORE_KEY, UNCATEGORIZED_CATEGORY_ID } from '../Api';

describe('Api', () => {
  beforeEach(() => {
    instances.clear();
  });

  it('synchronizes only non-empty bags', async () => {
    const api = new Api();
    const items = instances.get('items')!;
    const storeItems = instances.get('storeItems')!;

    items.isEmpty = true;
    storeItems.isEmpty = false;

    await api.synchronize();

    expect(items.save).not.toHaveBeenCalled();
    expect(storeItems.save).toHaveBeenCalled();
  });

  it('saves categories and stores', async () => {
    const api = new Api();
    const categories = instances.get('categories')!;
    const stores = instances.get('stores')!;

    await api.save();

    expect(categories.save).toHaveBeenCalled();
    expect(stores.save).toHaveBeenCalled();
  });

  it('groups items by category with uncategorized fallback', async () => {
    const api = new Api();
    const categories = instances.get('categories')!;
    const items = instances.get('items')!;

    const category = new Category({ name: 'Pantry' });
    category.id = 10;
    const itemOne = new Item({ name: 'Milk', categoryId: 10 });
    itemOne.id = 1;
    const itemTwo = new Item({ name: 'Paper Towels', categoryId: null });
    itemTwo.id = 2;

    categories.data = [category];
    items.data = [itemOne, itemTwo];

    const result = await api.getItemsByCategory().queryFn();

    expect(result[10]).toHaveLength(1);
    expect(result[UNCATEGORIZED_CATEGORY_ID]).toHaveLength(1);
  });

  it('adds missing store items when generating items by store', async () => {
    const api = new Api();
    const stores = instances.get('stores')!;
    const items = instances.get('items')!;
    const storeItems = instances.get('storeItems')!;

    const store = new Store({ name: 'Main' });
    store.id = 1;
    const itemOne = new Item({ name: 'Milk' });
    itemOne.id = 11;
    const itemTwo = new Item({ name: 'Eggs' });
    itemTwo.id = 12;

    stores.data = [store];
    items.data = [itemOne, itemTwo];
    storeItems.data = [new StoreItem({ store, order: 1, item: itemOne })];

    const result = await api.getItemsByStore().queryFn();

    expect(result[String(store.id)]).toHaveLength(1);
    expect(result[UNASSIGNED_STORE_KEY]).toHaveLength(1);
  });
});
