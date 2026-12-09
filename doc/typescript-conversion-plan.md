# TypeScript Conversion Plan (Rails 8 + Bun + Alba/Typelizer + React 19)

**Goal:** Convert the frontend JavaScript/JSX codebase (`app/javascript/`, `e2e/`, and selected config files) to strict, idiomatic TypeScript, while replacing Jbuilder with **Alba + Typelizer** for single-source-of-truth Ruby-to-TypeScript API contracts—without breaking existing API behavior, asset builds, or test coverage.

**Decisions Locked In:**
1. **Keep `jsbundling-rails` + Bun:** Retain the existing `jsbundling-rails` + Bun pipeline (`bun.config.js`), adding `tsc --noEmit` for strict type checking and upgrading ESLint v10 to type-checked TypeScript + React rules.
2. **Switch to Alba + Typelizer now:** Replace Jbuilder partials (and duplicated controller `serialize_records` field lists) with Alba resources + Typelizer-generated TypeScript interfaces in `app/javascript/types/serializers/`.
3. **Include `e2e/` and convert root configs selectively:** Convert `e2e/` (`e2e/*.ts`), `playwright.config.ts`, and `vitest.config.ts`; keep `bun.config.js`, `eslint.config.mjs`, and `prettier.config.cjs` in JS/MJS/CJS where TypeScript adds little value.
4. **Remove dead code:** Delete unused/commented-out code (`app/javascript/components/Setup.js`, commented-out `Setup` nav item in `Layout.js`, unused commented import in `List.js`, obsolete Jbuilder templates/initializer after Alba migration).
5. **Fix cleanly as we go:** Resolve type-safety issues and subtle JS bugs exposed during conversion (`ApiModel` `#destroy` mismatch, `AddItemButton` `selectedCategory` guard & shared `CategorySelector`, `Shop` `StoreItem` instance spread) while preserving all runtime behavior and tests.

---

## Current State

- **Execution checkpoint (2026-12-09):** Phases 0–8 are implemented in the working tree. App and E2E files are TypeScript, the selected configs are converted, and final checks pass except RuboCop. The pre-migration baseline was unavailable when work resumed because implementation changes were already present.
- **Backend:** Rails `~> 8.1.4` (`8.1.4.1`) on Ruby `4.0.10`, `config.api_only = true`, Sprockets + `jsbundling-rails` + `cssbundling-rails`.
- **Current JSON & Realtime Contract:** Alba resources with Typelizer-generated DTOs, `SnakeCaseParameters` middleware (`app/middleware/snake_case_parameters.rb`), bulk `PATCH` controllers (`update_bulk`) with optimistic locking (`lockVersion`), and Action Cable broadcasts/conflict payloads via Alba resources.
- **Bundler & Runtime:** Bun `1.4.3` locally (`1.3.9` in `Dockerfile`), bundling `app/javascript/application.ts` via `bun.config.js` into `app/assets/builds/application.js` for Sprockets (`<%= javascript_include_tag "application", "data-turbo-track": "reload", type: "module" %>` in `app/views/layouts/application.html.erb`).
- **Frontend Stack:** React `^19.3.1`, React Router `^7.18.7`, TanStack Query `^5.108.7`, `@dnd-kit/*`, `react-bootstrap`, `usehooks-ts` (already ships TypeScript types), `@rails/actioncable ^8.1.401`.
- **Linting, Formatting & Testing:**
  - ESLint v10 (`eslint.config.mjs` flat config) with typed TypeScript and React rules.
  - Prettier (`prettier.config.cjs`, 120 cols, single quotes, `es5` trailing commas).
-  - Vitest v5 (`vitest.config.ts`) with `happy-dom` and `@vitejs/plugin-react`; no `jsxInJs` workaround.
  - Playwright (`playwright.config.ts` + TypeScript `e2e/`).
