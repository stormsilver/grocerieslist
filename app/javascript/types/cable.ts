import type { CategoryDto, ItemDto, StoreDto, StoreItemDto } from './api';

export type GroceriesChannelMessage =
  | {
      type: 'items';
      updates: ItemDto[];
      deletes: number[];
    }
  | {
      type: 'store_items';
      updates: StoreItemDto[];
      deletes: number[];
    }
  | {
      type: 'categories';
      updates: CategoryDto[];
      deletes: number[];
    }
  | {
      type: 'stores';
      updates: StoreDto[];
      deletes: number[];
    };
