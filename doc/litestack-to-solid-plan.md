# Replace Litestack with Solid Cache and Solid Cable

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Keep the steps in checkbox (`- [ ]`) form.

**Goal:** Remove Litestack and use Rails' native SQLite adapter, Solid Cache, and Solid Cable while preserving the existing production database and Fly persistent-volume behavior.

**Architecture:** Active Record uses Rails 8.1's built-in `sqlite3` adapter. Solid Cache and Solid Cable use their own SQLite databases in production, sharing the existing persistent `/data` volume but not the primary database file. Development and test use separate local SQLite databases; test retains Action Cable's test adapter. Configure connection pools and lock wait explicitly, and rely on Rails 8.1 adapter PRAGMA defaults unless a measured need justifies an override.

**Tech Stack:** Rails 8.1.4.1, Ruby 3.4.13, sqlite3 2.1.x, solid_cache, solid_cable, SQLite.

**Context:** `doc/rails-8-upgrade-plan.md`; current production primary DB path is `/data/data.sqlite3`.

## Global Constraints

- Preserve all existing primary database data at `/data/data.sqlite3`; do not rename, recreate, or seed over it.
- Keep all production SQLite files on the same Fly persistent volume mounted at `/data`.
- Keep the Rails app on Rails 8.1 and Ruby 3.4.13 unless a verified dependency requirement forces a change.
- Keep production Action Cable behavior available and test broadcasts/connections end-to-end.
- Keep development and test isolated from production and each other; preserve the current development DB contents or explicitly copy/reseed them before changing its path.
- Do not retain the Litestack Git SHA dependency after all runtime references are removed.
- Use Rails 8.1 SQLite adapter defaults: `foreign_keys: true`, `journal_mode: wal`, `synchronous: normal`, `mmap_size: 134217728`, `journal_size_limit: 67108864`, and `cache_size: 2000`. Override primary production `synchronous` to `full` for stronger durability of grocery data; keep service databases at Rails' `normal` default.
- Set `timeout: 5000` milliseconds and `pool: <%= ENV.fetch("RAILS_MAX_THREADS") { 5 } %>` for every SQLite database. Do not carry over Litestack's `idle_timeout: 0` setting.
- All persistent SQLite databases must be local files on the Fly volume, not an ephemeral container filesystem or a network filesystem.

## Review Focus

- Existing primary data remains readable and writable after the adapter change; prove with a copy of the production database and a staging run.
- Primary, cache, and cable connections resolve to their intended database files; inspect each configured connection in tests or a staging diagnostic.
- Cache and cable tables are initialized without overwriting the primary schema; run each database's prepare task and verify the tables in the correct files.
- SQLite locking remains acceptable under simultaneous API writes, cache activity, and cable polling; exercise concurrent requests and monitor `SQLITE_BUSY`/lock errors.
- A Fly restart retains the primary file and initializes/reuses cache and cable files on the persistent volume; verify in staging.

---

## File Map

- `Gemfile`, `Gemfile.lock`: remove Litestack and add Rails-compatible Solid Cache and Solid Cable gems.
- `config/database.yml`: change the adapter to `sqlite3`, keep `/data/data.sqlite3` as production primary, define separate `/data/cache.sqlite3` and `/data/cable.sqlite3` databases, and apply common connection settings.
- `config/cache.yml`: select Solid Cache and its `cache` database in production; use a local cache DB only if explicitly enabled in non-production, otherwise preserve current development/test cache behavior.
- `config/cable.yml`: select Solid Cable in production and keep `test` adapter for tests; configure its DB connection and message retention.
- `config/environments/production.rb`: remove `:litecache`; use Solid Cache's store configuration without duplicating configuration from `cache.yml`.
- `db/cache_schema.rb` and `db/cable_schema.rb` (or installer-generated equivalent paths): schemas for the separate databases; confirm paths match Rails/Solid configuration.
- `test/**/*`: cover cache-store read/write/expiry behavior, cable broadcasts, adapter selection, and configured DB separation.
- `doc/rails-8-upgrade-plan.md`: revise the completed upgrade record only where its current statements about Litestack represent present state; preserve historical upgrade details.
- `Dockerfile`, Fly config/deployment docs: change only if required to ensure Solid DB schema preparation or persistent volume access.

## Implementation Tasks

### Task 1: Capture and protect existing database behavior

**Files:**
- Test: relevant files under `test/`
- Read-only input: a sanitized copy of the current production SQLite DB, located at `db/development/production.sqlite3`

