import type { ApiModelPayload, RecordId } from '../types/api';

export class ApiModel {
  id?: RecordId;

  lockVersion?: number;

  #newRecord = false;

  #destroy = false;

  markForDeletion(): void {
    this.#destroy = true;
  }

  unmarkForDeletion(): void {
    this.#destroy = false;
  }

  get isMarkedForDeletion(): boolean {
    return this.#destroy;
  }

  markForNew(): void {
    this.#newRecord = true;
  }

  unmarkForNew(): void {
    this.#newRecord = false;
  }

  get isMarkedForNew(): boolean {
    return this.#newRecord;
  }

  toApi(): ApiModelPayload {
    return {
      id: this.id,
      _destroy: this.#destroy ? true : undefined,
      lockVersion: this.lockVersion,
    };
  }
}
