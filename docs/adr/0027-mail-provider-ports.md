# 0027 — Provider-agnostic ports and registration

Status: Accepted (2026-12-31) · Amends: [ADR 0004](0004-incremental-sync-and-imap.md), [ADR 0011](0011-v1-providers-google-and-microsoft.md)

## Context
Gmail, Outlook and IMAP accounts did not get the same features, and code far from the adapters branched on a provider's name. No test held the adapters to one behaviour.

## Decision
- **A mail provider is a mail provider.** Every feature works on every provider. Where one truly cannot do something, the maintainer chooses the closest equivalent.
- **Core, use cases, database, worker and UI never check a provider name or id.** They use ports in the domain packages: mail, sign-in and web links.
- **Differences are data an adapter declares**, such as how access is revoked, never a branch on who it is.
- **One registration per provider**, `apps/desktop/src/providers/<id>/`, holds its name, logo, wording and wiring. Adding a provider is an adapter plus its registration.
- **One contract suite** runs against every adapter; a fixed difference adds its check there.
- Stored ids (`gmail`, `graph`, `imap`), queued payloads and saved sign-ins keep their shape.

## Enforcement
- `pnpm arch`: only a registration imports a mail adapter.
- `pnpm quality`: provider names outside adapters, registration and tests are counted per file. `--update-baseline` only lowers a count.
- Today's imports and names are frozen debt that shrinks to zero.

## Consequences
The capability flags of 0004 and 0011 that nothing reads are removed.

## Alternatives considered
- Checks by name kept in one helper: rejected; each new provider edits it.
- Run-time plugins: rejected; a folder and a list are enough.
