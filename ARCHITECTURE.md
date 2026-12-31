# Architecture

## Overview
Pochimail is an Electron app. It connects to Gmail, Outlook or IMAP, syncs message headers, classifies email with local models, and proposes actions (archive, delete to Trash, unsubscribe, label, save attachments) that the user reviews. Every action is logged with its inverse. The database stores what Pochimail found and did, never what emails say ([ADR 0014](docs/adr/0014-store-reports-and-actions-not-mail.md)).

## Layout
- `apps/`: products (`desktop`, `cli`, `website`). Apps compose packages; nothing imports an app.
- `packages/`: everything shared, tooling included (`ci`: repository checks; `tsconfig`: compiler base).

## Layers ([ADR 0015](docs/adr/0015-bounded-context-packages-and-quality-gates.md))
A layer imports only what its row allows. `.dependency-cruiser.cjs` enforces it (`pnpm arch`).

| Layer | Packages | Imports |
|---|---|---|
| Base | `kernel`: Result, ids, errors, clock, event envelope | nothing |
| Domain | `accounts`, `mailbox`, `classification`, `cleanup`, `actions`, `documents` | `kernel`, `zod`; never another domain, only ids and events |
| Infrastructure | `logger`, `pipeline` (event bus, jobs, outbox, scheduling) | `kernel`; `pipeline` also `logger` |
| Adapters | `db` (one encrypted SQLite file), `net` (allow-listed HTTP, OAuth), `gmail`, `graph`, `imap`, `ai` | the domains whose ports they implement, `kernel`, `logger`; never another adapter except `gmail`/`graph`/`imap` → `net` |
| Workflows | `workflows`: events → commands | domains, `pipeline`; the only place domains meet |
| Testing | `testing`: in-memory adapters, fixture mailbox, contract suites | anything, in tests only |
| UI | `ui`: design system | nothing internal |
| Apps | `desktop`, `cli` | everything |

`net` imports no domain: it defines the ports it needs (`oauth/ports.ts`) and the caller implements them. `db` also implements the `pipeline` job-queue and outbox ports; `net` reuses its retry backoff.

## Inside a package
- Domain: `model/`, `ports/`, `policies/`, `use-cases/`, `events.ts`, `testing/` (its in-memory adapters).
- `db/src`: one folder per domain, plus `jobs/`, `read-models/` and `shared/` (the SQL helpers). Folders never import each other.
- `desktop/src/worker`: one folder per feature (`accounts`, `activity`, `cleanup`, `documents`, `learning`, `models`, `review`, `scan`, `signals`, `sync`, …) with its procedures, one `wire-*.ts` and tests. `common/`: what two features share. `runtime/`: real adapters. `app.ts` composes. Features never import each other. `src/providers` registers providers.

## Processes
| Process | Does |
|---|---|
| renderer | React UI, sandboxed; talks to the worker through `apps/desktop/src/shared` |
| preload | `requestWorkerPort`, `openMailAppLink`, `openGmailSearch`, `openGmailMessage`, `showInFinder`, `chooseFolder`, `onOpenScreen`, `setWindowTheme`, `eraseEverything`, `updates`, `storage` |
| main | windows, OS, keychain, supervision; tells the worker the power state and shows its notifications (one-way messages) |
| worker | runs domains, workflows, pipeline and adapters |
| model host | local inference |

## A scan
1. **accounts**: OAuth PKCE or IMAP password, stored encrypted.
2. **mailbox**: Gmail history, IMAP, Graph delta → message records → `messages synced`.
3. **classification**: type, signals → `messages classified`.
4. **cleanup**: recommendations; protected email never pre-selected → `recommendations ready`.
5. **actions**: the user approves; log as pending, apply through the provider, mark applied with its inverse.
6. **workflows** chain each step; **pipeline** runs them as jobs with batching, retries and an outbox.

## Start reading
- Use case: `packages/accounts/src/use-cases/connect-account.ts`
- A port and its contract suite: `packages/accounts/src/ports/secret-store.ts` and `packages/accounts/src/testing/secret-store-contract.ts`
- The scan flow: `packages/workflows/src/use-cases/run-scan.ts` and `packages/workflows/src/jobs/scan-pipeline.ts`
- IPC: `apps/desktop/src/shared/ipc/`
- Boundaries: `.dependency-cruiser.cjs`

## Releases
Releases are direct downloads from GitHub Releases, unsigned in v1 ([docs/release.md](docs/release.md)). The app only notices new versions: it reads `latest.json` from the latest Release and opens the download page. There is no `electron-updater`. Models update separately through a signed manifest with SHA-256 per file ([ADR 0006](docs/adr/0006-local-ai-runtimes-and-models.md)). The repository owner and name live in the root `package.json` `repository` field; a test checks the update notice's URLs against it. Security rules: [docs/security.md](docs/security.md).