- [ ] Record current primary DB schema version and table counts from a copy; do not run migration or prepare tasks against production.
- [ ] Add/identify a regression test proving a representative existing account, item, store, and store-item row can be read through Active Record.
- [ ] Record current Action Cable tests and production channel usage; identify the expected connection, broadcast, and subscription behavior for Solid Cable.
- [ ] Run the focused baseline Rails and cable tests and preserve any pre-existing failures separately.

### Task 2: Add Solid gems and switch Active Record to Rails' adapter

**Files:**
- Modify: `Gemfile`, `Gemfile.lock`, `config/database.yml`
- Test: relevant Active Record and model tests

- [ ] Add `solid_cache` and `solid_cable` at versions compatible with Rails 8.1.4.1 and Ruby 3.4.13; resolve and record exact versions in the lockfile.
- [ ] Remove the Litestack Git dependency only after Solid gems resolve and the required configuration is in place.
- [ ] Set the shared SQLite config to `adapter: sqlite3`, `pool: <%= ENV.fetch("RAILS_MAX_THREADS") { 5 } %>`, and `timeout: 5000`.
- [ ] Retain Rails 8.1 SQLite adapter PRAGMA defaults instead of repeating them in YAML. If explicit declarations are needed for clarity, set only the same values: `foreign_keys: true`, `journal_mode: wal`, `synchronous: normal`, `mmap_size: 134217728`, `journal_size_limit: 67108864`, `cache_size: 2000`.
- [ ] Remove `idle_timeout: 0`; do not add an arbitrary larger connection pool or cache/mmap sizes without concurrency or memory measurements.
- [ ] Configure development and test databases as distinct local SQLite files. Preserve the current development database at `Litesupport.root("development").join("production.sqlite3")` by retaining its resolved path without Litestack ERB helpers or copying it safely to the new path; keep test database ephemeral and ensure test setup never points to development or production data.
- [ ] Preserve production primary path exactly as `/data/data.sqlite3`.
- [ ] Run model/controller tests and `bin/rails db:prepare` only against disposable development/test databases; verify the existing DB copy is opened in place without destructive migration behavior.

### Task 3: Configure Solid Cache on its own SQLite database

**Files:**
- Modify: `config/cache.yml`, `config/environments/production.rb`, `config/database.yml`
- Create/update: Solid Cache schema file(s)
- Test: cache tests under `test/`

- [ ] Configure Solid Cache production store to use the named `cache` database, not the primary database implicitly.
- [ ] Define production cache DB as `/data/cache.sqlite3` with the shared SQLite connection defaults; do not share `/data/data.sqlite3`.
- [ ] Preserve current `:memory_store` development behavior and `:null_store` test behavior unless an existing app test requires a different explicitly isolated store.
- [ ] Generate/apply Solid Cache schema using the supported installer/schema task for the locked gem version; confirm the cache schema is loaded into the cache DB only.
- [ ] Add tests for write/read, expiration, and cache clear against the configured store; assert cache activity does not change primary DB schema or records.
- [ ] Run focused cache tests and inspect the resolved Solid Cache connection configuration.

### Task 4: Configure Solid Cable on its own SQLite database

**Files:**
- Modify: `config/cable.yml`, `config/database.yml`
- Create/update: Solid Cable schema file(s)
- Test: Action Cable connection/channel tests and relevant Playwright E2E tests

- [ ] Set production Action Cable adapter to `solid_cable` and connect it to the named `cable` database.
- [ ] Define production cable DB as `/data/cable.sqlite3` with the shared SQLite connection defaults; do not share the primary database.
- [ ] Keep `adapter: test` for Rails test environment and retain development's existing local cable behavior unless tests or local workflow require Solid Cable there.
- [ ] Use Solid Cable's documented polling and retention defaults initially, or explicitly select a short retention (for example, five minutes) only after confirming current frontend subscriptions do not rely on replay after reconnect. Document the selected value and rationale.
- [ ] Generate/apply Solid Cable schema to the cable DB only.
- [ ] Add/adjust tests for successful subscription, broadcast delivery, disconnect/reconnect, and message cleanup behavior expected by the app.
- [ ] Run Rails cable tests and Playwright flows that exercise Action Cable.

### Task 5: Remove Litestack references and verify runtime boot

**Files:**
- Modify: `Gemfile`, `Gemfile.lock`, `config/database.yml`, `config/cable.yml`, environment configs, docs

- [ ] Search the repo for `Litesupport`, `Litedb`, `litecache`, `litecable`, `litestack`, and `idle_timeout`; remove obsolete config, comments, and references.
- [ ] Confirm Rails boot and `bin/rails zeitwerk:check` succeed without Litestack loaded.
- [ ] Confirm `bundle exec rails runner` can inspect all configured production database names/paths without connecting to or mutating real production data.
- [ ] Update documentation describing current persistence/cache/cable architecture and keep the historical upgrade record accurate.

