import type { Category, Item, Store, StoreItem } from './serializers';

export type CategoryDto = Category;
export type ItemDto = Item;
export type StoreDto = Store;
export type StoreItemDto = StoreItem;

export type RecordId = number | string;

export interface ApiModelPayload {
  id: RecordId | undefined;
  _destroy?: boolean;
  lockVersion: number | undefined;
}

export interface ItemApiPayload extends ApiModelPayload {
  name: string;
  needed: boolean;
  categoryId: number | null | undefined;
}

export interface StoreItemApiPayload extends ApiModelPayload {
  storeId: number | undefined;
  order: number | null | undefined;
  itemId: RecordId | undefined;
}

export interface CategoryApiPayload extends ApiModelPayload {
  name: string;
}

export interface StoreApiPayload extends ApiModelPayload {
  name: string;
}

export interface ApiErrorDetails {
  errors?: string[];
  conflicts?: ApiConflict[];
  [key: string]: unknown;
}

export interface ApiConflict {
  id: number;
  reason: 'missing' | 'missing_lock_version' | 'stale_lock_version';
  current?: CategoryDto | ItemDto | StoreDto | StoreItemDto;
}

export interface ListableItem {
  id?: RecordId;
  itemId: RecordId;
  name: string;
  needed: boolean;
}
