import { arrayMove } from '@dnd-kit/sortable';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useApi } from '../contexts/ApiContext';
import { useCurrentStore } from '../contexts/CurrentStoreContext';
import type { Store } from '../models/Store';
import { StoreItem } from '../models/StoreItem';
import type { RecordId } from '../types/api';
import { sortByName } from '../util';
import { Item } from './Item';
import { PageHeader } from './PageHeader';
import { SortableLists, type ReorderProps } from './SortableLists';
import { StoreSelector } from './StoreSelector';
import { NeededItemsToggle } from './shop/NeededItemsToggle';
import { ShopItems } from './shop/ShopItems';

type ShopContainerId = 'current-ordered' | 'current-unordered' | 'other-stores';
type SortedShopItems = Record<ShopContainerId, StoreItem[]>;

interface ShoppingListProps {
  currentStore: Store;
  itemsByStore: Record<string, StoreItem[]>;
  generatedItemIds: RecordId[] | null;
}

const isShopContainerId = (id: RecordId): id is ShopContainerId =>
  id === 'current-ordered' || id === 'current-unordered' || id === 'other-stores';

const compareByOrder = (a: StoreItem, b: StoreItem): number => {
  const diff = (a.order ?? 0) - (b.order ?? 0);
  return diff === 0 ? sortByName(a, b) : diff;
};

const reorderVisibleItems = (
  orderedItems: StoreItem[],
  activeItem: StoreItem,
  overItem: StoreItem | undefined
): StoreItem[] => {
  const activeIndex = orderedItems.findIndex((item) => item.id === activeItem.id);
  const fallbackIndex = Math.max(orderedItems.length - 1, 0);
  const overIndex = overItem ? orderedItems.findIndex((item) => item.id === overItem.id) : fallbackIndex;
  const normalizedActiveIndex = activeIndex === -1 ? fallbackIndex : activeIndex;
  const normalizedOverIndex = overIndex === -1 ? fallbackIndex : overIndex;
  return arrayMove(orderedItems, normalizedActiveIndex, normalizedOverIndex);
};

const assignOrder = (orderedItems: StoreItem[]): void => {
  orderedItems.forEach((item, index) => {
    item.order = index + 1;
  });
};

const insertIntoFullOrder = (
  fullOrderedItems: StoreItem[],
  visibleOrderedItems: StoreItem[],
  activeItem: StoreItem
): StoreItem[] => {
  const orderedItems = fullOrderedItems.filter((item) => item.itemId !== activeItem.itemId);
  const activeIndex = visibleOrderedItems.findIndex((item) => item.id === activeItem.id);

  if (activeIndex === -1) {
    return orderedItems;
  }

  const nextVisibleItem = visibleOrderedItems[activeIndex + 1];
  const previousVisibleItem = visibleOrderedItems[activeIndex - 1];
  let insertionIndex = orderedItems.length;

  if (nextVisibleItem) {
    const nextIndex = orderedItems.findIndex((item) => item.itemId === nextVisibleItem.itemId);
    if (nextIndex !== -1) insertionIndex = nextIndex;
  } else if (previousVisibleItem) {
    const previousIndex = orderedItems.findIndex((item) => item.itemId === previousVisibleItem.itemId);
    if (previousIndex !== -1) insertionIndex = previousIndex + 1;
  }

  orderedItems.splice(insertionIndex, 0, activeItem);
  assignOrder(orderedItems);
  return orderedItems;
};

const buildSortedShopItems = (
  currentStoreId: RecordId | undefined,
  itemsByStore: Record<string, StoreItem[]>,
  generatedItemIds: RecordId[] | null
): SortedShopItems => {
  const currentStoreKey = String(currentStoreId);
  const filterGeneratedItems = (items: StoreItem[]) =>
    generatedItemIds === null ? items : items.filter((item) => generatedItemIds.includes(item.itemId));
  const currentStoreItems = filterGeneratedItems(itemsByStore[currentStoreKey] ?? []);
  const otherStoreItems = filterGeneratedItems(
    Object.entries(itemsByStore).flatMap(([storeId, storeItems]) => (storeId === currentStoreKey ? [] : storeItems))
  );

  return {
    'current-ordered': currentStoreItems.filter((item) => Boolean(item.order)).sort(compareByOrder),
    'current-unordered': currentStoreItems.filter((item) => !item.order).sort(sortByName),
    'other-stores': otherStoreItems
      .filter((item) => !currentStoreItems.some((currentStoreItem) => currentStoreItem.item?.id === item.item?.id))
      .filter((item, index, self) => self.findIndex((i) => i.item?.id === item.item?.id) === index)
      .sort(sortByName),
  };
};

