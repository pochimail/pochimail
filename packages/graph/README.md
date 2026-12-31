# @pochimail/graph

## Why this package exists
Adapter package.
Outlook and Microsoft 365 through Microsoft Graph, behind the accounts, mailbox, actions and documents ports.

## Owns
- Delta sync of all folders but junk, Deleted Items, drafts and outbox; where mail is (Inbox, elsewhere, Trash, deleted), live reads by id (body, sender) and the address. Sign-in lives in `net`.
- Actions via `$batch`: archive, trash, undo to origin, categories, one-click unsubscribe.
- Sync asks for all headers (Graph has no subset) and reads the unsubscribe ones.
- Attachments, live only: list and download. Only real files count; attached items and links leave the count unknown. Inline-only mail counts none.
- Size is unknown: messages have no size property, and `PR_MESSAGE_SIZE` (extended property, `$expand` only) is undocumented in Graph.

## May import
Domain packages (port types), `net`, `kernel`, `logger`, `zod`.

## Must not contain
- Gmail code, storage, business rules.
