import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
// import { AddItemButton } from './AddItemButton';
import { Search } from './Search';
import { Category } from './list/Category';
import { Item } from './Item';
import { useApi } from '../contexts/ApiContext';
import { SortableLists } from './SortableLists';
import { sortByName } from '../util';
import { UNCATEGORIZED_CATEGORY_ID } from '../api/Api';
import { PageHeader } from './PageHeader';
import { AddCategoryButton } from './AddCategoryButton';

const AllItemsList = ({ itemsByCategory, categories, collapsedCategories, setCollapsedCategories }) => {
  const { sync } = useApi();
  const [sortedItems, setSortedItems] = useState({});

  // sort categories by name
  const sortedCategoryIds = useMemo(
    () => [...categories].sort(sortByName).map((category) => category.id),
    [categories]
  );
  const allItems = useMemo(() => Object.values(itemsByCategory).flat(), [itemsByCategory]);

  useEffect(() => {
    // console.log('recomputing List sortedItems');
    // then sort the items in each category by name
    const newSortedItems = {};
    sortedCategoryIds.forEach((categoryId) => {
      newSortedItems[categoryId] = (itemsByCategory[categoryId] || []).sort(sortByName);
    });
    setSortedItems(newSortedItems);
  }, [sortedCategoryIds, itemsByCategory]);

  const onReordering = (d) => {
    // console.log('onReordering: ', d);
    if (d.activeContainerId === d.overContainerId) return;

    const { activeItem, activeContainerId, overContainerId } = d;
    // move item from activeContainerId to overContainerId
    const activeItems = sortedItems[activeContainerId] || [];
    const overItems = sortedItems[overContainerId] || [];
    const newActiveItems = activeItems.filter((item) => item.id !== activeItem.id);
    const newOverItems = [...overItems, activeItem].sort(sortByName);
    // set the new category
    activeItem.categoryId = overContainerId === UNCATEGORIZED_CATEGORY_ID ? null : overContainerId;
    setSortedItems({ ...sortedItems, [activeContainerId]: newActiveItems, [overContainerId]: newOverItems });
  };

  const onReordered = (_reorderProps) => {
    // console.log('onReordered: ', _reorderProps);
    sync();
  };

  const onToggleCollapse = (categoryId) => {
    setCollapsedCategories({ ...collapsedCategories, [categoryId]: !collapsedCategories[categoryId] });
  };

  const itemIdsByContainer = useMemo(
    () =>
      Object.fromEntries(
        sortedCategoryIds.map((categoryId) => {
          const items = sortedItems[categoryId] || [];
          const isCollapsed = collapsedCategories[categoryId];
          const itemIds = isCollapsed ? [] : items.map((item) => item.id);
          return [categoryId, itemIds];
        })
      ),
    [sortedCategoryIds, sortedItems, collapsedCategories]
  );

  const categorySections = sortedCategoryIds.map((categoryId) => {
    const category = categories.find((c) => c.id === categoryId);
    const items = sortedItems[categoryId] || [];
    return (
      <Category
        key={categoryId}
        category={category}
        items={items}
        collapsed={collapsedCategories[category.id]}
        onToggleCollapse={onToggleCollapse}
      />
    );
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
  const [filteredItemsByCategory, setFilteredItemsByCategory] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const { api } = useApi();
  const { data: categories } = useQuery(api.getCategories());
  const { data: itemsByCategory } = useQuery(api.getItemsByCategory());
  const [collapsedCategories, setCollapsedCategories] = useState({});

  useEffect(() => {
    if (!itemsByCategory) return;

    if (searchTerm.length === 0) {
      setFilteredItemsByCategory(itemsByCategory);
      return;
    }

    // do the search by filtering itemsByCategory
    const filteredEntries = Object.entries(itemsByCategory).map(([categoryId, items]) => {
      return [categoryId, items.filter((item) => item.name.toLowerCase().includes(searchTerm.toLowerCase()))];
    });

    setFilteredItemsByCategory(Object.fromEntries(filteredEntries));
  }, [itemsByCategory, searchTerm]);

  useEffect(() => {
    if (!categories) return;

    setCollapsedCategories((prev) => {
      const allCollapsed = Object.fromEntries((categories || []).map((c) => [c.id, true]));
      return { ...allCollapsed, ...prev };
    });
  }, [categories]);

  if (!itemsByCategory || !categories) return null;

  const onSearch = (newSearchTerm) => {
    // console.log('searching for: ', newSearchTerm);
    setSearchTerm(newSearchTerm);
  };

  const anyCollapsed = categories.some((category) => collapsedCategories[category.id]);
  const targetCollapsedValue = !anyCollapsed;

  const toggleAllCategories = () => {
    const nextCollapsedState = Object.fromEntries(categories.map((category) => [category.id, targetCollapsedValue]));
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
