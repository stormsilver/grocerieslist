# Checkbox state rubber-bands after edits

## Possible bug reports

- “I uncheck an item, and in half a second it checks itself again.”
- A checkbox briefly reflects the click, then returns to its previous state.

## Possible causes

- A save/refetch replaces the optimistically mutated model with a stale server response.
- A stale write is rejected by optimistic locking, but the UI does not surface or reconcile the conflict, leaving local and server state different.
- Multiple queued debounced saves or overlapping syncs complete out of order and the later response/refetch reflects an older value.

## Investigation

- `Item.onCheckUncheck` mutates `item.needed` and local `checked` state immediately, then schedules `sync()` (`app/javascript/components/Item.js`). The debounce delay is one second (`app/javascript/contexts/ApiContext.js`).
- `b6658ad` added an effect in `Item` that copies `item.needed` into `checked` whenever the model value changes: `useEffect(() => { setChecked(!item.needed); }, [item.needed])`. This makes any model replacement or refetch immediately overwrite optimistic local component state.
- **Root Cause Mechanism Identified (In-Flight Save Wipes Memory Storage):**
  1. User checks Item A at $t = 0$. Sync is scheduled for $t = 1000\text{ms}$.
  2. At $t = 1000\text{ms}$, `performSync()` fires. `BagOfHolding.save()` calculates dirty instances, serializes the payload, and initiates `fetch(PATCH /api/items)`.
  3. While this HTTP request is in flight ($t = 1100\text{ms}$), the user checks Item B. `Item.js` immediately mutates `itemB.needed` on the shared in-memory model in `this.#storage`, updates local state, and schedules a new debounced sync for $t = 2100\text{ms}$.
  4. At $t = 1200\text{ms}$, the HTTP response for Item A returns `204 No Content` (`response.ok` is true).
  5. Line 108 of `app/javascript/api/BagOfHolding.js` runs `this.#reset()`. **`this.#reset()` wipes `this.#storage = {}`, `this.#snapshots = {}`, and `this.#newInstances = []` completely.** The in-memory mutation on Item B is now lost from `#storage`.
  6. `performSync`'s `onSuccess` callback calls `queryClient.invalidateQueries(...)`.
  7. In `Api.getItemsByCategory` (and `getItemsByStore`), `await this.#items.fetchAllIfEmpty()` executes. Because `this.#storage` was wiped by `this.#reset()`, `this.isEmpty` evaluates to `true`, forcing an immediate GET request to `/api/items`.
  8. The GET response contains the server's current database state—which does NOT yet have the user's edit to Item B.
  9. New `Item` instances are constructed from the server response and stored in `this.#storage`.
  10. React Query delivers the new items to the UI. Item B renders with the server's older `needed` value.
  11. Item B's `useEffect` fires, setting `checked` back to the pre-edit value. **The checkbox visibly rubber-bands back.**
  12. When the debounced sync for Item B finally fires at $t = 2100\text{ms}$, `BagOfHolding.save()` evaluates `dirtyInstances`. Since `this.#storage` was repopulated with clean records whose snapshots match their properties, `isDirty` returns false for all records. **The user's edit to Item B is silently and permanently dropped.**
- `f216c4c` introduced Action Cable invalidation. Its `received` callback invalidates item queries for every broadcast of `items` or `store_items`, including broadcasts caused by this same browser's successful save, exacerbating refetch timing collisions during rapid edits.
- Stale lock rejections: `BagOfHolding.save()` throws on a 409 response. While `isSyncError` turns the indicator red, the UI does not revert the checkbox or recover the record. Stale local records remain in `#storage` and repeatedly fail on subsequent sync calls.

## Suggestions

- Reproduce while recording PATCH requests, response statuses, Action Cable messages, and the model's `needed`/`lockVersion` values. Confirm whether the snap-back follows a 409, a broadcast-triggered refetch, or an overlapping save.
- Serialize sync mutations so there is only one in-flight write per client, and coalesce subsequent edits until it completes.
- On conflict, fetch the authoritative record and either apply it with a visible conflict indication or retry the user's latest intent against the new lock version; do not silently leave optimistic state divergent.
- Avoid invalidating/refetching data in response to the current client's own broadcast, or attach an origin/mutation identifier so only other clients reconcile it.
- Consider representing checkbox state as a single source of truth rather than duplicating the model value into component state, while preserving an explicit optimistic-update path.
