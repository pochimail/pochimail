# 0005 — Local storage and encryption at rest

Status: Accepted (2026-11-17), macOS key and Linux without a password manager amended 2026-12-28 · Amended by [0014](0014-store-reports-and-actions-not-mail.md) (what is stored; no FTS); blob store by [0010](0010-saved-attachments-go-to-user-storage.md)

## Decision
- **SQLite with SQLCipher-compatible encryption** through `better-sqlite3-multiple-ciphers` `13.1.1` (Node-API prebuilds). WAL mode, `foreign_keys=ON`, one writer (the worker).
- **Key**: random, 256-bit, made at first launch, stored with Electron `safeStorage` (DPAPI, libsecret), async only. **macOS**: ad-hoc signing makes `safeStorage` prompt after updates, so it is never called: `/usr/bin/security` keeps a data key (AES-256-GCM) and Chromium gets a mock keychain. Any process of the user can read that key, as with DPAPI. Old data moves to `set-aside/` unread. On Linux `basic_text` (no password manager) nothing is asked: the key is a file only the user can read (0600), and sign-in tokens and passwords stay in memory.
- **Migrations**: versioned `.sql` files, `PRAGMA user_version`, zod-parsed rows behind storage ports. No Drizzle: triggers and pragmas are raw SQL.
- **Retention**: delivered outbox rows and finished jobs are deleted after 7 days, when the database opens.
- **Indexes** for every list and filter query; per-sender statistics update in the upsert transaction. **Packaging**: `.node` files are `asarUnpack`ed; only the target platform's and processor's prebuild ships.
- **Account removal** deletes every account-scoped row and anonymises its action-log entries. Free-text columns are length-capped.
- **Data location** is Electron `userData`; "Erase everything" deletes named files there at the next start. Saved files stay ([ADR 0010](0010-saved-attachments-go-to-user-storage.md)).
- **Backups**: none in v1; "Export my data" writes settings and history as JSON. The packaging smoke test checks the packaged database: wrong key rejected, header not plaintext.
- **Storage IPC**: main serves two zod-validated `storage:*` calls, `status` (`ready`, or `blocked`: no key, so the blocked screen shows and nothing is overwritten) and `restart`, refusing other frames.
- **No passphrase**: data an earlier release locked with one moves to `set-aside/` unread, and the person is asked to reconnect. Token files left on a `basic_text` computer are removed.

## Consequences
Without a password manager, anyone who can read the user's files can read the database, and every launch needs a new sign-in. The database holds reports and the action log, not mail ([0014](0014-store-reports-and-actions-not-mail.md)). Windows, Linux arm64 and Linux libsecret are not covered by CI yet.

## Alternatives considered
`node:sqlite` (no encryption) · libsql (less proven in Electron) · renderer IndexedDB (wrong process, no encryption).
