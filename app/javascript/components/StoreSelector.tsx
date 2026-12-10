import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, type ChangeEvent } from 'react';
import { useApi } from '../contexts/ApiContext';
import { useCurrentStore } from '../contexts/CurrentStoreContext';
import { sortByName } from '../util';

export const StoreSelector = () => {
  const { currentStore, setCurrentStore } = useCurrentStore();
  const { data: stores } = useQuery(useApi().api.getStores());

  useEffect(() => {
    const firstStore = stores?.[0];
    if (firstStore && !currentStore) {
      setCurrentStore(firstStore);
    }
  }, [stores, currentStore, setCurrentStore]);

  const options = useMemo(
    () =>
      !stores || stores.length === 0
        ? [<option key={0} value={0}></option>]
        : stores.sort(sortByName).map((store) => (
            <option key={store.id} value={store.id}>
              {store.name}
            </option>
          )),
    [stores]
  );

  if (!stores) return null;

  const onSelect = (e: ChangeEvent<HTMLSelectElement>) => {
    const store = stores.find((s) => s.id === parseInt(e.target.value, 10)) ?? null;
    setCurrentStore(store);
  };

  return (
    <select className="form-select" value={currentStore?.id ?? ''} onChange={onSelect}>
      {options}
    </select>
  );
};
