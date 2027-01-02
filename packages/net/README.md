# @pochimail/net

## Why this package exists
Adapter package.
The only way out to the network: allow-listed HTTP, IMAP over TLS and OAuth PKCE sign-in, shared by the mail adapters.

## Owns
- HTTP client (allow-list, timeouts, `Retry-After`, `RateLimited`, short retries of server errors and dropped answers), requests under an account's access token, the streaming model downloader (the Hugging Face hosts in `docs/security.md` only), the update version-file reader (the GitHub Releases hosts there), loopback OAuth PKCE, token refresh and revocation, and the IMAP connection (TLS only, logging off).

## May import
`kernel`, `logger`, `zod`; `pipeline`'s `retry.ts` only. No domain package: net defines the OAuth ports it needs (`oauth/ports.ts`) and its sign-in errors, and the caller implements the ports.

## Must not contain
- Provider-specific API code, hosts missing from `docs/security.md`.