### Task 6: Validate SQLite durability, concurrency, and deployment

**Files:**
- Potentially modify: `config/database.yml`, `Dockerfile`, Fly deployment configuration/docs

- [ ] Verify each SQLite connection reports WAL mode, foreign keys enabled, synchronous mode `NORMAL`, and the expected mmap/journal/cache values.
- [ ] Document the durability tradeoff of `synchronous: normal`: committed data survives process crashes, but the latest commit may be lost on OS crash or power loss. If that risk is unacceptable for primary grocery data, override primary DB to `synchronous: full` and measure its write impact; do not change Solid service DBs without a reason.
- [ ] Verify the Fly deployment is a single machine/process writer or otherwise prove the volume/SQLite locking topology is safe; SQLite WAL must not be used over a network filesystem and separate Fly machines must not concurrently mount/write these DB files.
- [ ] Verify WAL sidecars (`-wal` and `-shm`) are created beside each DB on the persistent volume and that the volume has room for database and WAL growth.
- [ ] On staging, back up the primary DB, deploy, prepare Solid schemas, verify API reads/writes, cache operations, Action Cable subscription/broadcast, and restart persistence.
- [ ] Run Rails tests, Vitest, Playwright, JavaScript/CSS builds, production asset precompile, and Docker image build. Record exact output and any skipped deployment checks.
- [ ] Prepare rollback using the previous image and existing primary DB file; cache and cable DBs may be disposable/recreated, but the primary DB must remain intact.

## Completion Criteria

- No Litestack gem, adapter, initializer, or configuration reference remains.
- Active Record uses Rails' native `sqlite3` adapter and the production primary DB remains `/data/data.sqlite3`.
- Solid Cache and Solid Cable are configured with separate SQLite files on the persistent `/data` volume and their own schemas.
- All SQLite DBs use Rails 8.1 adapter PRAGMA defaults, `timeout: 5000`, and a pool sized to `RAILS_MAX_THREADS` (default 5), except the documented production primary durability override to `synchronous: full`.
- The app's Rails, cache, Action Cable, frontend, and deployment checks pass; a copied existing DB and Fly restart persistence are verified before production rollout.

## Execution Notes

- Installed Solid Cache `1.0.10` and Solid Cable `4.1.0`; removed the Litestack Git dependency. Rails' `active_job/railtie` is enabled because Solid Cable's trim job depends on Active Job and Rails eager loading loads that job in production.
- Production retains `/data/data.sqlite3` and adds `/data/cache.sqlite3` and `/data/cable.sqlite3`. Test uses separate primary/cache/cable SQLite files, while the Action Cable test adapter remains selected by default in tests. Development uses the existing database path resolved as `db/development/production.sqlite3`; its local cable adapter is Rails' in-process `async` adapter.
- The primary production DB uses `synchronous: full`; service DBs use Rails' `normal` default. All DBs share `timeout: 5000` and `pool: RAILS_MAX_THREADS` (default `5`). Rails 8.1's SQLite adapter supplies the other documented defaults.
- Added behavioral tests for cache persistence across instances, expiration and clearing, plus a Solid Cable SQLite-backed subscriber broadcast. The initial Solid Cable eager-load check identified its Active Job dependency; enabling the Active Job railtie resolved it.
- A disposable production Docker boot exposed a pre-existing duplicate case-insensitive seed for “Spaghetti sauce”. The seed now represents the product once with Walmart and both Aldi store placements, matching the model's account-scoped uniqueness rule.
- Remaining validation: finish the fresh-volume container smoke test, repeat the full Rails/Vitest/Playwright/build checks after the final changes, and perform Fly staging checks against a copy of the existing primary DB before production rollout.

## Research Sources

- [Rails 8.1.4.1 SQLite adapter source](https://github.com/rails/rails/blob/v8.1.4.1/activerecord/lib/active_record/connection_adapters/sqlite3_adapter.rb) — built-in default pragmas and `timeout` handling.
- [Rails SQLite configuration guide](https://guides.rubyonrails.org/configuring.html#configuring-an-sqlite3-database) — adapter, pool, timeout, SQLite workload caveat.
- [Solid Cache README](https://github.com/rails/solid_cache) — SQLite configuration, separate database, schema setup, FIFO behavior.
- [Solid Cable README](https://github.com/rails/solid_cable) — SQLite support, separate database recommendation, polling and retention behavior.
- [SQLite PRAGMA documentation](https://www.sqlite.org/pragma.html) — WAL and synchronous mode durability details.
- [SQLite WAL documentation](https://www.sqlite.org/wal.html) — WAL concurrency and filesystem constraints.
