# @pochimail/imap

## Why this package exists
IMAP adapter for mailbox, actions and documents ports.

## Owns
- Syncs all but Trash, Junk, Drafts; INBOX first, newest first, by `UIDVALIDITY` and `HIGHESTMODSEQ`, else UIDs.
- A folder losing mail relists all.
- Ids hash `Message-ID`; UIDs remembered, else scan; names read live.
- Files counted from `BODYSTRUCTURE`, bytes read only to save; unclear stays Protected.
- Commands only move or tag (MOVE or UIDPLUS). Creates missing Archive, Trash. Sent mail leaves Sent only for Trash.
- Without keywords, labels are `Pochimail/` folders, if allowed; only Inbox and Archive mail moves.
- `trash` inverses hold hashed origins, never names.
- A refused `FETCH` splits to skip one.
- Password (`SecretStore`) or XOAUTH2.
- Presets: bundled ISPDB snapshot (MPL-2.0, `NOTICE`).

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (in `net`), storage, business rules.
