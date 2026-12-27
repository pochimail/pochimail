# @pochimail/kernel

## Why this package exists
Shared package.
The few types every domain needs to speak the same language, and nothing more.

## Owns
- `UNSURE_BELOW`: under it an answer is unsure and the email protected (ADR 0012).
- `CLEANABLE_LABELS`: types a move or rule covers.
- `FREE_MAIL_HOSTS`: hosts where each address is a sender.
- `Result`, `Clock`, `IdGenerator`, async and cancel types, `Page`.
- Branded ids (workspace, account, message, thread, topic); zod schemas for them and addresses.
- `PROVIDER_KINDS`: the mail providers an account row and the network layer both name.
- The base domain error, storage, not-found, invalid-state and provider failures, and the `ERROR_CODES` registry (the one cross-domain list).
- The event envelope, `defineEvent`, `EventSink`; contract helpers under `./testing/*`.

## May import
`zod`.

## Must not contain
- Anything specific to one domain, apart from `ERROR_CODES`. A type used by one domain belongs in that domain.
