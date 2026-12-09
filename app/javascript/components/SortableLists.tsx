import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  closestCenter,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Over,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { useCallback, useEffect, useRef, useState, type ComponentType, type PropsWithChildren } from 'react';
import { notifyDragEnd, notifyDragStart } from '../drag/DragMonitor';
import type { ListableItem, RecordId } from '../types/api';

const SCROLL_EDGE_THRESHOLD = 160;
const MAX_SCROLL_SPEED = 150;
const SCROLL_ACCELERATION_EXPONENT = 1.35;
const EDGE_INTENSITY_THRESHOLD = 0.995;
const EDGE_TIME_TO_MAX_MS = 1800;
const EDGE_MAX_TIME_MULTIPLIER = 6;

interface DragDataShape {
  sortable?: { containerId: RecordId };
  containerId?: RecordId;
}

interface ScrollState {
  frameId: number | null;
  baseVelocity: number;
  intensity: number;
  holdStartAt: number | null;
}

export interface ReorderProps<T extends ListableItem = ListableItem> {
  activeContainerId: RecordId;
  activeItem: T;
  overContainerId: RecordId;
  overItem: T | undefined;
}

export interface SortableListsProps<T extends ListableItem = ListableItem> extends PropsWithChildren {
  dragOverlayComponent: ComponentType<{ item: T }>;
  allItems: T[];
  itemsByContainer?: Record<RecordId, RecordId[]>;
  onReordering: (props: ReorderProps<T>) => void;
  onReordered: (props: ReorderProps<T>) => void;
}

const getTimestamp = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const extractContainerId = (data: unknown): RecordId | undefined => {
  if (!data || typeof data !== 'object') return undefined;
  const shape = data as DragDataShape;
  return shape.sortable ? shape.sortable.containerId : shape.containerId;
};

const reorderPropsFromDragEvent = <T extends ListableItem>(
  event: { active: Active | null; over: Over | null },
  allItems: T[]
): ReorderProps<T> | null => {
  const { active, over } = event;

  if (!active || !over) return null;

  const activeContainerId = extractContainerId(active.data.current);
  const overContainerId = extractContainerId(over.data.current);
  const activeItem = allItems.find((item) => item.id === active.id);
  const overItem = allItems.find((item) => item.id === over.id);

  if (!activeItem || activeContainerId === undefined || overContainerId === undefined) return null;

  return {
    activeContainerId,
    activeItem,
    overContainerId,
    overItem,
  };
};

