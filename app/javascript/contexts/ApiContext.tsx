import { createConsumer } from '@rails/actioncable';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useRef, type PropsWithChildren } from 'react';
import { useDebounceCallback } from 'usehooks-ts';
import { Api } from '../api/Api';
import { hasActiveDrag, runAfterDrag } from '../drag/DragMonitor';
import type { GroceriesChannelMessage } from '../types/cable';

export interface SyncState {
  isSyncing: boolean;
  isError: boolean;
  isSuccess: boolean;
}

export interface ApiContextValue {
  api: Api;
  sync: () => void;
  syncState: SyncState;
  save: () => Promise<void>;
}

const ApiContext = createContext<ApiContextValue | null>(null);

export const useApi = (): ApiContextValue => {
  const context = use(ApiContext);
  if (!context) {
    throw new Error('useApi must be used within an ApiProvider');
  }
  return context;
};

const api = new Api();

export const ApiProvider = ({ children }: PropsWithChildren) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const consumer = createConsumer();
    const subscription = consumer.subscriptions.create(
      { channel: 'GroceriesChannel' },
      {
        received: (message: GroceriesChannelMessage) => {
          switch (message.type) {
            case 'items':
              void queryClient.invalidateQueries({ queryKey: api.getItemsByCategory().queryKey });
              void queryClient.invalidateQueries({ queryKey: api.getItemsByStore().queryKey });
              break;
            case 'store_items':
              void queryClient.invalidateQueries({ queryKey: api.getItemsByStore().queryKey });
              break;
            case 'categories':
              void queryClient.invalidateQueries({ queryKey: api.getCategories().queryKey });
              void queryClient.invalidateQueries({ queryKey: api.getItemsByCategory().queryKey });
              break;
            case 'stores':
              void queryClient.invalidateQueries({ queryKey: api.getStores().queryKey });
              void queryClient.invalidateQueries({ queryKey: api.getItemsByStore().queryKey });
              break;
            default:
              break;
          }
        },
      }
    );

    return () => {
      subscription.unsubscribe();
      consumer.disconnect();
    };
  }, [queryClient]);

  const {
    mutateAsync: performSync,
    isPending: isSyncPending,
    isError: isSyncError,
    isSuccess: isSyncSuccess,
  } = useMutation({
    mutationFn: api.synchronize,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: api.getItemsByCategory().queryKey });
      void queryClient.invalidateQueries({ queryKey: api.getItemsByStore().queryKey });
    },
  });

  const {
    mutateAsync: performSave,
    isPending: isSavePending,
    isError: isSaveError,
    isSuccess: isSaveSuccess,
  } = useMutation({
    mutationFn: api.save,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: api.getStores().queryKey });
      void queryClient.invalidateQueries({ queryKey: api.getCategories().queryKey });
      void queryClient.invalidateQueries({ queryKey: api.getItemsByCategory().queryKey });
      void queryClient.invalidateQueries({ queryKey: api.getItemsByStore().queryKey });
    },
  });

  const syncState = useMemo<SyncState>(
    () => ({
      isSyncing: isSyncPending || isSavePending,
      isError: isSyncError || isSaveError,
      isSuccess: isSyncSuccess || isSaveSuccess,
    }),
    [isSyncPending, isSavePending, isSyncError, isSaveError, isSyncSuccess, isSaveSuccess]
  );

  const scheduleSyncRef = useRef<() => void>(() => {});
  const schedulePerformSync = useDebounceCallback(() => {
    if (hasActiveDrag()) {
      runAfterDrag(() => {
        scheduleSyncRef.current();
      });
      return;
    }

    void performSync();
  }, 1000);

  useEffect(() => {
    scheduleSyncRef.current = schedulePerformSync;
  }, [schedulePerformSync]);

  const sync = useCallback(() => {
    schedulePerformSync();
  }, [schedulePerformSync]);

  const save = useCallback(() => performSave().then(() => performSync()), [performSave, performSync]);

  const contextValue = useMemo<ApiContextValue>(() => ({ api, sync, syncState, save }), [sync, syncState, save]);

  return <ApiContext value={contextValue}>{children}</ApiContext>;
};
