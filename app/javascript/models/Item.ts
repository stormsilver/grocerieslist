import type { ItemApiPayload, ItemDto, ListableItem, RecordId } from '../types/api';
import { ApiModel } from './ApiModel';

export interface ItemInit {
  name?: string | null;
  needed?: boolean | null;
  categoryId?: number | null;
}

export type ItemApiInput = Pick<ItemDto, 'id' | 'name' | 'needed' | 'categoryId' | 'lockVersion'>;

export class Item extends ApiModel implements ListableItem {
  name: string;

  needed: boolean;

  categoryId: number | null | undefined;

  hidden?: boolean;

  get itemId(): RecordId {
    return this.id ?? '';
  }

  constructor({ name, needed, categoryId }: ItemInit = {}) {
    super();
    this.name = name ?? '';
    this.needed = Boolean(needed);
    this.categoryId = categoryId;
  }

  updateFromApi({ id, name, needed, categoryId, lockVersion }: ItemApiInput): void {
    this.id = id;
    this.name = name ?? '';
    this.needed = Boolean(needed);
    this.categoryId = categoryId;
    this.lockVersion = lockVersion;
  }

  override toApi(): ItemApiPayload {
    return {
      ...super.toApi(),
      name: this.name,
      needed: this.needed,
      categoryId: this.categoryId,
    };
  }
}
