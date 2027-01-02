# @pochimail/gmail

## Why this package exists
Adapter package.
Gmail through the Gmail API, behind the mailbox and actions ports. Sign-in (OAuth PKCE) lives in `net`.

## Owns
- History sync (`messages.list` backfill, then `history.list`), metadata mapping to the minimal record, where mail is (Inbox, Trash, deleted), archive, labels, trash and untrash through `batchModify`, and a live read of the sender's name by id (`fetchDisplayFields`).
- A `multipart/related` message with `List-Unsubscribe` is read a second time for its MIME parts: it counts as holding no file only when they are text and embedded pictures.

- A message refused for good is left out and counted; any other failure keeps the position. A first page that gets none of several fails. A missing scope asks for a new sign-in.

## May import
Domain packages (port types), `core` until the domains are split, `net`, `kernel`, `zod`.

## Must not contain
- Graph code, storage, business rules.
