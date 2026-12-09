import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Store } from '../../models/Store';
import { StoreSelector } from '../StoreSelector';

const setCurrentStore = vi.fn();
let currentStore: Store | null = null;

const createStore = (id: number, name: string): Store => {
  const store = new Store({ name });
  store.id = id;
  return store;
};

const mockStores = [createStore(1, 'Downtown'), createStore(2, 'Uptown')];

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mockStores }),
}));

vi.mock('../../contexts/CurrentStoreContext', () => ({
  useCurrentStore: () => ({ currentStore, setCurrentStore }),
}));

vi.mock('../../contexts/ApiContext', () => ({
  useApi: () => ({ api: { getStores: () => ({}) } }),
}));

describe('StoreSelector', () => {
  beforeEach(() => {
    setCurrentStore.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('defaults to the first store when none selected', () => {
    currentStore = null;
    render(<StoreSelector />);

    expect(setCurrentStore).toHaveBeenCalledWith(mockStores[0]);
  });

  it('updates current store when selection changes', () => {
    currentStore = mockStores[0] ?? null;
    render(<StoreSelector />);

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });

    expect(setCurrentStore).toHaveBeenCalledWith(mockStores[1]);
  });
});