- **Verification:** Typecheck, frontend lint, formatting, Vitest, Playwright, Rails tests, Typelizer generation, JS/CSS builds, and asset precompilation pass. `bundle exec rubocop` reports 346 repository-wide offenses (43 in the focused changed Rails files), so the plan's all-green completion criterion remains open.
- **Codebase Size:** 58 files (3,448 lines) under `app/javascript/` (33 source files, 24 test files, 1 test setup file), plus 4 JS files in `e2e/`, 12 `.json.jbuilder` templates under `app/views/`, and root config files.

---

## Architecture: Modern Rails 8 + Bun + Alba + Typelizer

### 1. Asset Pipeline (`jsbundling-rails` + Bun) & Type Checking
- Bun natively parses and transpiles `.ts`/`.tsx` via `Bun.build` (`bun.config.js` updated to entrypoint `app/javascript/application.ts`).
- `Procfile.dev`, `Dockerfile`, Sprockets' `bootstrap-icons` font path (`config/initializers/assets.rb`), and `cssbundling-rails` remain intact.
- Because Bun strips types without type-checking, add `"typecheck": "tsc --noEmit"` to `package.json` using modern bundler flags (`"moduleResolution": "bundler"`, `"jsx": "react-jsx"`, `"isolatedModules": true`, `"verbatimModuleSyntax": true`, `"erasableSyntaxOnly": true`). This also keeps the codebase Vite-compatible if `vite_rails` is ever adopted in the future.

### 2. Backend Serialization & Type Generation (`alba` + `typelizer`)
- **Base Resource (`app/resources/application_resource.rb`):**
  - Inherit from `Alba::Resource`, include `Typelizer::DSL`, and configure `transform_keys :lower_camel` so Alba outputs the exact same camelCased JSON keys currently produced by `Jbuilder.key_format camelize: :lower`.
- **Resource Classes (`app/resources/`):**
  - `CategoryResource` (`id`, `created_at`, `updated_at`, `lock_version`, `name`)
  - `StoreResource` (`id`, `created_at`, `updated_at`, `lock_version`, `name`)
  - `ItemResource` (`id`, `created_at`, `updated_at`, `lock_version`, `name`, `needed`, `category_id`)
  - `StoreItemResource` (`id`, `created_at`, `updated_at`, `lock_version`, `store_id`, `item_id`, `order`)
