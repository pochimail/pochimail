# Security

Pochimail handles a whole mailbox. Local only: no Pochimail server, no telemetry. Report vulnerabilities privately ([SECURITY.md](../SECURITY.md)). Reasons live in ADRs [0002](adr/0002-electron-process-model-and-ipc.md), [0005](adr/0005-local-storage.md), [0007](adr/0007-oauth-credentials-scopes.md), [0008](adr/0008-notifications-and-privacy.md), [0012](adr/0012-delete-moves-to-trash-with-approval.md), [0013](adr/0013-unsubscribe-suggested-user-decides.md), [0014](adr/0014-store-reports-and-actions-not-mail.md).

## Rules
- **Storage**: the database is encrypted. Its key and OAuth refresh tokens live only in the OS keychain (`safeStorage`), never in files or logs. On Linux `basic_text` the key comes from a passphrase (scrypt, never stored) unless the user chooses no protection. There, refresh tokens persist only under a passphrase subkey, never the `basic_text` wrap; without protection the user signs in at each launch. The packaged smoke proves the keychain key survives a restart on macOS and Windows. Access tokens stay in memory. Client ids come from env or config, never hard-coded.
- **Scopes**: least privilege, requested incrementally. Never a delete scope and never `https://mail.google.com/`.
- **Electron**: `contextIsolation`, sandbox, no `nodeIntegration`, a narrow preload through `contextBridge`, strict CSP, navigation and new-window blocking, `webSecurity` on, Fuses set, a supported Electron major.
- **Email is hostile**: never execute or render remote content, block remote images, never follow links in bodies. Unsubscribe only through RFC 8058 one-click or `mailto:`. Attachments are written only when the user saves them, marked as downloaded, never opened automatically. Never persist bodies, subjects, snippets or addresses ([ADR 0014](adr/0014-store-reports-and-actions-not-mail.md)).
- **The model never acts**: it classifies and explains, with schema-constrained output validated by zod. Actions come from policies and user approval.
- **Supply chain**: pinned lockfile, few dependencies (ask before a heavy one), `osv-scanner` in CI, pnpm's `minimumReleaseAge` (3 days; no exclusion without an ADR note). Releases carry an SBOM and signed provenance ([release.md](release.md)).
- **Releases**: SHA-256 checksums for every release file and model file. v1 builds are not code-signed; signing switches on when its secrets exist. The update notice reads a version file from GitHub Releases and opens the download page: nothing installs itself. No paid audit for v1: a Reviewer-bot pass and a public call for review ([SECURITY.md](../SECURITY.md)).
- **Logs** redact names, addresses, subjects, attachment names and tokens. No crash reporting in v1.

## Assets and trust boundaries
| Asset | Protection |
|---|---|
| Mail data and reports | Encrypted SQLite owned by the worker; only ids, dates, hashes and reports ([ADR 0014](adr/0014-store-reports-and-actions-not-mail.md)) |
| Tokens, database key | OS keychain; Linux `basic_text` is refused unless the user chooses to continue. Tokens there persist only under a passphrase |
| Mailbox integrity | The promise is in [product.md](product.md). Every action is logged with its inverse |
| Saved documents | The user's own folder, kept when an account is removed |
| Models | SHA-256 pinned in the manifest bundled with the app |
| App and updates | Checksums and provenance on GitHub Releases; the notice only opens the download page |

Boundaries: main holds no mail and hands a `MessagePort` to renderer and worker, which talk directly. The renderer is treated as compromisable by email content, so the worker validates every message with zod. The model host has no network and no database. Secrets cross only the `SecretStore` port. OAuth runs in the system browser with PKCE, a `state` check and a loopback listener that closes after one answer.

