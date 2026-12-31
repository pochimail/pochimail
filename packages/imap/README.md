# @pochimail/imap

## Why this package exists
IMAP adapter behind the mailbox, actions and documents ports.

## Owns
- INBOX sync, newest first: the cursor holds `UIDVALIDITY`, `HIGHESTMODSEQ` with CONDSTORE, else the next UID. Without it, a message read later stays unread here.
- Ids hash `Message-ID`; lookups scan newest first; bodies and names are read live.
- `watch`: one INBOX IDLE that only says "changed"; the app does not call it yet.
- Files counted and listed from `BODYSTRUCTURE`; bytes read only to save. Unclear stays Protected.
- Commands only move or tag; needs MOVE or UIDPLUS.
- Without keywords, labels are `Pochimail/` folders, once allowed.
- `trash` inverses hold hashed origins, never names.
- Password from the `SecretStore`, or XOAUTH2.
- Presets: bundled ISPDB snapshot (MPL-2.0, `NOTICE`).

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (in `net`), storage, business rules.