- **Typelizer Configuration (`config/initializers/typelizer.rb`):**
  - Point `output_dir` to `app/javascript/types/serializers`.
  - Configure `properties_transformer` (if needed beyond Alba's key transform) so generated TypeScript interface properties are `lowerCamelCase` matching the runtime JSON response.
  - Commit generated files under `app/javascript/types/serializers/` so `bun run typecheck`, `bun run lint`, and Docker `assets:precompile` work cleanly without needing database introspection during frontend-only or container asset builds.
  - Use Typelizer's automatic development regeneration (with `listen` if desired) and `bin/rails typelizer:generate` in tests/checks to ensure generated types never drift from resources or `db/schema.rb`.
- **Controller & Broadcast Unification:**
  - Replace Jbuilder rendering in `ItemsController#index`, `CategoriesController#index`, `StoresController#index`, and `StoreItemsController#index` with `render json: <Resource>.new(@records).serialize`.
  - Replace `ApplicationController#serialize_records` (and the hardcoded `fields:` arrays in `update_bulk` broadcasts and `*_conflicts`) with Alba resources (`<Resource>.new(records).serializable_hash` or single-record serialization), keeping the exact payload keys expected by Action Cable (`GroceriesChannel`) and optimistic-locking conflict responses.
  - Remove the `jbuilder` gem (only if unused elsewhere), `config/initializers/jbuilder.rb`, and the obsolete `app/views/*/*.json.jbuilder` templates + unused `set_*` callbacks if no `show` routes exist.

### 3. Manual vs. Generated Type Boundary
- **Read DTOs (`Category`, `Store`, `Item`, `StoreItem`):** Generated automatically by Typelizer into `app/javascript/types/serializers/`.
- **Write Payloads & Channel/Error Envelopes:** Thin TypeScript utility types in `app/javascript/types/api.ts` and `app/javascript/types/cable.ts` built *on top of* the generated serializer types (e.g., bulk `PATCH` mutation payloads adding `_destroy?: boolean`, conflict/validation error responses, and the `GroceriesChannelMessage` discriminated union referencing the generated DTO types).

---

## Global Constraints & Conventions

- Follow `AGENTS.md`: Prettier (`120` width, `singleQuote: true`, `trailingComma: 'es5'`), ESLint, `bundle exec rubocop`, Minitest, Vitest, and Playwright must all pass.
- Enable strict compiler safety (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `useUnknownInCatchVariables: true`).
- Ban `any` in application code (allow only narrowly scoped, commented exceptions in tests/mocks if unavoidable).
- Preserve existing runtime behavior, JSON payload shapes, and DOM/CSS selectors (`.item`, `.item-name`, `.drag-handle`, `.sortable-list`, etc.) relied upon by Playwright (`e2e/`).

---

## Codebase-Specific Fixes & Design Notes

1. **Bug in `app/javascript/models/ApiModel.js` (`#destroy` vs `this.destroy`):**
   - `ApiModel` declares `#destroy = false;`, yet `markForDeletion()`, `unmarkForDeletion()`, `isMarkedForDeletion`, and `toApi()` read/write `this.destroy`. Unify on `#destroy = false` and cover with unit tests.
2. **Polymorphism of `Item` and `StoreItem` in Shared UI Components:**
   - `List` passes `Item` models into `SortableLists`, `SortableList`, `SortableItem`, and `Item`, whereas `Shop` passes `StoreItem` models into the exact same components.
   - Define a shared generic constraint (`ListableItem`: `{ id: number | string; itemId: number | string; name: string; needed: boolean }`) and parameterize `SortableLists<T extends ListableItem>`, `SortableList<T extends ListableItem>`, `SortableItem<T extends ListableItem>`, and `Item<T extends ListableItem>` so both `Item` and `StoreItem` type-check without assertions.
3. **Spreading a Class Instance in `Shop.js`:**
   - Replace `new StoreItem({ ...d.activeItem, store: currentStore })` (`Shop.js:175`) with explicit `new StoreItem({ item: d.activeItem.item, order: d.activeItem.order, store: currentStore })` and a typed `StoreItemInit` constructor option object.
4. **`BagOfHolding` Generics & Synthetic Uncategorized Category:**
   - Parameterize `BagOfHolding<TModel extends ApiModel, TDto extends { id: number }>` with typed `beforeInstantiation`, `beforeSave`, and `afterFetch` hooks, and type the synthetic `UNCATEGORIZED_CATEGORY_ID` (`-1`) category DTO explicitly (matching `CategoryDto` shape from Typelizer).
5. **Context Null-Safety (`ApiContext`, `CurrentStoreContext`):**
   - Use `createContext<ApiContextValue | null>(null)` and `createContext<CurrentStoreContextValue | null>(null)` with explicit runtime guards inside `useApi()` and `useCurrentStore()`.
6. **Duplicated `CategorySelector` & `selectedCategory` Guard (`AddItemButton` / `AddCategoryButton`):**
   - `AddItemButton.js` and `AddCategoryButton.js` both define `CategorySelector`, and `AddItemButton` accesses `selectedCategory.id` when `selectedCategory` may be `undefined`. Extract a single shared `CategorySelector.tsx`, guard missing category selection cleanly in `AddItemButton.tsx`, and narrow `SaveError` with `instanceof SaveError`.
7. **Dead Code Removal:**
   - Delete `app/javascript/components/Setup.js`.
   - Remove the commented-out `Setup` nav item in `app/javascript/components/Layout.js` and the commented-out `AddItemButton` import in `app/javascript/components/List.js`.
   - Remove obsolete Jbuilder files/config once replaced by Alba resources (and verify `package-lock.json` is not needed or keep tooling strictly on `bun.lockb`).
8. **Index Signatures & `noUncheckedIndexedAccess`:**
   - `itemsByCategory[categoryId]`, `itemsByStore[currentStoreKey]`, `collapsedCategories[category.id]`, and `stores[0]` require explicit `?? []` / `?? false` / presence checks under `noUncheckedIndexedAccess: true`.
9. **React 19 + `@types/react`:**
   - Update `Item` ref handling (`forwardRef<HTMLDivElement, ItemProps<T>>` or React 19 `ref` prop), ensure `useRef<T | null>(null)` includes initial values, and type DOM event handlers (`React.ChangeEvent<HTMLInputElement>`, etc.).

---

## Target Tooling & Configuration

### Ruby Gems (`Gemfile`)
- Add `alba` and `typelizer` (and `listen` in `:development` if auto-regeneration watcher is enabled).
- Remove `jbuilder` once all endpoints and tests pass on Alba.

### Frontend Dev Dependencies (`bun add -D`)
- `typescript`
- `@types/react`, `@types/react-dom`
- `@types/node` (for `e2e/support.ts`, `process.env`, `vitest.config.ts`)
- `typescript-eslint`
- `eslint-import-resolver-typescript`

### Package Scripts (`package.json`)
- `"build": "bun bun.config.js"` (entrypoint updated to `app/javascript/application.ts`)
- `"typecheck": "tsc --noEmit"`
- `"lint": "eslint ."`
- `"format:check": "prettier --check app/javascript e2e"`

### Root Config Strategy (Selective TS Conversion)
- **Convert to TS:** `vitest.config.mjs` -> `vitest.config.ts` (removes the `jsxInJs` esbuild hack), `playwright.config.js` -> `playwright.config.ts` (aligns with `e2e/*.ts`).
- **Keep JS/MJS/CJS:** `bun.config.js` (update entrypoint to `app/javascript/application.ts`), `eslint.config.mjs`, `prettier.config.cjs`.

### `tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["DOM", "DOM.Iterable", "ESNext"],
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "useUnknownInCatchVariables": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "skipLibCheck": true,
    "noEmit": true,
    "resolveJsonModule": true,
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["app/javascript/**/*", "e2e/**/*", "vitest.config.ts", "playwright.config.ts"]
}
```
*(Enable `"allowJs": true` temporarily during Phases 3–7, then remove it in Phase 8 once no `.js`/`.jsx` files remain under `app/javascript/` or `e2e/`.)*

---

## File Map

- **Backend (Alba + Typelizer):**
  - `Gemfile`, `Gemfile.lock`
  - `config/initializers/typelizer.rb`
  - `app/resources/application_resource.rb`, `category_resource.rb`, `store_resource.rb`, `item_resource.rb`, `store_item_resource.rb`
  - `app/controllers/application_controller.rb`, `items_controller.rb`, `categories_controller.rb`, `stores_controller.rb`, `store_items_controller.rb`
  - Remove: `config/initializers/jbuilder.rb`, `app/views/{items,categories,stores,store_items}/*.json.jbuilder`
  - Generated output: `app/javascript/types/serializers/*.ts`
- **Config & Tooling:**
  - `package.json`, `bun.lockb`, `tsconfig.json`, `eslint.config.mjs`, `bun.config.js` (entrypoint change only), `vitest.config.ts` (replaces `.mjs`), `playwright.config.ts` (replaces `.js`).
- **Frontend (`app/javascript/`):**
  - New type wrappers: `types/api.ts`, `types/cable.ts`
  - Core/Utils: `util.ts`, `drag/DragMonitor.ts`
  - Models: `models/ApiModel.ts`, `Category.ts`, `Store.ts`, `Item.ts`, `StoreItem.ts`
  - API: `api/BagOfHolding.ts`, `api/Api.ts`
  - Contexts: `contexts/ApiContext.tsx`, `CurrentStoreContext.tsx`
  - Components: shared `CategorySelector.tsx` + all remaining components converted to `.tsx` (`Setup.js` deleted), `components/index.tsx`, `application.ts`
  - Tests: all 24 test files + `test/setupTests.ts` converted to `.ts` / `.tsx`
- **E2E (`e2e/`):** `e2e/support.ts`, `e2e/list-header.spec.ts`, `e2e/store-order.spec.ts`, `e2e/store-order-theories.spec.ts`
- **Docs:** `AGENTS.md`, `doc/typescript-conversion-plan.md`

---

## Phased Implementation Tasks

### Phase 0: Baseline & Dead Code Removal

- [ ] Run and record baseline checks:
  - `bin/rails test`
  - `bun run test`
  - `bun run test:e2e`
  - `bun run lint`
  - `bunx prettier --check app/javascript`
  - `bun run build && bun run build:css`
- [ ] Remove dead frontend code:
  - Delete `app/javascript/components/Setup.js`.
  - Remove commented-out `Setup` link from `app/javascript/components/Layout.js` and commented-out `AddItemButton` import from `app/javascript/components/List.js`.

### Phase 1: Switch Backend JSON Serialization to Alba + Typelizer

- [ ] Add `alba` and `typelizer` to `Gemfile` (plus `listen` in `:development` if needed for dev watcher) and run `bundle install`.
- [ ] Create `app/resources/application_resource.rb` (`include Typelizer::DSL`, `transform_keys :lower_camel`).
- [ ] Create `CategoryResource`, `StoreResource`, `ItemResource`, and `StoreItemResource` matching the exact attributes currently emitted by Jbuilder and `serialize_records`.
- [ ] Configure `config/initializers/typelizer.rb` with `output_dir = Rails.root.join("app/javascript/types/serializers")` and matching camelCase property transformation; verify generated TypeScript interfaces (`Category`, `Store`, `Item`, `StoreItem`) have accurate types and nullability (`order: number | null`, `categoryId: number | null`, etc.).
- [ ] Update `ItemsController`, `CategoriesController`, `StoresController`, and `StoreItemsController` (`index` actions) and `ApplicationController` (`serialize_records` / `broadcast_changes` / `*_conflicts`) to serialize through the Alba resources.
- [ ] Remove unused `show.json.jbuilder` / `index.json.jbuilder` / `_*.json.jbuilder` templates, `config/initializers/jbuilder.rb`, unused `before_action :set_*` / `def set_*` controller dead code (if unrouted and untested—verify controller tests first), and `gem 'jbuilder'` from `Gemfile`.
- [ ] Run `bin/rails typelizer:generate`, `bin/rails test`, `bundle exec rubocop`, and `bun run test:e2e` to prove 100% API wire compatibility before touching frontend JS.

### Phase 2: Install TypeScript Toolchain & Configure Tooling

- [ ] Install dev dependencies with Bun: `typescript`, `@types/react`, `@types/react-dom`, `@types/node`, `typescript-eslint`, `eslint-import-resolver-typescript`.
- [ ] Create `tsconfig.json` (with temporary `"allowJs": true` during incremental migration) and add `"typecheck": "tsc --noEmit"` and `"format:check"` scripts to `package.json`.
- [ ] Update `eslint.config.mjs`:
  - Keep existing JS rules for not-yet-migrated `.js`/`.jsx` files and root `.mjs`/`.cjs`/`.js` config files.
  - Add a TypeScript block for `**/*.{ts,tsx}` extending `tseslint.configs.recommendedTypeChecked`, `eslintReact.configs['recommended-type-checked']`, `reactHooks.configs.flat.recommended`, and `importX.flatConfigs.typescript` with `parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }`, `import-x/resolver` for TypeScript, and Vitest/Playwright test globals.
- [ ] Update `vitest.config.mjs` (keep `jsxInJs` temporarily until Phase 7) so `.ts`/`.tsx` tests and `setupTests` work alongside remaining `.js`/`.jsx` files.
- [ ] Verify `bun run typecheck`, `bun run lint`, `bun run test`, and `bun run build` all pass.

### Phase 3: Shared API/Cable Types, Utilities, & Drag Monitor

- [ ] Create `app/javascript/types/api.ts` building bulk-update payload types, conflict/validation error shapes, and model interfaces on top of the Typelizer-generated types in `app/javascript/types/serializers/`.
- [ ] Create `app/javascript/types/cable.ts` defining the `GroceriesChannelMessage` discriminated union (`items`, `store_items`, `categories`, `stores`) referencing the generated resource types.
- [ ] Convert `app/javascript/util.js` -> `util.ts` (`sortByName<T extends { name: string }>(a: T, b: T): number`).
- [ ] Convert `app/javascript/drag/DragMonitor.js` -> `DragMonitor.ts` and `DragMonitor.test.js` -> `DragMonitor.test.ts`.
- [ ] Run `bun run typecheck`, `bun run lint`, and `bun run test`.

### Phase 4: Models & API Client (`models/`, `api/`)

- [ ] Convert `app/javascript/models/ApiModel.js` -> `ApiModel.ts`, fixing the `#destroy` vs `this.destroy` bug cleanly.
- [ ] Convert `Category.js`, `Store.js`, `Item.js`, and `StoreItem.js` -> `.ts`:
  - Hydrate from Typelizer-generated `Category`, `Store`, `Item`, and `StoreItem` DTOs.
  - Define shared `ListableItem` contract for components that operate on both `Item` and `StoreItem`.