## Threats and mitigations
| Threat | Mitigation |
|---|---|
| Email HTML or script runs in the renderer | Sandbox, CSP, no Node, blocked navigation, permissions denied |
| Crafted RPC from a compromised renderer | zod on both sides, one authorize function, no generic `ipcRenderer` |
| Prompt injection steers the model | The model has no tools; policies and approval decide |
| Malicious attachment or parser exploit | Never auto-opened, size and time limits, minimal parsers |
| Hostile sender trains Pochi to trust it | Learning only from the user's corrections; Autopilot never deletes |
| Wrong batch deletes or archives mail | Preview, user approval, Trash only, undo across restarts, protection signals ([ADR 0012](adr/0012-delete-moves-to-trash-with-approval.md)) |
| Database copied from disk | Encryption, key in the keychain |
| Token or content in logs | Redaction, tokens only in the keychain |
| Unlisted host contacted | Allow-list in the session filter and the worker clients, exact hosts, no wildcard |
| Token theft on the loopback port | PKCE, `state`, random port on `127.0.0.1`, one answer |
| Phishing app or fork using our client id | Ids from config, verified publisher status |
| Compromised dependency, release or model | Pinned versions, release-age gate, release checksums (signing once enabled), model hashes |

Accepted risks: a same-user process can write the database file, and decrypted memory can reach swap. A compromised renderer can approve actions (a token for `cleanup.apply` would come from the same renderer) and pick "store without protection" at first launch; delete stays Trash-only and undoable. The packaged smoke hook needs control of the environment. Out of scope: a compromised OS account, an unlocked stolen machine, a compromised provider.

## Network allow-list
Enforced by `session.webRequest` on the default session and, in the worker, by each `packages/net` client on every request and redirect; utility processes have no session filter. One shared registry. No wildcard, no plaintext HTTP, blocked requests log the host only. Adding a host means updating this table and asking the maintainer.

| Host | Why |
|---|---|
| `gmail.googleapis.com` | Gmail API |
| `oauth2.googleapis.com` | Google token exchange, refresh, revoke |
| `graph.microsoft.com` | Microsoft Graph mail (v1.1; unreleased) |
| `login.microsoftonline.com` | Microsoft token calls (v1.1; no public revocation endpoint) |
| `github.com`, `release-assets.githubusercontent.com` | Update notice only: a plain GET of `latest.json` from the latest GitHub Release, and the host it redirects to. No headers or identifiers; a redirect to any other host is refused |
| `huggingface.co`, `us.aws.cdn.hf.co`, `us.gcp.cdn.hf.co`, `cdn-lfs-us-1.hf.co`, `cdn-lfs-eu-1.hf.co`, `transfer.xethub.hf.co`, `transfer.xethub-eu.hf.co` | Model downloads: the pinned file URL and the CDN hosts it redirects to |

Sign-in pages and Open in Gmail open in the browser; the latter only as the search URL `shared/gmail-search.ts` builds (a domain, never an address). The loopback redirect and IPC ports are local. Not used: telemetry, crash reporting, a relay, cloud AI, remote images or fonts, link following, MX or autoconfig lookups.

**One exception: one-click unsubscribe.** One dedicated worker path may POST `List-Unsubscribe=One-Click` to the exact `https` URL of a message's `List-Unsubscribe` header, only when the message has `List-Unsubscribe-Post`, and only after the user confirmed, or under Autopilot's rule in [ADR 0013](adr/0013-unsubscribe-suggested-user-decides.md). No cookies, no redirects followed, no `Referer`, no IP literal, `localhost` or non-public address; one DNS lookup, POST to that address. Short timeout, response discarded, every call logged without the URL. The sender learns the address is active; the UI says so. Tests refuse `http`, redirects, private addresses, other URLs. It lives in `packages/net/src/egress/one-click-unsubscribe.ts`. `mailto:` is not sent (no send scope): such senders are reported as not unsubscribed.

## Open points
Deferred: stronger passphrase KDF, `app://` instead of `file://`, keychain entries bound to their name. Whether the model host can be denied network access at the OS level on all three systems; which libraries parse attachments and PDFs; Google's answer on CASA for a local-only app ([ADR 0007](adr/0007-oauth-credentials-scopes.md)).

## Security review log
- 2026-12-06: Reviewer-bot pass (main @ 5d7b7c3): 1 P1, 5 P2, 6 P3; fixed or accepted above (#310).
