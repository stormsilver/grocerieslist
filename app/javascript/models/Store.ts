import type { StoreApiPayload, StoreDto } from '../types/api';
import { ApiModel } from './ApiModel';

export interface StoreInit {
  name?: string | null;
}

export type StoreApiInput = Pick<StoreDto, 'id' | 'name' | 'lockVersion'>;

export class Store extends ApiModel {
  name: string;

  constructor({ name }: StoreInit = {}) {
    super();
    this.name = name ?? '';
  }

  updateFromApi({ id, name, lockVersion }: StoreApiInput): void {
    this.id = id;
    this.name = name ?? '';
    this.lockVersion = lockVersion;
  }

  override toApi(): StoreApiPayload {
    return {
      ...super.toApi(),
      name: this.name,
    };
  }
}
