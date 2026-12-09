import { Category } from '../models/Category';
import { Item } from '../models/Item';
import { Store } from '../models/Store';
import { StoreItem, type StoreItemApiInput } from '../models/StoreItem';
import type { CategoryDto, ItemDto, StoreDto, StoreItemDto } from '../types/api';
import { BagOfHolding, type SyncableBag } from './BagOfHolding';

export const UNCATEGORIZED_CATEGORY_ID = -1;
export const UNASSIGNED_STORE_KEY = 'unassigned';
const DEBUG = process.env.NODE_ENV !== 'production';

export class Api {
  #categories = new BagOfHolding<Category, CategoryDto>({
    apiPath: '/api/categories',
    key: 'categories',
    klass: Category,
    beforeSave: (categories) => {
      // Remove the "Uncategorized" category
      return categories.filter((c) => c.id !== UNCATEGORIZED_CATEGORY_ID);
    },
    afterFetch: (categories) => {
      // Add an "Uncategorized" category
      categories.push({
        id: UNCATEGORIZED_CATEGORY_ID,
        name: 'Uncategorized',
        createdAt: '',
        updatedAt: '',
        lockVersion: 0,
      });
    },
  });

  #stores = new BagOfHolding<Store, StoreDto>({ apiPath: '/api/stores', key: 'stores', klass: Store });

  #items = new BagOfHolding<Item, ItemDto>({ apiPath: '/api/items', key: 'items', klass: Item });

  #storeItems = new BagOfHolding<StoreItem, StoreItemDto, StoreItemApiInput>({
    apiPath: '/api/store_items',
    key: 'storeItems',
    klass: StoreItem,
    beforeInstantiation: (storeItemData) => {
      let store: Store | undefined;
      if (storeItemData.storeId) {
        store = this.#stores.findOne(storeItemData.storeId);
        if (!store) {
          throw new Error(`Store not found for storeItemData: ${JSON.stringify(storeItemData)}`);
        }
      }
      const item = this.#items.findOne(storeItemData.itemId);
      if (!item) {
        throw new Error(`Item not found for storeItemData: ${JSON.stringify(storeItemData)}`);
      }

      return {
        id: storeItemData.id,
        order: storeItemData.order,
        lockVersion: storeItemData.lockVersion,
        store,
        item,
      };
    },
  });

  #runSavers = async (bags: SyncableBag[]): Promise<void> => {
    const savers = bags.map((bag) => () => (bag.isEmpty ? Promise.resolve() : bag.save()));

    if (DEBUG) {
      // Save sequentially in development/test for deterministic request ordering
      for (const saver of savers) {
        await saver();
      }
      return;
    }

    await Promise.all(savers.map((saver) => saver()));
  };

  synchronize = async (): Promise<void> => {
    return this.#runSavers([this.#items, this.#storeItems]);
  };

  save = async (): Promise<void> => {
    return this.#runSavers([this.#stores, this.#categories]);
  };

  getItemsByCategory = () => {
    return {
      queryKey: ['items-by-category'] as const,
      queryFn: async (): Promise<Record<number, Item[]>> => {
        await this.#categories.fetchAllIfEmpty();
        const items = await this.#items.fetchAllIfEmpty();

        return items.reduce<Record<number, Item[]>>((acc, item) => {
          const category = this.#categories.findOne(item.categoryId);
          const categoryId = typeof category?.id === 'number' ? category.id : UNCATEGORIZED_CATEGORY_ID;

          const bucket = (acc[categoryId] ??= []);
          bucket.push(item);
          return acc;
        }, {});
      },
    };
  };

  getItemsByStore = () => {
    return {
      queryKey: ['items-by-store'] as const,
      queryFn: async (): Promise<Record<string, StoreItem[]>> => {
        await this.#stores.fetchAllIfEmpty();
        const items = await this.#items.fetchAllIfEmpty();
        const storeItems = await this.#storeItems.fetchAll();

        // Build a StoreItem for any item that doesn't have a storeItem
        items.forEach((item) => {
          if (!storeItems.some((si) => si.itemId === item.id)) {
            storeItems.push(new StoreItem({ item }));
          }
        });

        return storeItems.reduce<Record<string, StoreItem[]>>((acc, storeItem) => {
          const storeKey = storeItem.store?.id !== undefined ? String(storeItem.store.id) : UNASSIGNED_STORE_KEY;
          const bucket = (acc[storeKey] ??= []);
          bucket.push(storeItem);
          return acc;
        }, {});
      },
    };
  };

  createStoreItem = (storeItem: StoreItem): void => {
    this.#storeItems.createOne(storeItem);
  };

  createItem = (item: Item): void => {
    this.#items.createOne(item);
  };

  createCategory = (category: Category): void => {
    this.#categories.createOne(category);
  };

  getStores = () => {
    return {
      queryKey: ['stores'] as const,
      queryFn: async (): Promise<Store[]> => {
        return this.#stores.fetchAll();
      },
    };
  };

  getCategories = () => {
    return {
      queryKey: ['categories'] as const,
      queryFn: async (): Promise<Category[]> => {
        return this.#categories.fetchAll();
      },
    };
  };
}
