# 0028 — The terminal is a client of the installed app

Status: Accepted (2027-01-01) · Amends: [ADR 0002](0002-electron-process-model-and-ipc.md)

## Context
People and scripts want everything the app does from a terminal ([#414](https://github.com/pochimail/pochimail/issues/414)). A second process on the same profile would replay the app's unfinished actions and could lose a refreshed token; outside Electron the Windows and Linux keys cannot be read.

## Decision
- **`pochi` is a client of the installed app**, never a second Pochimail. One process owns the database, keys, tokens and sync.
- **Local socket only**: a Unix socket or named pipe opened by the worker, so main holds no mail. A random token in the profile and a matching version are required. Each connection is served by `serveRpc`, with the screens' requests and schemas; handlers stay where they are. No network port.
- **App closed**: `pochi` starts it without a window. It quits after 5 idle minutes, except on Linux without a password manager, where that would forget sign-ins.
- **Confirmation** is the client's: every change asks, what cannot be undone is typed, there is no `--yes`, and with nobody to answer nothing happens. Passwords use hidden input, never an argument, variable or log.
- **Per system**: macOS declares the app without a Dock icon and shows it at a normal launch, so the icon appears a moment later. Windows runs `pochi` through a `.cmd` file, without which typed input reaches the shell. The app always leaves through `quit`.
- **Code** lives in `apps/desktop/src/cli`. `apps/cli` stays the developer tool.
- **Not in 1.2.0**: servers and SSH. Starting the app without a desktop session can wait on a keychain prompt nobody sees.

## Consequences
The app must be installed. Any program running as the user can use the socket, as it can already reach the stored keys; the confirmation does not stop it. The MCP server ([#784](https://github.com/pochimail/pochimail/issues/784), 1.3.0) uses the same socket; how it confirms changes is decided then.

## Alternatives considered
- Open the database from the terminal: the races above.
- Move the handlers into a shared package: a large move with no second place that runs them.
- A local HTTP server: a network port any web page can try.
