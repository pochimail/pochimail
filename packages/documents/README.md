# @pochimail/documents

## Why this package exists
Domain package.
Saving attachments where the user keeps files (ADR 0010).

## Owns
- `SavedDocument` (destination and path only), save, list, backfill, organize (`<Kind>/<Sender>/<Year>/`), tidy and undo use cases, deduplication by content hash.
- Document kinds, versions and generated file names, computed from stored facts and live names, never stored.
- Ports: attachment source, attachment catalog, document store, folder writer. Events: document saved.

## May import
`@pochimail/kernel`, `zod`.

## Must not contain
- Attachment names or contents at rest in our database (ADR 0014).
