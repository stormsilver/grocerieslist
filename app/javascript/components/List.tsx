import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { UNCATEGORIZED_CATEGORY_ID } from '../api/Api';
import { useApi } from '../contexts/ApiContext';
import type { Category as CategoryModel } from '../models/Category';
import type { Item as ItemModel } from '../models/Item';
import type { RecordId } from '../types/api';
import { sortByName } from '../util';
import { AddCategoryButton } from './AddCategoryButton';
import { Item } from './Item';
import { PageHeader } from './PageHeader';
import { Search } from './Search';
import { SortableLists, type ReorderProps } from './SortableLists';
import { Category } from './list/Category';

interface AllItemsListProps {
  itemsByCategory: Record<number, ItemModel[]>;
  categories: CategoryModel[];
  collapsedCategories: Record<RecordId, boolean>;
  setCollapsedCategories: Dispatch<SetStateAction<Record<RecordId, boolean>>>;
}

const buildSortedItems = (
  sortedCategoryIds: number[],
  itemsByCategory: Record<number, ItemModel[]>
): Record<number, ItemModel[]> => {
  const result: Record<number, ItemModel[]> = {};
  sortedCategoryIds.forEach((categoryId) => {
    result[categoryId] = [...(itemsByCategory[categoryId] ?? [])].sort(sortByName);
  });
  return result;
};

const AllItemsList = ({
  itemsByCategory,
  categories,
  collapsedCategories,
  setCollapsedCategories,
}: AllItemsListProps) => {
  const { sync } = useApi();

  const sortedCategoryIds = useMemo(
    () =>
      [...categories]
        .sort(sortByName)
        .map((category) => category.id)
        .filter((id): id is number => typeof id === 'number'),
    [categories]
  );
  const allItems = useMemo(() => Object.values(itemsByCategory).flat(), [itemsByCategory]);

  const [sortedItems, setSortedItems] = useState<Record<number, ItemModel[]>>(() =>
    buildSortedItems(sortedCategoryIds, itemsByCategory)
  );
  const [prevSource, setPrevSource] = useState({ sortedCategoryIds, itemsByCategory });

  if (prevSource.sortedCategoryIds !== sortedCategoryIds || prevSource.itemsByCategory !== itemsByCategory) {
    setPrevSource({ sortedCategoryIds, itemsByCategory });
    setSortedItems(buildSortedItems(sortedCategoryIds, itemsByCategory));
  }

  const onReordering = (d: ReorderProps<ItemModel>) => {
    if (d.activeContainerId === d.overContainerId) return;

    const activeContainerId = Number(d.activeContainerId);
    const overContainerId = Number(d.overContainerId);
    const { activeItem } = d;

    const activeItems = sortedItems[activeContainerId] ?? [];
    const overItems = sortedItems[overContainerId] ?? [];
    const newActiveItems = activeItems.filter((item) => item.id !== activeItem.id);
    const newOverItems = [...overItems, activeItem].sort(sortByName);

    activeItem.categoryId = overContainerId === UNCATEGORIZED_CATEGORY_ID ? null : overContainerId;
    setSortedItems({ ...sortedItems, [activeContainerId]: newActiveItems, [overContainerId]: newOverItems });
  };

  const onReordered = (_reorderProps: ReorderProps<ItemModel>) => {
    sync();
  };

  const onToggleCollapse = (categoryId: RecordId) => {
    setCollapsedCategories((prev) => ({ ...prev, [categoryId]: !(prev[categoryId] ?? true) }));
  };

  const itemIdsByContainer = useMemo<Record<RecordId, RecordId[]>>(
    () =>
      Object.fromEntries(
        sortedCategoryIds.map((categoryId) => {
          const items = sortedItems[categoryId] ?? [];
          const isCollapsed = collapsedCategories[categoryId] ?? true;
          const itemIds = isCollapsed ? [] : items.map((item) => item.id ?? item.itemId);
          return [categoryId, itemIds];
        })
      ),
    [sortedCategoryIds, sortedItems, collapsedCategories]
  );

  const categorySections = sortedCategoryIds.flatMap((categoryId) => {
    const category = categories.find((c) => c.id === categoryId);
    if (!category) return [];
    const items = sortedItems[categoryId] ?? [];
    return [
      <Category
        key={categoryId}
        category={category}
        items={items}
        collapsed={collapsedCategories[categoryId] ?? true}
        onToggleCollapse={onToggleCollapse}
      />,
    ];
  });

  return (
    <SortableLists
      dragOverlayComponent={Item}
      allItems={allItems}
      itemsByContainer={itemIdsByContainer}
      onReordering={onReordering}
      onReordered={onReordered}
    >
      {categorySections}
    </SortableLists>
  );
};

export const List = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const { api } = useApi();
  const { data: categories } = useQuery(api.getCategories());
  const { data: itemsByCategory } = useQuery(api.getItemsByCategory());
  const [collapsedCategories, setCollapsedCategories] = useState<Record<RecordId, boolean>>({});

  const filteredItemsByCategory = useMemo<Record<number, ItemModel[]>>(() => {
    if (!itemsByCategory) return {};
    if (searchTerm.length === 0) return itemsByCategory;

    const lowerSearch = searchTerm.toLowerCase();
    return Object.fromEntries(
      Object.entries(itemsByCategory).map(([categoryId, items]) => [
        Number(categoryId),
        items.filter((item) => item.name.toLowerCase().includes(lowerSearch)),
      ])
    );
  }, [itemsByCategory, searchTerm]);

  if (!itemsByCategory || !categories) return null;

  const onSearch = (newSearchTerm: string) => {
    setSearchTerm(newSearchTerm);
  };

  const anyCollapsed = categories.some((category) =>
    category.id !== undefined ? (collapsedCategories[category.id] ?? true) : false
  );
  const targetCollapsedValue = !anyCollapsed;

  const toggleAllCategories = () => {
    const nextCollapsedState = Object.fromEntries(
      categories
        .filter((category): category is CategoryModel & { id: number } => category.id !== undefined)
        .map((category) => [category.id, targetCollapsedValue])
    );
    setCollapsedCategories(nextCollapsedState);
  };

  const toggleAllIcon = anyCollapsed ? 'bi-arrows-expand' : 'bi-arrows-collapse';
  const toggleAllLabel = anyCollapsed ? 'Expand all categories' : 'Collapse all categories';

  return (
    <div className="list-page">
      <PageHeader>
        <div className="col flex-grow-1">
          <Search onSearch={onSearch} searchTerm={searchTerm} />
        </div>
        <div className="col-auto flex-shrink-0 justify-content-end d-flex gap-2 align-items-center">
          <button
            type="button"
            className="btn"
            onClick={toggleAllCategories}
            aria-label={toggleAllLabel}
            title={toggleAllLabel}
          >
            <i className={`bi ${toggleAllIcon}`} aria-hidden="true"></i>
          </button>
          <AddCategoryButton />
        </div>
      </PageHeader>

      <AllItemsList
        categories={categories}
        itemsByCategory={filteredItemsByCategory}
        collapsedCategories={collapsedCategories}
        setCollapsedCategories={setCollapsedCategories}
      />
    </div>
  );
};
