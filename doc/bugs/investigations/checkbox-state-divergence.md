# Checkbox state diverges between users or refreshes

## Possible bug reports

- “I KNOW I checked that item, why is it unchecked?”
- The reverse: an item appears checked on one screen but unchecked on another, or its value changes after navigation/reload.

## Possible causes

- A stale client overwrites a newer value or presents an optimistic value after its write failed.
- Invalidation refetches do not refresh all cached model records consistently.
- A checkbox update races with another edit because the whole item record participates in a bulk PATCH.

## Investigation

- **Action Cable invalidation bypass caused by `fetchAllIfEmpty()` (Confirmed Mechanism):**
  - In `app/javascript/contexts/ApiContext.js`, Action Cable receives a broadcast when another client saves items:
    ```javascript
    case 'items':
      queryClient.invalidateQueries({ queryKey: api.getItemsByCategory().queryKey });
      queryClient.invalidateQueries({ queryKey: api.getItemsByStore().queryKey });
      break;
    ```
  - React Query invalidates the queries and invokes their `queryFn` callbacks.
  - In `app/javascript/api/Api.js`, `getItemsByCategory` and `getItemsByStore` invoke:
    ```javascript
    const items = await this.#items.fetchAllIfEmpty();
    ```
  - In `app/javascript/api/BagOfHolding.js`:
    ```javascript
    async fetchAllIfEmpty() {
      if (this.isEmpty) {
        return this.fetchAll();
      }
      return Object.values(this.#storage);
    }
    ```
  - Because `this.#storage` is already populated on this client from initial load, `this.isEmpty` is `false`.
  - **`fetchAllIfEmpty()` returns the existing in-memory objects and skips the network request entirely.**
  - The broadcast payload (`message.updates`) is discarded, and no GET request is ever made to `/api/items`.
  - Consequently, **updates made by another client (or another device at home) are completely invisible to any other active client** until the user performs a hard browser reload (`Cmd+R` / `F5`). Switching tabs between Products and List does not reset `BagOfHolding` because `api` is a module singleton.
  - This directly explains: *"I know I checked that when I was at home, now that I'm at the grocery store why is it unchecked??"* If the shopper's phone had the page open in a browser tab while at home, any checks made on a desktop or another phone never propagated to the phone.

- **Loss of debounced save on mobile backgrounding / page close:**
  - `ApiContext.js` debounces saves by 1000ms: `useDebounceCallback(..., 1000)`.
  - There are no `beforeunload`, `pagehide`, or `visibilitychange` listeners to flush pending syncs when a user closes a browser tab or puts their phone into their pocket / locks screen.
  - If a user checks an item at home and immediately closes the tab or locks their phone, the scheduled sync is discarded before dispatching the HTTP PATCH. The item appears checked in the home browser, but was never saved to the server.

- **Silent failure loop on optimistic locking conflicts (HTTP 409):**
  - `f216c4c` added `lock_version` validation to `items_controller.rb` and `store_items_controller.rb`.
  - If a record's `lock_version` does not match the database, the controller responds with `409 Conflict`.
  - `BagOfHolding.save()` throws `SaveError`, which sets React Query mutation `isError: true` (sync dot turns red), but does NOT revert the UI checkbox, rollback in-memory model instances, or reconcile with the server record.
  - The local item remains marked `needed = false` in UI state and dirty in `this.#storage`.
  - Every subsequent sync attempt re-submits the dirty item with the same stale `lock_version`, repeatedly failing with HTTP 409.
  - To the user at home, the box looks checked. On the server, the item remains unchecked.

- **Storage wipe race condition during rapid saves:**
  - As detailed in [checkbox-rubber-band.md](checkbox-rubber-band.md), `BagOfHolding.save()` calls `this.#reset()` when a PATCH succeeds, clearing all storage. Any edit made during the in-flight request is wiped out and overwritten by the subsequent query invalidation fetch.

- **Conceptual mental model inversion:**
  - In `app/javascript/components/Item.js`:
    ```javascript
    const [checked, setChecked] = React.useState(!item.needed);
    ```
  - An empty circle (`bi-circle`) represents `needed: true`. A checked circle (`bi-check-circle-fill`) represents `needed: false` ("already on hand").
  - Users naturally expect checking a box on a catalogue/inventory page at home to mean "I need this item". In this app, checking it sets `needed = false`.
  - When the user arrives at the store and selects **Generate list** (which filters for `needed === true`), the item they checked at home is excluded from the list.

## Suggestions

- Replace `fetchAllIfEmpty()` in React Query query functions with a strategy that respects query invalidations (e.g. `fetchAll()` on invalidation, or apply `message.updates` directly into `BagOfHolding.#storage`).
- Flush pending debounced syncs on `visibilitychange` and `beforeunload` events (`flush()` from `useDebounceCallback`).
- Reconcile conflict responses (HTTP 409): fetch current records, update `lock_version`, and notify the user or merge changes rather than leaving stale mutations in `#storage`.
- In `Item.js`, clarify visual affordances or decouple inventory status from shopping checklist status to eliminate confusion between marking an item as needed vs. marking it as purchased.
