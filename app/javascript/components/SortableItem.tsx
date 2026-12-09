import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ListableItem } from '../types/api';
import { DragHandle } from './DragHandle';
import { Item } from './Item';

export interface SortableItemProps<T extends ListableItem = ListableItem> {
  item: T;
  neededItemsOnly?: boolean;
}

export const SortableItem = <T extends ListableItem>({ item, neededItemsOnly = false }: SortableItemProps<T>) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id ?? item.itemId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <Item item={item} ref={setNodeRef} style={style} neededItemsOnly={neededItemsOnly}>
      <div {...attributes} {...listeners}>
        <DragHandle />
      </div>
    </Item>
  );
};
