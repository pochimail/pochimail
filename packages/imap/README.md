# @pochimail/imap

## Why this package exists
Adapter package.
Generic IMAP (v1.2, not wired into the app), behind the mailbox and actions ports.

## Owns
- INBOX sync, newest first: the cursor holds `UIDVALIDITY`, `HIGHESTMODSEQ` with CONDSTORE, else the next UID. Without CONDSTORE, a message read later stays unread here.
- Ids are a hash of `Message-ID`; bodies are read live.
- Commands: archive moves to `\Archive` (created if absent), trash to `\Trash`; nothing is deleted. A server with neither MOVE nor UIDPLUS is refused.
- Organizing uses keywords, else `Pochimail/` folders once allowed (inbox mail only).
- The inverse of `trash` keeps, in its `label`, which messages came from outside the inbox.
- Password from the `SecretStore`, or XOAUTH2.

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (they live in `net`), storage, business rules.
