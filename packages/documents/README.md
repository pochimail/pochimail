# @pochimail/documents

## Why this package exists
Domain package.
Saving attachments where the user keeps files (ADR 0010).

## Owns
- `SavedDocument` (destination and path only), save, list, backfill, organize (`<Kind>/<Sender>/<Year>/`, without `<Kind>` inside a kind's own folder), tidy and undo use cases, deduplication by content hash.
- The six kinds (invoice, payslip, ID, contract, ticket, other), told from the live name when an attachment is indexed and stored as one value; versions and generated file names, computed from stored facts and live names.
- The folder rules: a default folder and one folder per kind (`DocumentFolders`), resolved in one place (`ResolveDestinations`).
- Ports: attachment source, attachment catalog, document store, folder writer, organization. Events: document saved.

## May import
`@pochimail/kernel`, `zod`.

## Must not contain
- Attachment names or contents at rest in our database (ADR 0014).
