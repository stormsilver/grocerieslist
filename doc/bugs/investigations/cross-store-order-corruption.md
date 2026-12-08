# Cross-store drag corrupts other store orders and fails on unordered drops

Status: confirmed code defects in `app/javascript/components/Shop.js`.

## Symptom

- After organizing a shopping list for Store B by dragging items from **Not at this store**, the aisle order of Store A is found scrambled or altered.
- Dragging an item from **Not at this store** into **Unordered** appears to work visually, but after page reload or navigating away, the item disappears from Store B and returns to **Not at this store**.

## Causes

1. Dragging an item from **Not at this store** into **In order** directly mutates the source store's in-memory `StoreItem` model instance. This dirties the source store's record in `BagOfHolding` with Store B's order value while simultaneously queueing a new `StoreItem` for Store B. Both are submitted in the bulk PATCH, corrupting Store A's saved order in the database.
2. Dragging an item from **Not at this store** into **Unordered** fails to set `isMarkedForNew` and fails to call `api.createStoreItem(...)`. The drop is never staged for persistence.

## Investigation

### 1. Source Store Order Mutation and Dirtying
In `app/javascript/components/Shop.js`:
- `ShoppingList` derives `other-stores` from `itemsByStore`. For items present at another store (Store A), the element in `other-stores` is the actual `StoreItem` instance belonging to Store A (`activeItem.store.id !== currentStore.id`).
- When dragged into `current-ordered`, `onReordering` executes:
  ```javascript
  case 'current-ordered':
    const { activeItem } = d;
    if (activeItem.store?.id !== currentStore.id) {
      activeItem.markForNew();
    }
    activeItem.unmarkForDeletion();
    newItems['current-ordered'] = reorderVisibleItems(newItems['current-ordered'], activeItem, d.overItem);
    break;
  ```
- When the drag finishes, `onReordered` executes:
  ```javascript
  if (d.overContainerId === 'current-ordered') {
    insertIntoFullOrder(fullOrderedItems, sortedItems['current-ordered'], activeItem);
  }
  ```
- Inside `insertIntoFullOrder`, `assignOrder(orderedItems)` runs:
  ```javascript
  const assignOrder = (orderedItems) => {
    orderedItems.forEach((item, index) => {
      item.order = index + 1;
    });
  };
  ```
- **`activeItem` is the `StoreItem` instance for Store A.** `assignOrder` mutates its `order` property to Store B's index.
- Because `activeItem` was fetched from `/api/store_items` for Store A, it exists in `this.#storeItems.#storage` under Store A's store item ID.
- `onReordered` then calls:
  ```javascript
  if (activeItem.isMarkedForNew) {
    api.createStoreItem(new StoreItem({ ...d.activeItem, store: currentStore }));
  }
  ```
- When `sync()` invokes `BagOfHolding.save()`:
  - `this.#storage` has Store A's `StoreItem` marked dirty because its `order` changed.
  - `this.#newInstances` has Store B's new `StoreItem`.
  - The PATCH payload sent to `/api/store_items` contains:
    1. `{ id: <Store_A_StoreItem_ID>, storeId: <Store_A_ID>, order: <Store_B_Order>, itemId: ... }`
    2. `{ storeId: <Store_B_ID>, order: <Store_B_Order>, itemId: ... }`
- **Result:** Store A's row in the database is overwritten with Store B's order value, altering Store A's aisle order without the user ever touching Store A.

### 2. Silent Drop Failure in "Unordered"
- When dragging from `other-stores` to `current-unordered`, `onReordering` executes:
  ```javascript
  case 'current-unordered':
    d.activeItem.unmarkForDeletion();
    break;
  ```
- Notice that `activeItem.markForNew()` is **not** called.
- In `onReordered`:
  ```javascript
  if (d.overContainerId === 'current-ordered') {
    ...
  } else if (d.activeContainerId === 'current-ordered') {
    ...
  }

  if (activeItem.isMarkedForNew) {
    api.createStoreItem(new StoreItem({ ...d.activeItem, store: currentStore }));
  }
  ```
- Because `d.overContainerId` is `current-unordered`, neither block executes, and `activeItem.isMarkedForNew` is false.
- `api.createStoreItem` is never called. No new record is created in `BagOfHolding`, and no PATCH is sent.
- The item appears in `current-unordered` in React component state only until the next query refetch or page reload, when it reverts to `other-stores`.

## Suggestions

1. When dragging an item across stores, never mutate the source `StoreItem` instance. Instead, create a new `StoreItem` representation scoped to `currentStore` and leave the source store's model pristine in the store items bag.
2. In `onReordering` and `onReordered`, treat moves to `current-unordered` from `other-stores` symmetrically: mark the item for creation at the current store with `order = null` and invoke `api.createStoreItem`.
3. Add end-to-end and unit test coverage for moving items from **Not at this store** into both **In order** and **Unordered**, verifying that other stores' `StoreItem` records remain untouched in the database.
