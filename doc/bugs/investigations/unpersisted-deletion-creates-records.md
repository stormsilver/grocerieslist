# Deleting unpersisted records creates phantom database rows

Status: confirmed backend bug across all bulk update controllers (`store_items_controller.rb`, `items_controller.rb`, `categories_controller.rb`, `stores_controller.rb`).

## Symptom

- Removing an unassigned or newly added item from a store list (e.g. dragging from **Unordered** to **Not at this store**) causes phantom `StoreItem` rows to be created in the database with `store_id: NULL` and `order: NULL`.
- Deleting an unpersisted category or item that was marked for destruction before being saved causes the record to be created instead of discarded.

## Causes

The Rails bulk update controllers partition incoming payloads by the presence of an `id` field *before* checking the `_destroy` flag:
```ruby
# split out any that are new
existing_items, new_items = payload.partition { |item| item[:id] }

# split out any that need to be destroyed
items_to_destroy, items_to_update = existing_items.partition { |item| item[:_destroy] }
```
Any record sent with `_destroy: true` and `id: nil` is grouped into `new_items`. The controller then proceeds to call `create!` on all `new_items`, creating the exact record the client intended to destroy.

## Investigation

### 1. Synthetic Client-Side Models
In `app/javascript/api/Api.js`:
```javascript
// build a StoreItem for any item that doesn't have a storeItem
items.forEach((item) => {
  if (!storeItems.some((si) => si.itemId === item.id)) {
    storeItems.push(new StoreItem({ item }));
  }
});
```
Items that do not have an existing `StoreItem` record receive a synthetic in-memory `StoreItem` with a generated `#fakeId`.

In `app/javascript/models/StoreItem.js`:
```javascript
toApi() {
  return {
    ...super.toApi(),
    id: this.id === this.#fakeId ? undefined : this.id,
    storeId: this.store?.id,
    order: this.order,
    itemId: this.item?.id,
  };
}
```
When this unpersisted item is serialized to the API, its `id` is `undefined`.

### 2. Dragging Unpersisted Items to "Not at this store"
When an unassigned item in **Unordered** is dragged to **Not at this store**:
- `onReordering` sets:
  ```javascript
  case 'other-stores':
    d.activeItem.unmarkForNew();
    d.activeItem.markForDeletion();
    break;
  ```
- The model now has `isMarkedForDeletion === true` (`_destroy === true`).
- `toApi()` returns:
  ```json
  {
    "id": null,
    "_destroy": true,
    "storeId": null,
    "order": null,
    "itemId": 42
  }
  ```

### 3. Controller Logic Defect
In `app/controllers/store_items_controller.rb` lines 22–25:
```ruby
# split out any that are new
existing_items, new_items = payload.partition { |item| item[:id] }

# split out any that need to be destroyed
items_to_destroy, items_to_update = existing_items.partition { |item| item[:_destroy] }
```
Because `item[:id]` is `nil`:
1. `item` is placed in `new_items`.
2. `existing_items` is empty; `items_to_destroy` is never populated.
3. In lines 40–42:
   ```ruby
   ActiveRecord::Base.transaction do
     created_items = StoreItem.create!(allow_create_values(new_items))
   ```
4. `allow_create_values` extracts `store_id: nil, order: nil, item_id: 42, account_id: Current.account.id`.
5. Rails creates a new row in `store_items` with `store_id: NULL`.
6. Instead of deleting or ignoring the unpersisted record, the server creates an orphaned `StoreItem`.

The identical pattern exists in:
- `app/controllers/items_controller.rb` lines 22–25
- `app/controllers/categories_controller.rb` lines 22–25
- `app/controllers/stores_controller.rb` lines 22–25

## Suggestions

1. In all four bulk controllers, filter out or partition `_destroy` records *first*, and drop any records that specify `_destroy: true` without an `id`:
   ```ruby
   items_to_destroy, active_payload = payload.partition { |item| item[:_destroy] }
   items_to_destroy = items_to_destroy.select { |item| item[:id].present? }
   existing_items, new_items = active_payload.partition { |item| item[:id] }
   ```
2. In `BagOfHolding.js`, do not include new unpersisted instances in save payloads if `isMarkedForDeletion` is true.
3. Add controller tests verifying that submitting `{ _destroy: true, id: nil }` does not create records in the database.
