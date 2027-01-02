# @pochimail/imap

## Why this package exists
IMAP adapter for mailbox, actions and documents ports.

## Owns
- Syncs all folders but Trash, Junk, Drafts; INBOX first, newest first, by `UIDVALIDITY` and `HIGHESTMODSEQ`, else by UIDs.
- When a folder loses mail, all are relisted.
- Ids hash `Message-ID`; UIDs remembered, else scan; names read live.
- Files counted from `BODYSTRUCTURE`; bytes read only to save. Unclear stays Protected.
- Commands only move or tag; needs MOVE or UIDPLUS. Creates missing Archive, Trash. Sent mail leaves Sent only for Trash.
- Without keywords, labels are `Pochimail/` folders, once allowed or enabled in Settings; only Inbox and Archive mail moves.
- `trash` inverses hold hashed origins, never names.
- A refused `FETCH` is split until the bad message is alone and left out; a transient code keeps the position.
- Password (`SecretStore`) or XOAUTH2.
- Presets: bundled ISPDB snapshot (MPL-2.0, `NOTICE`).

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (in `net`), storage, business rules.
