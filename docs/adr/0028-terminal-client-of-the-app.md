# 0028 — The terminal is a client of the installed app

Status: Accepted (2027-01-01) · Amends: [ADR 0002](0002-electron-process-model-and-ipc.md) · Amended by [0029](0029-shared-packages-for-apps.md) (code)

## Context
People and scripts want the app's features in a terminal ([#414](https://github.com/pochimail/pochimail/issues/414)). A second process on the profile would replay unfinished actions and could lose a refreshed token; outside Electron the Windows and Linux keys cannot be read.

## Decision
- **`pochi` is a client of the installed app**: one process still owns the database, keys, tokens and sync.
- **Local socket only**, no network port: a Unix socket or named pipe opened by the worker, so main holds no mail. `serveRpc` serves each connection the screens' requests; handlers stay put.
- **A second entry into the worker.** It skips ADR 0002's sender check and is authenticated by a token: a wrong or missing one, or another version, is rejected. The Unix socket and the token file are readable by their owner only. On Windows the pipe has a random name and the system's default access, and the profile folder protects the token file.
- **App closed**: `pochi` starts it without a window. It quits when idle for 5 minutes, unless that would forget sign-ins (Linux without a password manager).
- **Confirmation is the client's; the socket enforces none.** `pochi` asks before every change, irreversible ones are typed, there is no `--yes`, and with nobody to answer nothing happens. Passwords use hidden input, never an argument, variable or log.
- **Per system**: macOS shows the Dock icon only at a normal launch, slightly later. Windows runs `pochi` through a `.cmd` file, without which typed input reaches the shell. The app always leaves through `quit`.
- **Code**: `apps/desktop/src/cli`; `apps/cli` stays the developer tool.
- **Not in 1.2.0**: servers and SSH. A start there can hang on an unseen keychain prompt.

## Consequences
**Any process that can read the profile gets the same access as the app's screens**, and can skip the confirmation. On macOS, another app asking for the stored keys gets a keychain prompt; using the socket shows none. The MCP server ([#784](https://github.com/pochimail/pochimail/issues/784), 1.3.0) uses this socket. It ships only once its confirmation is decided, as its own opt-in, off by default.

## Alternatives considered
- The database from the terminal: the races above.
- Handlers in a shared package: nothing else would run them.
- Local HTTP: a port any web page can try.
