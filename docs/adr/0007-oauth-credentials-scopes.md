# 0007 — OAuth, credentials and scopes

Status: Accepted (2026-11-17) · Amended by [0011](0011-v1-providers-google-and-microsoft.md) (v1 providers) and [0012](0012-delete-moves-to-trash-with-approval.md) (no full-access scope) and [0021](0021-autonomy-as-accepted-rules.md) (no modes: Connect asks for the write scope)

## Decision
- **Flow**: OAuth 2.0 authorization code with PKCE in the system browser, redirecting to a loopback `http://127.0.0.1:<random port>` listener that closes after one request. `state` is checked; cancel or timeout shows the "sign-in cancelled" state. Only the `email` claim is read from the `id_token`, unverified: the token comes straight from the token endpoint over TLS, which OpenID Connect allows.
- **Client ids** come from build-time config or env (`POCHIMAIL_GOOGLE_CLIENT_ID`…), never hard-coded. Official builds inject the project's ids; forks and dev builds register their own ([CONTRIBUTING.md](../../CONTRIBUTING.md)).
- **Tokens**: refresh tokens only in the OS keychain through the `SecretStore` port; access tokens in memory only; never logged.
- **Scopes** (least privilege, requested incrementally):

  | Provider | At Connect | Opt-in |
  |---|---|---|
  | Gmail | `gmail.modify` | `gmail.send` (`mailto:` unsubscribe) |
  | Microsoft (v1.1) | `Mail.ReadWrite`, `offline_access`, `User.Read` | `Mail.Send` |

  Never a delete scope and never `https://mail.google.com/`.
- **Remove account** revokes the token at the provider and deletes keychain entries and local data. **Reconnect** appears when a refresh fails; nothing else stops.
- **Verification**: v1 ships to Google In production, unverified (warning screen, 100 new users in total); verification is on hold ([#301](https://github.com/pochimail/pochimail/issues/301)). To verify then: Google OAuth verification for restricted scopes (`gmail.readonly` and `gmail.modify` are restricted, `gmail.send` is sensitive) and, for v1.1, Microsoft publisher verification (Partner Program account, an app registered in a work or school Entra tenant, a DNS-verified domain the project owns; register multitenant plus personal accounts). Whether Google's CASA assessment applies to a local-only app is unconfirmed: ask Google in writing during verification; if it applies, fund it or offer Gmail through an IMAP app password (v1.1, [ADR 0011](0011-v1-providers-google-and-microsoft.md)); the maintainer decides.

## Consequences
"Pochimail never sees your password" is true for Gmail (v1) and Outlook (v1.1). IMAP and its app-password flow return in v1.1 ([ADR 0011](0011-v1-providers-google-and-microsoft.md)), with their own wording and verification.

## To verify
Google's CASA answer; loopback and PKCE rules and unverified token lifetime; consent behaviour of personal Outlook.com accounts for unverified apps.

## Amendment 2026-12-12
Read v1.1 above as v1.2: Outlook and IMAP moved there ([#442](https://github.com/pochimail/pochimail/issues/442)).