- [ ] Convert `app/javascript/api/BagOfHolding.js` -> `BagOfHolding.ts` with generics (`BagOfHolding<TModel, TDto, TPayload>`) and typed `SaveError`.
- [ ] Convert `app/javascript/api/Api.js` -> `Api.ts` (typed query options, mutation helpers, and explicit synthetic `UNCATEGORIZED_CATEGORY_ID` handling).
- [ ] Convert `models/__tests__/*.test.js` and `api/__tests__/*.test.js` -> `.test.ts`.
- [ ] Run `bun run typecheck`, `bun run lint`, and `bun run test`.

### Phase 5: React Contexts (`contexts/`)

- [ ] Convert `app/javascript/contexts/ApiContext.js` -> `ApiContext.tsx` (typed `SyncState`, `ApiContextValue`, `GroceriesChannelMessage` handler, non-null `useApi()` guard).
- [ ] Convert `app/javascript/contexts/CurrentStoreContext.js` -> `CurrentStoreContext.tsx` (typed `Store | null`, non-null `useCurrentStore()` guard).
- [ ] Convert `contexts/__tests__/ApiContext.test.jsx` and `CurrentStoreContext.test.jsx` -> `.test.tsx`.
- [ ] Run `bun run typecheck`, `bun run lint`, and `bun run test`.

