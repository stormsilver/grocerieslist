import { useDroppable } from '@dnd-kit/core';
import type { Category as CategoryModel } from '../../models/Category';
import type { Item as ItemModel } from '../../models/Item';
import type { RecordId } from '../../types/api';
import { AddItemButton } from '../AddItemButton';
import { SectionHeader } from '../SectionHeader';
import { SortableItem } from '../SortableItem';
import { SortableList } from '../SortableList';

export interface CategoryProps {
  category: CategoryModel;
  collapsed: boolean;
  onToggleCollapse: (categoryId: RecordId) => void;
  items: ItemModel[];
}

export const Category = ({ category, collapsed, onToggleCollapse, items }: CategoryProps) => {
  const categoryId = category.id ?? '';
  const { setNodeRef: setHeaderNodeRef, isOver: isHeaderOver } = useDroppable({
    id: `category-header-${String(categoryId)}`,
    data: { containerId: categoryId, type: 'category-header' },
    disabled: !collapsed,
  });

  const toggleCollapse = () => {
    if (category.id !== undefined) {
      onToggleCollapse(category.id);
    }
  };

  const highlightHeader = collapsed && isHeaderOver;

  return (
    <div>
      <SectionHeader
        ref={setHeaderNodeRef}
        title={category.name}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        dragOver={highlightHeader}
      >
        <AddItemButton category={category} />
      </SectionHeader>

      <div className="container-fluid">
        <SortableList
          containerId={categoryId}
          collapsed={collapsed}
          items={items}
          sortableItemComponent={SortableItem}
        />
      </div>
    </div>
  );
};
