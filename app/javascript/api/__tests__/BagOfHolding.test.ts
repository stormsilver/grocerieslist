import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiModel } from '../../models/ApiModel';
import type { ApiModelPayload } from '../../types/api';
import { BagOfHolding } from '../BagOfHolding';

interface TestDto {
  id: number;
  name: string;
  lockVersion: number;
}

interface TestPayload extends ApiModelPayload {
  name: string;
}

class TestModel extends ApiModel {
  name: string;

  constructor({ name = '', lockVersion }: { name?: string; lockVersion?: number } = {}) {
    super();
    this.name = name;
    this.lockVersion = lockVersion;
  }

  updateFromApi({ id, name, lockVersion }: TestDto): void {
    this.id = id;
    this.name = name;
    this.lockVersion = lockVersion;
  }

  override toApi(): TestPayload {
    return {
      ...super.toApi(),
      name: this.name,
    };
  }
}

describe('BagOfHolding', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock;
  });

  it('saves only dirty and new instances', async () => {
    const bag = new BagOfHolding<TestModel, TestDto>({ apiPath: '/api/tests', key: 'tests', klass: TestModel });

    fetchMock.mockResolvedValueOnce({
      json: vi.fn().mockResolvedValue([
        { id: 1, name: 'Apples', lockVersion: 2 },
        { id: 2, name: 'Bananas', lockVersion: 1 },
      ]),
    } as unknown as Response);

    await bag.fetchAll();

    const apples = bag.findOne(1);
    expect(apples).toBeDefined();
    if (!apples) return;
    apples.name = 'Green Apples';

    const newItem = new TestModel({ name: 'Cherries' });
    bag.createOne(newItem);

    fetchMock.mockResolvedValueOnce({ ok: true } as Response);

    await bag.save();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const request = fetchMock.mock.calls[1]?.[1];
    if (typeof request?.body !== 'string') {
      throw new Error('Expected string request body');
    }
    const body = JSON.parse(request.body) as { tests: TestPayload[] };

    expect(body.tests).toHaveLength(2);
    expect(body.tests).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 1, name: 'Green Apples', lockVersion: 2 }),
        expect.objectContaining({ name: 'Cherries' }),
      ])
    );
  });

  it('skips save when nothing is dirty', async () => {
    const bag = new BagOfHolding<TestModel, TestDto>({ apiPath: '/api/tests', key: 'tests', klass: TestModel });

    fetchMock.mockResolvedValueOnce({
      json: vi.fn().mockResolvedValue([{ id: 1, name: 'Apples', lockVersion: 1 }]),
    } as unknown as Response);

    await bag.fetchAll();
    await bag.save();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports non-empty when only new instances exist', () => {
    const bag = new BagOfHolding<TestModel, TestDto>({ apiPath: '/api/tests', key: 'tests', klass: TestModel });

    bag.createOne(new TestModel({ name: 'Fresh' }));

    expect(bag.isEmpty).toBe(false);
  });
});
