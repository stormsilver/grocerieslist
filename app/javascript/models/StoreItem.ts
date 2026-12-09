import type { ListableItem, RecordId, StoreItemApiPayload, StoreItemDto } from '../types/api';
import { ApiModel } from './ApiModel';
import type { Item } from './Item';
import type { Store } from './Store';

export interface StoreItemInit {
  store?: Store;
  order?: number | null;
  item?: Item;
}

export interface StoreItemApiInput extends Pick<StoreItemDto, 'id' | 'order' | 'lockVersion'> {
  store?: Store;
  item: Item;
}

export class StoreItem extends ApiModel implements ListableItem {
  static #currentFakeId = 0;

  static #nextFakeId = (): string => {
    this.#currentFakeId += 1;
    return `f-${this.#currentFakeId}`;
  };

  item: Item | undefined;

  store: Store | undefined;

  order: number | null | undefined;

  #fakeId: string;

  constructor({ store, order, item }: StoreItemInit = {}) {
    super();
    this.item = item;
    this.store = store;
    this.order = order;
    this.#fakeId = StoreItem.#nextFakeId();
    this.id = this.#fakeId;
  }

  get itemId(): RecordId {
    return this.item?.id ?? '';
  }

  get name(): string {
    return this.item?.name ?? '';
  }

  set name(value: string) {
    if (this.item) {
      this.item.name = value;
    }
  }

  get needed(): boolean {
    return this.item?.needed ?? false;
  }

  set needed(value: boolean) {
    if (this.item) {
      this.item.needed = value;
    }
  }

  updateFromApi({ id, store, order, item, lockVersion }: StoreItemApiInput): void {
    this.id = id;
    this.store = store;
    this.order = order;
    this.item = item;
    this.lockVersion = lockVersion;
  }

  override toApi(): StoreItemApiPayload {
    return {
      ...super.toApi(),
      id: this.id === this.#fakeId ? undefined : this.id,
      storeId: typeof this.store?.id === 'number' ? this.store.id : undefined,
      order: this.order,
      itemId: this.item?.id,
    };
  }
}
