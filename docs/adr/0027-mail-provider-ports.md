# 0027 — Provider-agnostic ports and registration

Status: Accepted (2026-12-31) · Amends: [ADR 0004](0004-incremental-sync-and-imap.md), [ADR 0011](0011-v1-providers-google-and-microsoft.md)

## Context
Features differed by provider, code far from the adapters branched on provider names, and no test held adapters to one behaviour.

## Decision
- **A mail provider is a mail provider.** Every feature works on every provider. Where one truly cannot, the maintainer chooses the closest equivalent.
- **Core, use cases, database, worker and UI never check a provider name or id.** They use ports in the domain packages: mail, sign-in and web links.
- **Differences are data an adapter declares**, never a branch on who it is.
- **One registration per provider**, `apps/desktop/src/providers/<id>/`, holds its name, logo, wording and wiring. Adding a provider is an adapter plus its registration.
- **One contract suite** runs against every adapter; a fixed difference adds its check there.
- Stored ids (`gmail`, `graph`, `imap`), queued payloads and saved sign-ins keep their shape.

## Opening one email
- Gmail and Outlook open the message on the web.
- iCloud, Yahoo and other IMAP open it in the mail app: `message:` on macOS when Mail is the default mail app, else `mid:` when an app is registered for it.
- Otherwise the webmail home opens, not the message; with no known webmail, there is no button.
- The Message-ID is read from the server on click, kept in memory only, never stored or logged, nor is the link holding it (ADR 0014).

## All mail from a company
One list in the app for every provider, replacing the Gmail link: the adapter searches by sender domain on demand, a page at a time. Subjects are shown, never stored or logged; no search box, bodies or remote content. Each row opens as above.

## Labels without keywords
Without keywords, IMAP labels are `Pochimail/` folders, visible elsewhere, confirmed once per account; only Inbox and Archive mail moves. Refusal turns Label off; Settings undoes it.

## Enforcement
- `pnpm arch`: only a registration imports a mail adapter.
- `pnpm quality`: provider names outside adapters, registration and tests are counted per file. `--update-baseline` only lowers a count.
- Today's are frozen debt, shrinking to zero.

## Consequences
The capability flags of 0004 and 0011 that nothing reads are removed.

## Alternatives considered
- Name checks in one helper: each new provider edits it.
- Run-time plugins: a folder and list suffice.
