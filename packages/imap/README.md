# @pochimail/imap

## Why this package exists
Adapter package.
Generic IMAP (v1.2, not wired into the app), behind the mailbox and actions ports. Read side only.

## Owns
- INBOX sync, newest first: the cursor holds `UIDVALIDITY`, `HIGHESTMODSEQ` with CONDSTORE, else the next UID. Without CONDSTORE, a message read later stays unread here.
- Ids are a hash of `Message-ID`; bodies are read live.
- Password from the `SecretStore`, or XOAUTH2.

## May import
Domain packages (port types), `net`, `kernel`, `zod`.

## Must not contain
- Sockets (they live in `net`), storage, business rules.
