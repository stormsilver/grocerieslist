import { SortableLists, type ReorderProps } from '../SortableLists';
import { ShopItems } from './ShopItems';
import { Item } from '../Item';
import { useMemo, useState } from 'react';
import { sortByName } from '../../util';
import type { Store } from '../../models/Store';
import { arrayMove } from '@dnd-kit/sortable';
import { StoreItem } from '../../models/StoreItem';
import type { RecordId } from '../../types/api';
import { useApi } from '../../contexts/ApiContext';

interface ShoppingListProps {
  currentStore: Store;
  itemsByStore: Record<string, StoreItem[]>;
  generatedItemIds: RecordId[] | null;
}
type ShopContainerId = 'current-ordered' | 'other-stores';
type SortedShopItems = Record<ShopContainerId, StoreItem[]>;

const assignOrder = (orderedItems: StoreItem[]): void => {
  orderedItems.forEach((item, index) => {
    item.order = index + 1;
  });
};
const isShopContainerId = (id: RecordId): id is ShopContainerId => id === 'current-ordered' || id === 'other-stores';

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
    'other-stores': otherStoreItems
      .filter((item) => !currentStoreItems.some((currentStoreItem) => currentStoreItem.item?.id === item.item?.id))
      .filter((item, index, self) => self.findIndex((i) => i.item?.id === item.item?.id) === index)
      .sort(sortByName),
  };
};

export const ShoppingList = ({ currentStore, itemsByStore, generatedItemIds }: ShoppingListProps) => {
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
        items={sortedItems['other-stores']}
        containerId="other-stores"
        neededItemsOnly={false}
        title="Not at this store"
      />
    </SortableLists>
  );
};
