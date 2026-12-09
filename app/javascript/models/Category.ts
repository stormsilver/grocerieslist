import type { CategoryApiPayload, CategoryDto } from '../types/api';
import { ApiModel } from './ApiModel';

export interface CategoryInit {
  name?: string | null;
}

export type CategoryApiInput = Pick<CategoryDto, 'id' | 'name' | 'lockVersion'>;

export class Category extends ApiModel {
  name: string;

  constructor({ name }: CategoryInit = {}) {
    super();
    this.name = name ?? '';
  }

  updateFromApi({ id, name, lockVersion }: CategoryApiInput): void {
    this.id = id;
    this.name = name ?? '';
    this.lockVersion = lockVersion;
  }

  override toApi(): CategoryApiPayload {
    return {
      ...super.toApi(),
      name: this.name,
    };
  }
}
