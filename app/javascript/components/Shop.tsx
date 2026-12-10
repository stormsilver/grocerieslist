import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../contexts/ApiContext';
import { useCurrentStore } from '../contexts/CurrentStoreContext';
import type { RecordId } from '../types/api';
import { PageHeader } from './PageHeader';
import { StoreSelector } from './StoreSelector';
import { NeededItemsToggle } from './shop/NeededItemsToggle';
import { ShoppingList } from './shop/ShoppingList';

const NoStoreSelected = () => {
  return <div className="container-fluid display-6 text-center mt-4">Please select a store</div>;
};

export const Shop = () => {
  const { currentStore } = useCurrentStore();
  const [generatedItemIds, setGeneratedItemIds] = useState<RecordId[] | null>(null);
  const { data: itemsByStore } = useQuery(useApi().api.getItemsByStore());

  if (!itemsByStore) {
    return null;
  }

  const onToggleNeededItems = () => {
    setGeneratedItemIds((prev) =>
      prev === null
        ? [
            ...new Set(
              Object.values(itemsByStore)
                .flat()
                .filter((item) => item.needed)
                .map((item) => item.itemId)
            ),
          ]
        : null
    );
  };

  const neededItemsOnly = generatedItemIds !== null;

  return (
    <div className="shop-page">
      <PageHeader>
        <div className="col-8">
          <StoreSelector />
        </div>
        <div className="col-4">
          <NeededItemsToggle neededItemsOnly={neededItemsOnly} onToggle={onToggleNeededItems} />
        </div>
      </PageHeader>

      {currentStore ? (
        <ShoppingList currentStore={currentStore} itemsByStore={itemsByStore} generatedItemIds={generatedItemIds} />
      ) : (
        <NoStoreSelected />
      )}
    </div>
  );
};
