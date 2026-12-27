# @pochimail/cleanup

## Why this package exists
Domain package.
Deciding what to propose: suggestions, protection (ADR 0012), the digest, which level each service that has written is in, and the Overview figures, which the store counts from the stored signals by the same rule as the review lists.

## Owns
- `Suggestion` with its own recommendation kinds (archive, delete, unsubscribe, label, save), `Digest`, the cleanable-type and protecting-signal policies.
- Ports: suggestion and digest-state repositories, plain-data `MailboxFacts` and `ServiceReads`, `CleanupUnitOfWork`.
- `ProposeSuggestions`, `SummarizeMailbox`, `BuildDigest`, `GetDigestStatus`, `GetLastCheck`, `GetOverview`, and the `SuggestionCreated`, `SuggestionApproved` and `DigestReady` events.
- An in-memory adapter and contract suites under `./testing/*`.

## May import
`@pochimail/kernel`, `zod`.

## Must not contain
- Applying actions (that is `actions`), provider or storage code, another domain's types: types and signal kinds arrive as plain labels.
