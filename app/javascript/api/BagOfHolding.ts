import type { ApiModel } from '../models/ApiModel';
import type { ApiErrorDetails, RecordId } from '../types/api';

export class SaveError extends Error {
  response: Response;

  status: number;

  details: ApiErrorDetails;

  constructor(kind: string, response: Response, details: ApiErrorDetails = {}) {
    super(`Failed to save ${kind}`);
    this.response = response;
    this.status = response.status;
    this.details = details;
  }
}

export interface BagOfHoldingOptions<
  TModel extends ApiModel & { updateFromApi(data: TInput): void },
  TApiDto extends { id: RecordId },
  TInput = TApiDto,
> {
  apiPath: string;
  key: string;
  klass: new () => TModel;
  beforeInstantiation?: ((data: TApiDto) => TInput) | null;
  beforeSave?: ((instances: TModel[]) => TModel[]) | null;
  afterFetch?: ((data: TApiDto[]) => void) | null;
}

export interface SyncableBag {
  readonly isEmpty: boolean;
  save(): Promise<void>;
}

export class BagOfHolding<
  TModel extends ApiModel & { updateFromApi(data: TInput): void },
  TApiDto extends { id: RecordId },
  TInput = TApiDto,
> implements SyncableBag {
  apiPath: string;

  klass: new () => TModel;

  key: string;

  #storage: Record<RecordId, TModel> = {};

  #newInstances: TModel[] = [];

  #snapshots: Record<RecordId, string> = {};

  #beforeInstantiation: ((data: TApiDto) => TInput) | null;

  #beforeSave: ((instances: TModel[]) => TModel[]) | null;

  #afterFetch: ((data: TApiDto[]) => void) | null;

  constructor({
    apiPath,
    key,
    klass,
    beforeInstantiation = null,
    beforeSave = null,
    afterFetch = null,
  }: BagOfHoldingOptions<TModel, TApiDto, TInput>) {
    this.apiPath = apiPath;
    this.klass = klass;
    this.key = key;
    this.#beforeInstantiation = beforeInstantiation;
    this.#beforeSave = beforeSave;
    this.#afterFetch = afterFetch;

    this.#reset();
  }

  get isEmpty(): boolean {
    return Object.keys(this.#storage).length === 0 && this.#newInstances.length === 0;
  }

  async fetchAllIfEmpty(): Promise<TModel[]> {
    if (this.isEmpty) {
      return this.fetchAll();
    }
    return Object.values(this.#storage);
  }

  async fetchAll(): Promise<TModel[]> {
    const response = await fetch(this.apiPath);
    const dataFromApi = (await response.json()) as TApiDto[];
    if (this.#afterFetch) {
      this.#afterFetch(dataFromApi);
    }
    this.#reset();

    return dataFromApi.map((data) => {
      const instance = new this.klass();
      const input = this.#beforeInstantiation ? this.#beforeInstantiation(data) : (data as unknown as TInput);
      instance.updateFromApi(input);
      if (instance.id !== undefined) {
        this.#storage[instance.id] = instance;
        this.#snapshots[instance.id] = this.#serialize(instance);
      }
      return instance;
    });
  }

  findOne(id: RecordId | null | undefined): TModel | undefined {
    if (id === null || id === undefined) return undefined;
    return this.#storage[id];
  }

  createOne(data: TModel): void {
    this.#newInstances.push(data);
  }

  async save(): Promise<void> {
    const dirtyInstances = Object.values(this.#storage).filter((instance) => this.#isDirty(instance));
    let instances = this.#newInstances.concat(dirtyInstances);
    if (this.#beforeSave) {
      instances = this.#beforeSave(instances);
    }

    if (instances.length === 0) {
      return;
    }

    const payload = instances.map((instance) => instance.toApi());
    const response = await fetch(this.apiPath, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ [this.key]: payload }),
    });

    if (response.ok) {
      this.#reset();
    } else {
      const body = (await response.json()) as ApiErrorDetails;
      throw new SaveError(this.key, response, body);
    }
  }

  #reset(): void {
    this.#storage = {};
    this.#newInstances = [];
    this.#snapshots = {};
  }

  #serialize(instance: TModel): string {
    return JSON.stringify(instance.toApi());
  }

  #isDirty(instance: TModel): boolean {
    if (instance.id === undefined) return true;
    const snapshot = this.#snapshots[instance.id];
    if (!snapshot) return true;
    return snapshot !== this.#serialize(instance);
  }
}