const ShoppingList = ({ currentStore, itemsByStore, generatedItemIds }: ShoppingListProps) => {
  const { sync, api } = useApi();

  const allItems = useMemo(() => {
    return Object.entries(itemsByStore).flatMap(([_storeId, storeItems]) => storeItems);
  }, [itemsByStore]);

  const [sortedItems, setSortedItems] = useState<SortedShopItems>(() =>
    buildSortedShopItems(currentStore.id, itemsByStore, generatedItemIds)
  );
  const [prevSource, setPrevSource] = useState({
    storeId: currentStore.id,
    itemsByStore,
    generatedItemIds,
  });

  if (
    prevSource.storeId !== currentStore.id ||
    prevSource.itemsByStore !== itemsByStore ||
    prevSource.generatedItemIds !== generatedItemIds
  ) {
    setPrevSource({ storeId: currentStore.id, itemsByStore, generatedItemIds });
    setSortedItems(buildSortedShopItems(currentStore.id, itemsByStore, generatedItemIds));
  }

  const itemIdsByContainer = useMemo<Record<RecordId, RecordId[]>>(
    () =>
      Object.fromEntries(
        Object.entries(sortedItems).map(([containerId, items]) => [
          containerId,
          items.map((item) => item.id ?? item.itemId),
        ])
      ),
    [sortedItems]
  );

  const onReordering = (d: ReorderProps<StoreItem>) => {
    if (!isShopContainerId(d.activeContainerId) || !isShopContainerId(d.overContainerId)) return;

    const { activeContainerId, overContainerId, activeItem, overItem } = d;
    const isMovingToNewContainer = activeContainerId !== overContainerId;
    const validMove =
      activeContainerId === 'current-ordered' ||
      (isMovingToNewContainer && overContainerId === 'current-ordered') ||
      (isMovingToNewContainer && overContainerId === 'other-stores');
    if (!validMove) return;

    setSortedItems((prevSortedItems) => {
      const newItems: SortedShopItems = {
        ...prevSortedItems,
      };

      if (isMovingToNewContainer) {
        newItems[activeContainerId] = prevSortedItems[activeContainerId].filter((item) => item.id !== activeItem.id);
        newItems[overContainerId] = [...prevSortedItems[overContainerId], activeItem];

        switch (overContainerId) {
          case 'current-ordered':
            if (activeItem.store?.id !== currentStore.id) {
              activeItem.markForNew();
            }
            activeItem.unmarkForDeletion();
            newItems['current-ordered'] = reorderVisibleItems(newItems['current-ordered'], activeItem, overItem);
            break;
          case 'current-unordered':
            activeItem.unmarkForDeletion();
            break;
          case 'other-stores':
            activeItem.unmarkForNew();
            activeItem.markForDeletion();
            break;
          default:
            break;
        }
        return newItems;
      }

      if (overContainerId === 'current-ordered') {
        newItems['current-ordered'] = reorderVisibleItems(newItems['current-ordered'], activeItem, overItem);
        return newItems;
      }

      return prevSortedItems;
    });
  };

  const onReordered = (d: ReorderProps<StoreItem>) => {
    const { activeItem } = d;

    const currentStoreKey = String(currentStore.id);
    const fullOrderedItems = (itemsByStore[currentStoreKey] ?? [])
      .filter((item) => Boolean(item.order))
      .sort(compareByOrder);

    if (d.overContainerId === 'current-ordered') {
      insertIntoFullOrder(fullOrderedItems, sortedItems['current-ordered'], activeItem);
    } else if (d.activeContainerId === 'current-ordered') {
      const remainingOrderedItems = fullOrderedItems.filter((item) => item.itemId !== activeItem.itemId);
      assignOrder(remainingOrderedItems);
      if (d.overContainerId === 'current-unordered') {
        activeItem.order = null;
      }
    }

    if (activeItem.isMarkedForNew) {
      api.createStoreItem(
        new StoreItem({
          item: activeItem.item,
          order: activeItem.order,
          store: currentStore,
        })
      );
    }

    sync();
  };

  return (
    <SortableLists
      dragOverlayComponent={Item}
      allItems={allItems}
      itemsByContainer={itemIdsByContainer}
      onReordering={onReordering}
      onReordered={onReordered}
    >
      <ShopItems
        items={sortedItems['current-ordered']}
        containerId="current-ordered"
        neededItemsOnly={false}
        title="In order"
      />

      <ShopItems
        items={sortedItems['current-unordered']}
        containerId="current-unordered"
        neededItemsOnly={false}
        title="Unordered"
      />

      <ShopItems
        items={sortedItems['other-stores']}
        containerId="other-stores"
        neededItemsOnly={false}
        title="Not at this store"
      />
    </SortableLists>
  );
};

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
