import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import classNames from 'classnames';
import type { ComponentType } from 'react';
import type { ListableItem, RecordId } from '../types/api';

export interface SortableListProps<T extends ListableItem = ListableItem> {
  containerId: RecordId;
  collapsed?: boolean;
  items: T[];
  sortableItemComponent: ComponentType<{ item: T; neededItemsOnly?: boolean }>;
  neededItemsOnly?: boolean;
}

export const SortableList = <T extends ListableItem>({
  containerId,
  collapsed = false,
  items,
  sortableItemComponent: SortableItemComponent,
  neededItemsOnly = false,
}: SortableListProps<T>) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `empty-${String(containerId)}`,
    data: { containerId },
    disabled: collapsed,
  });
  const sortableItems = collapsed ? [] : items.map((item) => item.id ?? item.itemId);

  const containerClassName = classNames('sortable-list', {
    'sortable-list--empty': !collapsed && items.length === 0,
    'sortable-list--drag-over': isOver,
  });

  const renderItems = () => {
    if (collapsed) return null;
    return items.map((item) => (
      <SortableItemComponent key={item.itemId} item={item} neededItemsOnly={neededItemsOnly} />
    ));
  };

  return (
    <SortableContext id={String(containerId)} items={sortableItems} strategy={verticalListSortingStrategy}>
      <div ref={setNodeRef} className={containerClassName}>
        {renderItems()}
        {!collapsed && items.length === 0 ? <div className="sortable-list__placeholder" aria-hidden /> : null}
      </div>
    </SortableContext>
  );
};
