type DragCallback = () => void;

let activeDragCount = 0;
let afterDragCallbacks: DragCallback[] = [];

export const notifyDragStart = (): void => {
  activeDragCount += 1;
};

export const notifyDragEnd = (): void => {
  if (activeDragCount === 0) {
    return;
  }

  activeDragCount -= 1;

  if (activeDragCount === 0) {
    const callbacks = afterDragCallbacks;
    afterDragCallbacks = [];
    callbacks.forEach((callback) => {
      callback();
    });
  }
};

export const runAfterDrag = (callback: DragCallback): void => {
  if (activeDragCount === 0) {
    callback();
    return;
  }

  afterDragCallbacks.push(callback);
};

export const hasActiveDrag = (): boolean => activeDragCount > 0;
