# 0002 — Electron process model and IPC streaming

Status: Accepted (2026-11-17)

## Context
The UI must stay instant during a 100k-message sync and model inference. Mail data must never reach a context email content could compromise.

## Decision
- **main**: windows, lifecycle, tray or menu bar, login item, notifications, OS calls, update checks, the session network filter. It holds no mail.
- **worker**: one `utilityProcess` running the composition root (domains, workflows, adapters, job workers). It owns the database.
- **model host**: a second `utilityProcess` running `node-llama-cpp` and embeddings, so a model crash spares the worker. Main supervises it (ping, restart with back-off, a new private port per restart); the worker re-sends in-flight requests.
- **renderer**: React 19 SPA (electron-vite, TanStack, React Compiler). No Node access.
- **Transport**: main creates a `MessageChannelMain` and gives one port to the worker and one to the renderer through the preload. Renderer and worker traffic bypasses main.
- **Preload**: exposes `requestWorkerPort`, `openMailAppLink` (`mailto:`, `message:` only), `openGmailSearch` ([#400](https://github.com/pochimail/pochimail/issues/400)), `openGmailMessage` and `showInFinder` ([#365](https://github.com/pochimail/pochimail/issues/365)), `chooseFolder`, `onOpenScreen` (a notification click), `setWindowTheme` ([#397](https://github.com/pochimail/pochimail/issues/397)), `eraseEverything`, `updates` and `storage`, each validated; main refuses senders other than the app page. Main builds the message link, only for a connected Gmail account, and reveals only real paths inside saved-document folders. The worker, never the renderer, sends it both lists. No other mail data goes through main.
- **Protocol**: an in-house typed RPC and subscription layer over the port, with zod schemas shared by both sides in `apps/desktop/src/shared/ipc/`.
- **Streaming**: the worker flushes batched events every 50 ms (max batch 500), with at most 2 unacknowledged batches; latest-state events (progress) are coalesced per key. Nothing is dropped.
- **Renderer data**: TanStack Query caches updated from events, no polling; optimistic mutations are reconciled on `ActionApplied` or `ActionFailed`.
- **Untrusted HTML**, if ever shown: sandboxed iframe, own CSP, no remote images or preload.
- **Hardening**: contextIsolation, sandbox, no nodeIntegration, `webSecurity`, strict CSP without `unsafe-inline`, navigation and `window.open` blocked, permissions denied by default, packaging Fuses (RunAsNode off, cookie encryption, ASAR integrity, only-load-from-asar), Electron on a supported major. A checklist test enforces it.

## Consequences
Every message is schema-validated on both sides. Jobs are persistent, so main can restart the worker without losing state ([ADR 0003](0003-hexagonal-core-events-outbox.md)).

## Alternatives considered
- `electron-trpc` and forks: every message passes through `ipcMain`; no maintained MessagePort adapter; a supply-chain dependency.
- All in main: blocks the UI, more exposed.
- `worker_threads`: no isolation from native crashes.
