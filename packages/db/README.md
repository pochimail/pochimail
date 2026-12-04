# @pochimail/db

## Why this package exists
Adapter package.
One encrypted SQLite database implementing every domain's repository ports (ADR 0005, 0014).

## Owns
- Opening the database, migrations, pruning, one folder per domain (`accounts`, `mailbox`, …) that never imports another, and `shared/` for the SQL helpers they all use.

## May import
Domain packages (port types), `kernel`, `logger`, `better-sqlite3-multiple-ciphers`. Tests also use `testing` and `workflows` (the restart-resume test runs the real scan on the real database).

## Must not contain
- Business rules; content fields forbidden by ADR 0014.

## Released schemas
Every release freezes its database: at release time (1) add the new migration files to `packages/ci/shipped-migrations.json` (`pnpm quality` then fails if one is edited), (2) commit a database written by that release as `src/fixtures/released-v<N>.db` with its `released-v<N>.expected.json`, and add it to `FIXTURES` in `released-schema.test.ts`. A fixture is never regenerated; a later migration changes only the expected dumps.
