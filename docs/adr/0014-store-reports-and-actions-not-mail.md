# 0014 — Store reports and actions, not mail data

Status: Accepted (2026-11-19) · Supersedes: [ADR 0009](0009-store-metadata-not-mail.md) · Amends: [ADR 0005](0005-local-storage.md)

## Context
ADR 0009 kept message metadata at rest: subjects, snippets, sender addresses, unsubscribe headers, embeddings and a full-text index. Pochimail is not a mail client; it needs only what it found and did.

## Decision
- **Persisted:** provider message and thread ids; category, confidence and reason code; signal type and dates; size; date; flags and labels Pochimail set; a keyed hash of the sender (HMAC; the key lives in the OS keychain) for per-sender statistics and Keep rules; aggregate scan reports (counts, sizes, categories, recommendations); the action log (what, when, ids, inverse, outcome); sync cursors; settings; destinations of saved documents, each with the SHA-256 of its content (local dedupe) and the provider ids of the attachment it came from.
- **Never persisted:** subjects, snippets, bodies, sender or recipient names and addresses in clear text, attachment names, unsubscribe URLs, content embeddings.
- Display fields and unsubscribe headers are fetched from the provider when a screen or an action needs them, in batches, and kept in memory only.
- The full-text index is removed. Re-classification after a model update re-fetches headers within provider quotas. On-device learning is stored as rules keyed by sender hash and category.
- The database stays encrypted at rest.

## Consequences
- A stolen database reveals counts, ids and dates, not what anyone wrote or who they are.
- Review lists fetch rows from the provider; without a connected account they show counts.
- Tests fail on a column outside this list, or on fixture text in the database file.

## Alternatives considered
- Keep metadata (ADR 0009): rejected, privacy.
- Store nothing between sessions: rejected; undo and sync need state.

## Addendum (2026-11-29, amended 2026-12-28)
Also kept: the sender's registrable domain and an account-address yes or no (once per sender hash); per attachment its MIME type, size, extension, its kind (invoice, payslip, ID, contract, ticket or other: told from the name at indexing), once downloaded its SHA-256, and the date the person hid it; never the file name; a saved document's path, built from kind, domain, year and a generated name; and, in settings, the folders the person chose for saved documents; per service the person changed, its domain, group, pin and status, per account. Names and versions stay live, in memory.
