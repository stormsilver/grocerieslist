import {
  createContext,
  use,
  useMemo,
  useState,
  type Dispatch,
  type PropsWithChildren,
  type SetStateAction,
} from 'react';
import type { Store } from '../models/Store';

export interface CurrentStoreContextValue {
  currentStore: Store | null;
  setCurrentStore: Dispatch<SetStateAction<Store | null>>;
}

const CurrentStoreContext = createContext<CurrentStoreContextValue | null>(null);

export const useCurrentStore = (): CurrentStoreContextValue => {
  const context = use(CurrentStoreContext);
  if (!context) {
    throw new Error('useCurrentStore must be used within a CurrentStoreProvider');
  }
  return context;
};

export const CurrentStoreProvider = ({ children }: PropsWithChildren) => {
  const [currentStore, setCurrentStore] = useState<Store | null>(null);

  const value = useMemo<CurrentStoreContextValue>(
    () => ({
      currentStore,
      setCurrentStore,
    }),
    [currentStore]
  );

  return <CurrentStoreContext value={value}>{children}</CurrentStoreContext>;
};
