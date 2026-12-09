# Rails 8 Upgrade Plan

**Goal:** Upgrade Groceries from Rails 7.1.3 to the latest Rails 8.1 patch release available when implementation begins, preserving the API, React asset build, and LiteStack-backed persistence and cable behavior.

**Recommendation:** Treat Rails 8 as a staged framework upgrade: bring the app through Rails 7.2, Rails 8.0, then Rails 8.1. Keep Sprockets and LiteStack where compatible; use a full SHA for any Git-sourced dependency. Do not adopt optional Rails 8 infrastructure (Solid Cache, Solid Queue, Solid Cable, Kamal, or Propshaft) as part of this work.

## Current State

- At plan creation, `Gemfile` pinned Ruby `3.3.0` and Rails `~> 7.1.3`; `Gemfile.lock` resolved Rails `7.1.3`.
- The Rails app is API-only (`config/application.rb`), with `config.load_defaults 7.1` and a custom `SnakeCaseParameters` middleware.
- Persistence, cache, and Action Cable use `litestack ~> 0.4.3` (`litedb`, `litecache`, `litecable`) over SQLite. This is the largest compatibility uncertainty and needs a dedicated compatibility spike before broad edits.
- Assets use Sprockets with `jsbundling-rails` and `cssbundling-rails`; frontend dependencies include `@rails/actioncable ^7.1.3`. Rails 8 uses Propshaft for new apps, but migration is not required for an existing Sprockets app.
- Production builds and runs in the `Dockerfile`, deploys to Fly.io, and persists SQLite data at `/data/data.sqlite3`.
- There is a Rails Minitest suite covering controllers, models, and Action Cable, plus Vitest and Playwright suites. No CI workflow is present in the repository.

## Version and Upgrade Policy

As of 2026-12-09, Rails 8.1.4.1 is the latest patch release listed by Rails. The official minimum is Ruby 3.2.0, but Rails 8.1.4.1's Action View source uses anonymous argument forwarding inside a block, which Ruby 3.3.0 cannot parse. The executed upgrade therefore uses Ruby 3.4.13, the latest Ruby 3.4 patch release on this date, in `.ruby-version`, `Gemfile`, and the Docker build argument. Rails 7.2.4, Rails 8.0.5.2, and Rails 8.1.4.1 were used for the staged progression.

Follow the official version-by-version path:

1. Resolve warnings and compatibility concerns on the latest Rails 7.1 patch.
2. Upgrade to the latest Rails 7.2 patch and settle warnings/failures.
3. Upgrade to the latest Rails 8.0 patch and settle warnings/failures.
4. Upgrade to the latest Rails 8.1 patch and settle warnings/failures.

Update the Rails JavaScript packages alongside Rails where supported. For each major/minor step, review `bin/rails app:update` output manually rather than accepting generated config wholesale. Keep `config.load_defaults` at 7.1 initially; adopt 7.2, 8.0, and 8.1 defaults in separate reviewed changes after behavior is understood. The target can run Rails 8.1 while retaining 7.1 defaults temporarily.

## Execution Results (2026-12-09)

- Upgraded in sequence through Rails `7.2.4`, `8.0.5.2`, and `8.1.4.1`; Rails 8.1 is now pinned with `~> 8.1.4`.
- At the time of the Rails upgrade, LiteStack `0.4.4` required `sqlite3 < 2.0`, which conflicted with Rails 8's SQLite adapter requirement (`sqlite3 >= 2.1`). The upgrade temporarily pinned upstream's unreleased `0.4.5` commit `e598e1b1f0d46f45df1e2c6213ff9b136b63d9bf`, which widened its SQLite range to `< 3.0`.
- Updated `@rails/actioncable` to `8.1.401`, `jbuilder` to `2.15.1`, removed the obsolete `sqlite3_production_warning` setting, set `config.load_defaults 8.1`, and updated the schema format marker to `ActiveRecord::Schema[8.1]`.
- Fixed Vitest discovery to include only `app/javascript` tests. Before this change, Vitest also collected Playwright `e2e/*.spec.js` files and raised collection errors plus blocked localhost connection errors. Playwright continues to run those end-to-end files.
- Validation passed: Rails Minitest 27/27 (164 assertions), Vitest 52/52, Playwright 12/12, JavaScript and CSS builds, Zeitwerk eager-load check, Bootsnap precompile, and production asset precompile.
- Docker image and Fly staging checks were not run because Docker is unavailable in this environment. Production asset and Bootsnap build steps ran locally; they do not replace a container build or persistent-volume staging check.
- The existing production SQLite file was not copied and opened with the upgraded stack. Rails/API behavior was exercised through tests, but `/up`, the Fly volume, and restart persistence still need staging verification.
- Builds emit existing non-failing notices for `caniuse-lite` being outdated and Ruby 3.4's future `ostruct` default-gem change through `json-2.7.1`.
- Refreshing `package-lock.json` reported 48 npm audit findings, including 5 critical; the findings were not audited or changed as part of this Rails upgrade.
- Existing user changes in `config/database.yml` and `todo.txt` were left intact.

