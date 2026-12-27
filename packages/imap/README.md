# @pochimail/imap

## Why this package exists
Generic IMAP adapter (v1.2, not wired into the app) behind the mailbox and actions ports.

## Owns
- INBOX sync, newest first: the cursor holds `UIDVALIDITY`, `HIGHESTMODSEQ` with CONDSTORE, else the next UID. Without it, a message read later stays unread here.
- Ids hash `Message-ID`, so lookups scan envelopes newest first; bodies are read live.
- `watch`: one INBOX IDLE that only says "changed".
- Commands only move or tag. Servers without MOVE or UIDPLUS are refused.
- Without keywords, labels are `Pochimail/` folders, once allowed.
- `trash` inverses hold origins as `archive` or a folder hash, never a name.
- Password from the `SecretStore`, or XOAUTH2.
- Server presets: bundled ISPDB snapshot (MPL-2.0, `NOTICE`), no lookup.

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (in `net`), storage, business rules.
