import { cleanup, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ListableItem } from '../../types/api';
import { SortableList } from '../SortableList';

vi.mock('@dnd-kit/core', () => ({
  useDroppable: () => ({ setNodeRef: vi.fn(), isOver: true }),
}));

vi.mock('@dnd-kit/sortable', () => ({
  SortableContext: ({ children }: PropsWithChildren) => <div>{children}</div>,
  verticalListSortingStrategy: {},
}));

const ItemStub = ({ item }: { item: ListableItem }) => <div>{item.name}</div>;

describe('SortableList', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders items and placeholder when empty', () => {
    const { rerender } = render(
      <SortableList
        containerId="a"
        collapsed={false}
        items={[] as ListableItem[]}
        sortableItemComponent={ItemStub}
        neededItemsOnly={false}
      />
    );

    expect(document.querySelector('.sortable-list__placeholder')).toBeInTheDocument();

    rerender(
      <SortableList
        containerId="a"
        collapsed={false}
        items={[{ id: 1, itemId: 1, name: 'Milk', needed: true }]}
        sortableItemComponent={ItemStub}
        neededItemsOnly={false}
      />
    );

    expect(screen.getByText('Milk')).toBeInTheDocument();
  });

  it('renders nothing when collapsed', () => {
    render(
      <SortableList
        containerId="a"
        collapsed={true}
        items={[{ id: 1, itemId: 1, name: 'Milk', needed: true }]}
        sortableItemComponent={ItemStub}
        neededItemsOnly={false}
      />
    );

    expect(screen.queryByText('Milk')).toBeNull();
  });
});
