import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GroceriesChannelMessage } from '../../types/cable';

let receivedMessage: ((message: GroceriesChannelMessage) => void) | undefined;
const unsubscribe = vi.fn();
const disconnect = vi.fn();

vi.mock('@rails/actioncable', () => ({
  createConsumer: () => ({
    subscriptions: {
      create: (_params: { channel: string }, callbacks: { received: (message: GroceriesChannelMessage) => void }) => {
        receivedMessage = callbacks.received;
        return { unsubscribe };
      },
    },
    disconnect,
  }),
}));

import { ApiProvider } from '../ApiContext';

const renderWithClient = () => {
  const queryClient = new QueryClient();
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider>
        <div>child</div>
      </ApiProvider>
    </QueryClientProvider>
  );

  return { invalidateSpy, ...utils };
};

describe('ApiProvider', () => {
  it('invalidates queries on Action Cable messages', () => {
    const { invalidateSpy } = renderWithClient();

    expect(receivedMessage).toBeDefined();

    act(() => receivedMessage?.({ type: 'items', updates: [], deletes: [] }));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['items-by-category'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['items-by-store'] });

    act(() => receivedMessage?.({ type: 'store_items', updates: [], deletes: [] }));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['items-by-store'] });

    act(() => receivedMessage?.({ type: 'categories', updates: [], deletes: [] }));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['items-by-category'] });

    act(() => receivedMessage?.({ type: 'stores', updates: [], deletes: [] }));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['stores'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['items-by-store'] });
  });

  it('disconnects on unmount', () => {
    const { unmount } = renderWithClient();

    unmount();

    expect(unsubscribe).toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
  });
});
