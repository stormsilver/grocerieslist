import type { StoreItem } from '../../models/StoreItem';
import type { RecordId } from '../../types/api';
import { SectionHeader } from '../SectionHeader';
import { SortableItem } from '../SortableItem';
import { SortableList } from '../SortableList';

export interface ShopItemsProps {
  containerId: RecordId;
  items: StoreItem[];
  neededItemsOnly: boolean;
  title: string;
}

export const ShopItems = ({ containerId, items, neededItemsOnly, title }: ShopItemsProps) => {
  return (
    <div>
      <SectionHeader title={title} />
      <div className="container-fluid">
        <SortableList
          containerId={containerId}
          items={items}
          sortableItemComponent={SortableItem}
          neededItemsOnly={neededItemsOnly}
        />
      </div>
    </div>
  );
};