## Follow-up: Replace LiteStack (2026-12-09)

- Replaced LiteStack's Active Record adapter with Rails' native `sqlite3` adapter and removed the pinned LiteStack Git dependency.
- Added Solid Cache `1.0.10` and Solid Cable `4.1.0`. Production uses separate `/data/cache.sqlite3` and `/data/cable.sqlite3` files on the existing Fly volume; `/data/data.sqlite3` remains the primary application database.
- Rails 8.1 SQLite defaults remain in effect for service databases, with a 5,000 ms lock timeout and `RAILS_MAX_THREADS` connection pool. The primary database overrides `synchronous` to `FULL` to favor durability for user data; cache and cable use Rails' `NORMAL` default.
- Test cache and cable each use isolated SQLite files. A behavioral test exercises Solid Cache persistence/expiry/clear and a real Solid Cable subscriber broadcast through SQLite.
- Production schema preparation and Fly restart persistence still require staging verification; no production database or Fly deployment was modified during this follow-up.

## Work Plan

### 1. Establish a reliable baseline

- Confirm the exact resolved Rails and Ruby versions and whether the working tree is clean.
- Run `bin/rails test`, `bun run test`, `bun run test:e2e`, `bun run build`, and `bun run build:css`; record existing failures separately from upgrade regressions.
- Build the production Docker image and confirm the Rails health endpoint and persisted `/data` volume behavior in the current deployment workflow.
- Identify any missing high-value coverage for bulk PATCH validation/rollback, camelCase JSON response keys, request snake_case conversion, Action Cable broadcasts/connections, and startup with an existing SQLite database. Add focused coverage before changing Rails if those flows are not adequately exercised.

### 2. Prove LiteStack compatibility

- Check the current LiteStack release's supported Rails/Ruby matrix and release notes, and inspect its dependency constraints against Rails 7.2, 8.0, and 8.1.
- In a disposable branch, resolve each intended Rails step with the existing `litestack ~> 0.4.3`; verify boot, database tasks, cache access, and Action Cable tests at each step.
- If the current constraint blocks the target, identify the smallest compatible LiteStack version and verify its storage format and upgrade behavior against a copy of the production SQLite database. Do not replace LiteStack with Solid components as an incidental dependency fix.
- Gate the full upgrade on preserving access to existing `/data/data.sqlite3` data and compatibility with the deployed Fly volume layout.

### 3. Upgrade Rails incrementally

For each intermediate version (7.2, 8.0, then 8.1):

- Change the Rails constraint in `Gemfile` and run `bundle update rails` (plus only the Rails components/gems required to resolve the new version).
- Update `@rails/actioncable` in `package.json` to the corresponding compatible release and refresh the existing Bun lockfile using the repository's package manager workflow.
- Run `bin/rails app:update`; apply only intentional changes to `config/`, `bin/`, and generated files. Preserve API-only configuration, custom middleware ordering, LiteStack adapters, and existing asset pipeline unless a verified incompatibility requires a targeted change.
- Use framework deprecation reporting in development/test; address warnings from app code and dependencies before advancing. Review changed framework defaults and keep them opt-in until their effects are checked.
- Run Rails tests and frontend suites after each step. Diagnose regressions at that version rather than carrying them into the next step.

