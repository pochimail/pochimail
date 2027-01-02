# 0029 — Apps share logic through packages

Status: Accepted (2027-01-02) · Amends: [ADR 0001](0001-monorepo-and-package-manager.md), [ADR 0015](0015-bounded-context-packages-and-quality-gates.md), [ADR 0028](0028-terminal-client-of-the-app.md)

## Context
The desktop app, the terminal ([#414](https://github.com/pochimail/pochimail/issues/414)) and the MCP server ([#784](https://github.com/pochimail/pochimail/issues/784)) need the same features. Domains and adapters are packages already; the request contract, provider registrations and handlers sit inside `apps/desktop`.

## Decision
Apps stay thin. What two apps could use lives in a package.

- `packages/providers` (Shared): provider registrations, without React or adapters.
- `packages/protocol` (Shared): the request contract, RPC client and server, transports, socket file shapes, settings and model status shapes. It may import `providers`, domain models and policies, `kernel` and `zod`.
- `packages/engine` (a new kind, composition): handlers, feature procedures, wiring and the socket server. Only an app that owns the data runs it. It may import domains, `workflows`, `pipeline`, adapters, `protocol` and `providers`.
- `apps/cli`: the `pochi` client. `apps/mcp`: the MCP server. Both import only `protocol`, `providers` and `kernel`.
- `apps/sandbox`: the developer tool, until now `apps/cli`.
- `apps/desktop`: main, preload, renderer, model host and a worker entry that passes platform pieces (secrets, browser, dialogs, notifications, model) into `engine`.

No package imports Electron or an app, and no app imports another's source. The desktop build takes the CLI's entry as one more input, so `pochi` stays the app binary run with `--cli`: the RunAsNode fuse stays off and no second runtime ships.

At run time nothing changes from ADR 0028: the installed app is the only process on the database and keys.

## Order
Moves keep behaviour, one per pull request. `sandbox` and `providers` are done. `protocol`, `apps/cli` and `engine` follow 1.2.0: no terminal feature needs them, so until then the client is `apps/desktop/src/cli`. A package appears in ARCHITECTURE.md and the import rules with its move.

## Consequences
- A new app reuses the contract without reaching into the desktop app.
- `protocol` reads domain types, so domains now meet there as shapes as well as in `workflows` as behaviour.

## Alternatives considered
- The CLI as a folder of `apps/desktop`: MCP would import an app.
- A standalone program: a second runtime to ship and update.
- A second process running `engine`: the races in ADR 0028.