### Phase 6: Leaf UI Components (`components/`)

- [ ] Convert stateless/presentational components to `.tsx`: `DragHandle.tsx`, `CheckCircle.tsx`, `PageHeader.tsx`, `SectionHeader.tsx`, `Search.tsx`, `NeededItemsToggle.tsx`, `Layout.tsx`.
- [ ] Extract shared `CategorySelector.tsx` (removing duplication between `AddItemButton` and `AddCategoryButton`) and convert `StoreSelector.tsx`, `AddCategoryButton.tsx`, and `AddItemButton.tsx` to `.tsx`, guarding missing `selectedCategory` cleanly and narrowing `SaveError`.
- [ ] Convert corresponding component tests in `components/__tests__/` -> `.test.tsx`.
- [ ] Run `bun run typecheck`, `bun run lint`, and `bun run test`.

### Phase 7: Drag-and-Drop, Pages, Entry Points, & Remaining Frontend Tests

- [ ] Convert `Item.tsx`, `SortableItem.tsx`, `SortableList.tsx`, and `SortableLists.tsx` with generic `<T extends ListableItem>` props, typed `@dnd-kit` drag data, `CollisionDetection`, and `ScrollState`.
- [ ] Convert `list/Category.tsx`, `shop/ShopItems.tsx`, `List.tsx`, and `Shop.tsx` (including replacing `new StoreItem({ ...d.activeItem, store: currentStore })` with explicit field construction and `noUncheckedIndexedAccess`-safe lookups).
- [ ] Convert `App.tsx`, `components/index.tsx`, and `application.js` -> `application.ts`; update `bun.config.js` entrypoint to `app/javascript/application.ts`.
- [ ] Convert remaining `components/__tests__/*.test.jsx` -> `.test.tsx` and `test/setupTests.js` -> `test/setupTests.ts`.
- [ ] Run `bun run typecheck`, `bun run lint`, `bun run test`, and `bun run build`.