### 4. Validate framework defaults and app behavior

- Review Rails 8.0 defaults called out by the official guides, including `Regexp.timeout`, strict freshness handling, and timezone preservation; add focused regression checks where they affect this app.
- Review Rails 7.2 defaults introduced along the path, especially migration timestamp validation and SQLite/Active Record behavior relevant to the schema.
- Enable new defaults gradually in `config/initializers/new_framework_defaults_*.rb` if generated, test each group, then update `config.load_defaults` and remove the transitional initializer only when all defaults are accepted.
- Check API behavior end to end: bulk item/category/store/store-item synchronization, 422 validation response shape, JSON camelization, snake_case request parsing, root SPA fallback, and `/up` health check.
- Confirm existing schema migrations still run from an empty database and that a copy of an existing database boots and serves data without destructive schema changes.

### 5. Validate build and deployment

- Run the complete Rails, Vitest, and Playwright suites plus both JS/CSS asset builds.
- Build the production Docker image with the pinned Ruby 3.4.13 image, verify asset precompilation and bootsnap precompilation, and start the container against a disposable persistent data volume.
- In Fly staging (or an equivalent isolated deployment), verify startup, `/up`, API reads/writes, cable connectivity, and persistence across a restart. Confirm the configured health check and static asset serving still work.
- Deploy with a rollback path that retains the existing persistent volume and previous image. Do not run destructive database commands as part of deployment.

## Files Expected to Change During Implementation

- `Gemfile`, `Gemfile.lock`: Rails and any confirmed compatible gem versions.
- `package.json`, `bun.lockb`: Rails Action Cable frontend package alignment if required.
- `config/application.rb`, `config/environments/*.rb`, `config/initializers/*`, `bin/*`: reviewed `app:update` changes and staged framework defaults.
- `db/schema.rb`: schema format version only if Rails updates it; inspect carefully and do not treat it as an application data migration.
- `Dockerfile` and possibly `fly.toml`: only if a verified Rails/runtime requirement needs adjustment.
- `test/**/*`: regression coverage identified in baseline and compatibility work.

## Completion Criteria

- Rails resolves to Rails 8.1.4.1 and Ruby is pinned to 3.4.13 across the app and Docker build.
- Rails tests, Vitest tests, Playwright tests, asset builds, Bootsnap precompile, and production asset precompile pass. Docker image and Fly staging validation remain outstanding because Docker is unavailable in the execution environment.
- LiteStack database, cache, and Action Cable behavior pass the automated suite; reading a copy of the production SQLite file with the upgraded stack remains unverified.
- API response/request conventions and SPA behavior pass Rails and Playwright tests. Health check and Fly persistent-volume behavior remain unverified pending a container/staging run.
- All new Rails deprecation warnings attributable to application code are resolved; framework defaults are either tested and enabled or deliberately deferred with a tracked reason.

## Research Sources

- [Rails upgrade guide](https://guides.rubyonrails.org/upgrading_ruby_on_rails.html) — Ruby floors, one-step-at-a-time procedure, `app:update`, and staged framework defaults.
- [Rails 8.0 release notes](https://guides.rubyonrails.org/8_0_release_notes.html) — recommends upgrading through Rails 7.2 first and documents Rails 8.0 changes.
- [Rails 8.1 release notes](https://guides.rubyonrails.org/8_1_release_notes.html) — recommends upgrading through Rails 8.0 before 8.1.
- [Rails release announcements](https://rubyonrails.org/category/releases) — verify the latest security/patch release before implementation.
- [Ruby 3.4.13 release](https://www.ruby-lang.org/en/news/2026/11/18/ruby-3-4-13-released/) — latest Ruby 3.4 patch release used here.
- [LiteStack upstream gemspec](https://github.com/oldmoe/litestack/blob/e598e1b1f0d46f45df1e2c6213ff9b136b63d9bf/litestack.gemspec) — pinned `0.4.5` commit's SQLite dependency range.
