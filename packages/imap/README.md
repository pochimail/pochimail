# @pochimail/imap

## Why this package exists
IMAP adapter behind the mailbox, actions and documents ports.

## Owns
- INBOX and `\Sent` sync, newest first: cursors hold `UIDVALIDITY`, `HIGHESTMODSEQ` with CONDSTORE, else the next UID. Without it, later reads are missed.
- Ids hash `Message-ID`; UIDs kept in memory, checked before use, else scan; reads are live.
- `watch`: INBOX IDLE saying "changed"; unused yet.
- Files counted and listed from `BODYSTRUCTURE`; bytes read to save. Unclear stays Protected.
- Commands only move or tag; needs MOVE or UIDPLUS. Sent mail only leaves Sent for Trash.
- Without keywords, labels are `Pochimail/` folders, once allowed.
- `trash` inverses hold hashed origins, never names.
- Password from the `SecretStore`, or XOAUTH2.
- Presets: bundled ISPDB snapshot (MPL-2.0, `NOTICE`).

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (in `net`), storage, business rules.