### Phase 8: E2E Suite, Selective Config Conversion, & Strict Finalization

- [ ] Convert `e2e/support.js`, `e2e/list-header.spec.js`, `e2e/store-order.spec.js`, and `e2e/store-order-theories.spec.js` -> `.ts`, and `playwright.config.js` -> `playwright.config.ts`.
- [ ] Convert `vitest.config.mjs` -> `vitest.config.ts`, update `package.json` test scripts, and **remove the `jsxInJs` esbuild transform hack**.
- [ ] Keep `bun.config.js`, `eslint.config.mjs`, and `prettier.config.cjs` in JS/MJS/CJS.
- [ ] Remove `"allowJs": true` from `tsconfig.json` and confirm zero `.js`/`.jsx` files remain under `app/javascript/` or `e2e/`.
- [ ] Run the complete verification suite:
  - `bin/rails typelizer:generate` (verify clean git diff on generated types)
  - `bun run typecheck`
  - `bun run lint`
  - `bunx prettier --check app/javascript e2e`
  - `bun run test` and `bun run test:coverage`
  - `bun run test:e2e`
  - `bun run build` and `bun run build:css`
  - `bin/rails test`
  - `bundle exec rubocop`
  - `SECRET_KEY_BASE_DUMMY=1 bin/rails assets:precompile`