export const SortableLists = <T extends ListableItem>({
  dragOverlayComponent: DragOverlayItem,
  allItems,
  itemsByContainer = {},
  onReordering,
  onReordered,
  children,
}: SortableListsProps<T>) => {
  const [activeItem, setActiveItem] = useState<T | null>(null);
  const lastOverIdRef = useRef<RecordId | null>(null);
  const recentlyMovedToNewContainerRef = useRef(false);
  const sensors = useSensors(useSensor(MouseSensor), useSensor(TouchSensor));
  const scrollStateRef = useRef<ScrollState>({
    frameId: null,
    baseVelocity: 0,
    intensity: 0,
    holdStartAt: null,
  });
  const stepScrollRef = useRef<() => void>(() => {});

  const scheduleRecentlyMovedReset = useCallback(() => {
    requestAnimationFrame(() => {
      recentlyMovedToNewContainerRef.current = false;
    });
  }, []);

  const cancelScrollFrame = useCallback(() => {
    const { frameId } = scrollStateRef.current;
    if (frameId != null) {
      cancelAnimationFrame(frameId);
      scrollStateRef.current.frameId = null;
    }
  }, []);

  const resetScroll = useCallback(() => {
    cancelScrollFrame();
    scrollStateRef.current.baseVelocity = 0;
    scrollStateRef.current.intensity = 0;
    scrollStateRef.current.holdStartAt = null;
  }, [cancelScrollFrame]);

  const stepScroll = useCallback(() => {
    if (typeof window === 'undefined') {
      resetScroll();
      return;
    }

    const state = scrollStateRef.current;
    const baseVelocity = state.baseVelocity;

    if (baseVelocity === 0) {
      resetScroll();
      return;
    }

    const atEdgeSpeed = Math.abs(baseVelocity) >= MAX_SCROLL_SPEED || state.intensity >= EDGE_INTENSITY_THRESHOLD;
    let effectiveVelocity = baseVelocity;

    if (atEdgeSpeed && baseVelocity !== 0) {
      const now = getTimestamp();

      if (state.holdStartAt == null) {
        state.holdStartAt = now;
      }

      const elapsed = now - state.holdStartAt;
      const multiplier = Math.min(
        1 + (elapsed / EDGE_TIME_TO_MAX_MS) * (EDGE_MAX_TIME_MULTIPLIER - 1),
        EDGE_MAX_TIME_MULTIPLIER
      );
      const boosted = Math.abs(baseVelocity) * multiplier;
      const capped = Math.min(boosted, MAX_SCROLL_SPEED * EDGE_MAX_TIME_MULTIPLIER);
      effectiveVelocity = Math.sign(baseVelocity) * Math.round(capped);
    } else {
      state.holdStartAt = null;
    }

    if (effectiveVelocity === 0) {
      resetScroll();
      return;
    }

    window.scrollBy({
      top: effectiveVelocity,
      left: 0,
      behavior: 'auto',
    });

    if (state.baseVelocity === 0) {
      resetScroll();
      return;
    }

    state.frameId = requestAnimationFrame(() => {
      stepScrollRef.current();
    });
  }, [resetScroll]);

  useEffect(() => {
    stepScrollRef.current = stepScroll;
  }, [stepScroll]);

  const updateScrollVelocity = useCallback(
    ({ velocity, intensity }: { velocity: number; intensity: number }) => {
      const state = scrollStateRef.current;
      const nextVelocity = velocity ?? 0;
      const nextIntensity = intensity ?? 0;
      const prevVelocity = state.baseVelocity;
      const previousDirection = Math.sign(prevVelocity);
      const nextDirection = Math.sign(nextVelocity);

      if (nextVelocity === 0) {
        if (state.baseVelocity !== 0) {
          resetScroll();
        }
        return;
      }

      state.baseVelocity = nextVelocity;
      state.intensity = nextIntensity;

      const atEdgeSpeed = Math.abs(nextVelocity) >= MAX_SCROLL_SPEED || nextIntensity >= EDGE_INTENSITY_THRESHOLD;

      if (atEdgeSpeed && nextDirection !== 0) {
        const now = getTimestamp();
        if (state.holdStartAt == null || nextDirection !== previousDirection) {
          state.holdStartAt = now;
        }
      } else {
        state.holdStartAt = null;
      }

      if (state.frameId == null) {
        state.frameId = requestAnimationFrame(() => {
          stepScrollRef.current();
        });
      }
    },
    [resetScroll]
  );

  useEffect(() => resetScroll, [resetScroll]);

  const calculateScrollVelocity = useCallback((event: { active: Active | null }) => {
    if (typeof window === 'undefined') return { velocity: 0, intensity: 0 };

    const activeRect = event.active?.rect.current.translated ?? event.active?.rect.current.initial;

    if (!activeRect) return { velocity: 0, intensity: 0 };

    const viewportHeight = window.innerHeight;
    const edgeThreshold = Math.min(SCROLL_EDGE_THRESHOLD, viewportHeight / 2);
    const denominator = edgeThreshold || 1;
    const topThreshold = edgeThreshold;
    const bottomThreshold = viewportHeight - edgeThreshold;
    const rectTop = activeRect.top ?? 0;
    const rectBottom = activeRect.bottom ?? 0;

    if (rectTop < topThreshold) {
      const overlap = Math.min(topThreshold - rectTop, edgeThreshold);
      const normalized = Math.min(overlap / denominator, 1);
      const intensity = Math.pow(normalized, SCROLL_ACCELERATION_EXPONENT);
      return { velocity: -Math.round(intensity * MAX_SCROLL_SPEED), intensity };
    }

    if (rectBottom > bottomThreshold) {
      const overlap = Math.min(rectBottom - bottomThreshold, edgeThreshold);
      const normalized = Math.min(overlap / denominator, 1);
      const intensity = Math.pow(normalized, SCROLL_ACCELERATION_EXPONENT);
      return { velocity: Math.round(intensity * MAX_SCROLL_SPEED), intensity };
    }

    return { velocity: 0, intensity: 0 };
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;

    recentlyMovedToNewContainerRef.current = false;
    notifyDragStart();
    setActiveItem(allItems.find((item) => item.id === active.id) ?? null);
    const scrollUpdate = calculateScrollVelocity(event);
    updateScrollVelocity(scrollUpdate);
  };

  const handleDragMove = (event: DragMoveEvent) => {
    const scrollUpdate = calculateScrollVelocity(event);
    updateScrollVelocity(scrollUpdate);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const scrollUpdate = calculateScrollVelocity(event);
    updateScrollVelocity(scrollUpdate);

    const reorderProps = reorderPropsFromDragEvent(event, allItems);

    if (!reorderProps) return;

    if (
      reorderProps.activeItem.id === reorderProps.overItem?.id &&
      reorderProps.activeContainerId === reorderProps.overContainerId
    ) {
      return;
    }

    if (reorderProps.activeContainerId !== reorderProps.overContainerId) {
      recentlyMovedToNewContainerRef.current = true;
    }

    onReordering(reorderProps);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    scheduleRecentlyMovedReset();
    notifyDragEnd();
    setActiveItem(null);
    resetScroll();

    const reorderProps = reorderPropsFromDragEvent(event, allItems);

    if (!reorderProps) return;

    onReordered(reorderProps);
  };

  const handleDragCancel = () => {
    scheduleRecentlyMovedReset();
    notifyDragEnd();
    setActiveItem(null);
    resetScroll();
  };

  const collisionDetectionStrategy = useCallback<CollisionDetection>(
    (args) => {
      const activeId = args.active?.id ?? activeItem?.id;
      const droppableContainersArray = [...args.droppableContainers];

      const pointerIntersections = pointerWithin(args);
      const intersections = pointerIntersections.length > 0 ? pointerIntersections : rectIntersection(args);
      let overId = getFirstCollision(intersections, 'id');

      if (overId != null) {
        const overContainer = droppableContainersArray.find((container) => container.id === overId);
        const overData = overContainer?.data.current as DragDataShape | undefined;

        if (overData && overData.containerId !== undefined && !overData.sortable) {
          const { containerId } = overData;
          const containerItemIds = itemsByContainer[containerId] ?? [];

          if (containerItemIds.length > 0) {
            const closestChild = closestCenter({
              ...args,
              droppableContainers: droppableContainersArray.filter((container) =>
                containerItemIds.includes(container.id)
              ),
            });
            const [firstChildCollision] = closestChild;
            overId = firstChildCollision?.id ?? overId;
          }
        }

        if (overId != null) {
          lastOverIdRef.current = overId;
          return [{ id: overId }];
        }
      }

      if (recentlyMovedToNewContainerRef.current && activeId != null) {
        lastOverIdRef.current = activeId;
      }

      return lastOverIdRef.current != null ? [{ id: lastOverIdRef.current }] : [];
    },
    [activeItem, itemsByContainer]
  );

  return (
    <DndContext
      autoScroll={false}
      sensors={sensors}
      measuring={{
        droppable: {
          strategy: MeasuringStrategy.Always,
        },
      }}
      collisionDetection={collisionDetectionStrategy}
      modifiers={[restrictToVerticalAxis]}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {children}
      <DragOverlay className="drag-overlay">{activeItem ? <DragOverlayItem item={activeItem} /> : null}</DragOverlay>
    </DndContext>
  );
};
