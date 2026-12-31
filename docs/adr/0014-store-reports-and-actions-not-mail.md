# 0014 — Store reports and actions, not mail data

Status: Accepted (2026-11-19) · Supersedes: [ADR 0009](0009-store-metadata-not-mail.md) · Amends: [ADR 0005](0005-local-storage.md)

## Context
ADR 0009 kept mail metadata at rest. Pochimail needs only what it found and did.

## Decision
- **Persisted:** provider message and thread ids; category, confidence and reason code; signal type and dates; size; date; whether the provider shows a star or flag; flags and labels Pochimail set; a keyed hash of the sender (HMAC; the key lives in the OS keychain) for per-sender statistics and Keep rules; aggregate scan reports (counts, sizes, categories, recommendations); the action log (what, when, ids, inverse, outcome); sync cursors; settings; destinations of saved documents, each with the SHA-256 of its content (local dedupe) and the provider ids of the attachment it came from.
- **Never persisted:** subjects, snippets, bodies, sender or recipient names and addresses in clear text, attachment names, unsubscribe URLs, content embeddings.
- Display fields and unsubscribe headers are fetched from the provider when a screen or an action needs them, and kept in memory only.
- No full-text index. Re-classification re-fetches headers within provider quotas. On-device learning is stored as rules keyed by sender hash and category.
- The database stays encrypted at rest.

## Consequences
- A stolen database reveals counts, ids and dates, not words or people.
- Review lists fetch rows from the provider; without a connected account they show counts.
- Tests fail on a column outside this list, or on fixture text in the database file.

## Alternatives considered
- Keep metadata (ADR 0009): rejected, privacy.
- Store nothing between sessions: rejected; undo and sync need state.

## Addendum (2026-11-29, amended 2026-12-30)
Also kept: the sender's registrable domain and an account-address yes or no (once per sender hash); per attachment its MIME type, size, extension, its kind (invoice, payslip, ID, contract, ticket or other: told from the name at indexing), once downloaded its SHA-256, and the date the person hid it; never the file name; a saved document's path, built from kind, domain, year and a generated name; and, in settings, the folders the person chose for saved documents; per marked or dismissed company and account, its domain (and mark). Names and versions stay live, in memory.

IMAP storage: [ADR 0011](0011-v1-providers-google-and-microsoft.md).

Subjects (2026-12-30) are read in memory, never stored or sorted on. Kept per message: the kind of account email it proves.
