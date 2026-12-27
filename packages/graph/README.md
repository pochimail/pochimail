# @pochimail/graph

## Why this package exists
Adapter package.
Outlook and Microsoft 365 through Microsoft Graph, shipping in v1.2 (v1 is Gmail only), behind the accounts, mailbox, actions and documents ports.

## Owns
- Today: delta sync of every folder except junk, Deleted Items, drafts and the outbox (one delta link per folder), live reads by id (body, sender name and domain) and the mailbox address. Sign-in (OAuth PKCE) lives in `net`.
- Actions through `$batch`: archive, move to Deleted Items and back to the Inbox, categories, one-click unsubscribe.
- Graph returns all internet headers or none, so sync asks for them all and reads only the unsubscribe ones.
- Sync reads `hasAttachments` only to know a message has none.
- Later: attachments.

## May import
Domain packages (port types), `net`, `kernel`, `logger`, `zod`.

## Must not contain
- Gmail code, storage, business rules.
