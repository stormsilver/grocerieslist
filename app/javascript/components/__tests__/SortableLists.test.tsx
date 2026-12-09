import { act, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { ListableItem } from '../../types/api';
import { SortableLists } from '../SortableLists';

interface MockDndContextProps extends PropsWithChildren {
  onDragStart: (event: unknown) => void;
  onDragOver: (event: unknown) => void;
  onDragEnd: (event: unknown) => void;
  collisionDetection: (args: unknown) => unknown[];
}

const notifyDragStart = vi.fn();
const notifyDragEnd = vi.fn();
let latestProps: MockDndContextProps | null = null;
let pointerWithin: Mock<(...args: unknown[]) => unknown[]>;
let rectIntersection: Mock<(...args: unknown[]) => unknown[]>;
let getFirstCollision: Mock<(...args: unknown[]) => unknown>;
let closestCenter: Mock<(...args: unknown[]) => unknown[]>;

vi.mock('../../drag/DragMonitor', () => ({
  notifyDragStart: () => {
    notifyDragStart();
  },
  notifyDragEnd: () => {
    notifyDragEnd();
  },
}));

vi.mock('@dnd-kit/core', () => ({
  DragOverlay: ({ children }: PropsWithChildren) => <div data-testid="drag-overlay">{children}</div>,
  DndContext: ({ children, ...props }: MockDndContextProps) => {
    latestProps = props;
    return <div data-testid="dnd-context">{children}</div>;
  },
  MouseSensor: function MouseSensor() {},
  TouchSensor: function TouchSensor() {},
  useSensor: () => ({}),
  useSensors: () => [],
  MeasuringStrategy: { Always: 'always' },
  pointerWithin: (...args: unknown[]) => pointerWithin(...args),
  rectIntersection: (...args: unknown[]) => rectIntersection(...args),
  getFirstCollision: (...args: unknown[]) => getFirstCollision(...args),
  closestCenter: (...args: unknown[]) => closestCenter(...args),
}));

vi.mock('@dnd-kit/modifiers', () => ({
  restrictToVerticalAxis: () => {},
}));

describe('SortableLists', () => {
  beforeEach(() => {
    window.scrollBy = vi.fn();
    window.requestAnimationFrame = vi.fn(() => 1);
    window.cancelAnimationFrame = vi.fn();
    pointerWithin = vi.fn(() => []);
    rectIntersection = vi.fn(() => []);
    getFirstCollision = vi.fn(() => null);
    closestCenter = vi.fn(() => [{ id: 'child-1' }]);
  });

  it('handles drag lifecycle events', () => {
    const onReordering = vi.fn();
    const onReordered = vi.fn();
    const allItems: ListableItem[] = [
      { id: '1', itemId: '1', name: 'Milk', needed: true },
      { id: '2', itemId: '2', name: 'Eggs', needed: false },
    ];

    render(
      <SortableLists
        dragOverlayComponent={({ item }) => <div>{item.name}</div>}
        allItems={allItems}
        itemsByContainer={{ a: ['1'], b: ['2'] }}
        onReordering={onReordering}
        onReordered={onReordered}
      >
        <div>Child</div>
      </SortableLists>
    );

    act(() => {
      latestProps?.onDragStart({
        active: {
          id: '1',
          data: { current: { containerId: 'a' } },
          rect: { current: { initial: null, translated: null } },
        },
      });
    });

    expect(notifyDragStart).toHaveBeenCalled();
    expect(screen.getByTestId('drag-overlay')).toHaveTextContent('Milk');

    act(() => {
      latestProps?.onDragOver({
        active: {
          id: '1',
          data: { current: { containerId: 'a' } },
          rect: { current: { initial: null, translated: null } },
        },
        over: { id: '2', data: { current: { containerId: 'b' } } },
      });
    });

    expect(onReordering).toHaveBeenCalled();

    act(() => {
      latestProps?.onDragEnd({
        active: {
          id: '1',
          data: { current: { containerId: 'a' } },
          rect: { current: { initial: null, translated: null } },
        },
        over: { id: '2', data: { current: { containerId: 'b' } } },
      });
    });

    expect(onReordered).toHaveBeenCalled();
    expect(notifyDragEnd).toHaveBeenCalled();
  });

  it('ignores drag over with same item', () => {
    const onReordering = vi.fn();
    render(
      <SortableLists
        dragOverlayComponent={() => null}
        allItems={[{ id: '1', itemId: '1', name: 'Milk', needed: true }]}
        itemsByContainer={{ a: ['1'] }}
        onReordering={onReordering}
        onReordered={() => {}}
      >
        <div>Child</div>
      </SortableLists>
    );

    act(() => {
      latestProps?.onDragOver({
        active: {
          id: '1',
          data: { current: { containerId: 'a' } },
          rect: { current: { initial: null, translated: null } },
        },
        over: { id: '1', data: { current: { containerId: 'a' } } },
      });
    });

    expect(onReordering).not.toHaveBeenCalled();
  });

  it('chooses child collision when dragging over a container', () => {
    const allItems: ListableItem[] = [{ id: '1', itemId: '1', name: 'Milk', needed: true }];

    render(
      <SortableLists
        dragOverlayComponent={() => null}
        allItems={allItems}
        itemsByContainer={{ a: ['1'] }}
        onReordering={() => {}}
        onReordered={() => {}}
      >
        <div>Child</div>
      </SortableLists>
    );

    pointerWithin.mockReturnValue([{ id: 'container-a' }]);
    getFirstCollision.mockReturnValue('container-a');

    const result = latestProps?.collisionDetection({
      active: { id: '1' },
      droppableContainers: [
        { id: 'container-a', data: { current: { containerId: 'a' } } },
        { id: '1', data: { current: { sortable: { containerId: 'a' } } } },
      ],
    });

    expect(result).toEqual([{ id: 'child-1' }]);
  });
});