- [ ] Update `AGENTS.md` to reflect TypeScript paths (`.ts`/`.tsx`), Alba + Typelizer architecture, and `bun run typecheck`.

---

## Completion Criteria

- Jbuilder views/config are replaced with Alba resources + Typelizer generating up-to-date `.ts` interfaces in `app/javascript/types/serializers/`.
- All files under `app/javascript/` and `e2e/` are `.ts` / `.tsx` with `"allowJs": false` and `"strict": true`; `vitest.config.ts` and `playwright.config.ts` are TypeScript with no `jsxInJs` workaround.
- Dead code (`Setup.js`, commented `Setup` nav item, unused Jbuilder files) is removed.
- `bun run typecheck`, `bun run lint`, `bunx prettier --check app/javascript e2e`, `bun run test`, `bun run test:e2e`, `bin/rails test`, `bundle exec rubocop`, and `bin/rails assets:precompile` all pass with zero errors.

---

## Research Sources

- [jsbundling-rails (GitHub)](https://github.com/rails/jsbundling-rails) — Rails 8 `assets:precompile` + Bun integration.
- [Bun TypeScript & JSX Documentation](https://bun.sh/docs/runtime/typescript) — native `.ts`/`.tsx` transpilation and `tsconfig.json` alignment.
- [TypeScript 5.8–6.0 & `erasableSyntaxOnly`](https://www.typescriptlang.org/docs/handbook/release-notes/overview.html) — `erasableSyntaxOnly`, `verbatimModuleSyntax`, and modern `tsconfig` defaults.
- [typescript-eslint Flat Config & Project Service](https://typescript-eslint.io/getting-started/typed-linting/) — `projectService: true` with ESLint flat config.
- [`@eslint-react/eslint-plugin`](https://eslint-react.xyz/) — `recommended-type-checked` flat config preset for React 19 + TypeScript.
- [Alba](https://github.com/okuramasafumi/alba) and [Typelizer (`skryukov/typelizer`)](https://typelizer.dev/) — Ruby serializer-to-TypeScript generation with `transform_keys :lower_camel`, `output_dir`, and `typelizer:generate`.
