# Contributing

Read [ARCHITECTURE.md](ARCHITECTURE.md) and [AGENTS.md](AGENTS.md) first. Packages that need area rules have their own short `AGENTS.md`, and each has a README saying what it owns. Any coding agent that supports AGENTS.md picks them up. Skills, plain Markdown any agent can follow, live in `.claude/skills/`; add no other tool-specific instruction files.

## Setup
Node and pnpm versions are pinned in `.nvmrc` and `package.json`.
```sh
pnpm install
pnpm check                                # what CI runs
pnpm --filter @pochimail/desktop dev      # the app
POCHIMAIL_DEMO=small pnpm --filter @pochimail/desktop dev   # fixture mailbox, no account
```
`pnpm --filter @pochimail/desktop e2e` runs in the background; prefix `POCHIMAIL_BACKGROUND=0` to watch it. Scripts and agents launching the app set `POCHIMAIL_BACKGROUND=1`.

## Real accounts
Use your own OAuth clients in a git-ignored env file (names in [ADR 0007](docs/adr/0007-oauth-credentials-scopes.md)); never commit them.
- Google: Desktop OAuth client, Gmail API enabled, yourself as test user.
- Microsoft (optional): public client app in Entra, redirect `http://127.0.0.1/callback`, id in `POCHIMAIL_MICROSOFT_CLIENT_ID`. Without it the app does not offer Outlook. IMAP needs no client.
- `pnpm --filter @pochimail/desktop measure gmail|outlook|imap` times counting and reading on your account. It reads only and prints figures only.

## Workflow
1. Pick an issue from the repository's Issues tab (`good first issue` to start) and comment before working. No issue yet? Open one.
2. Post your plan in the issue (AGENTS.md rule 2).
3. Branch, code, run `pnpm check`, open a PR with the template.

Never put real email, addresses or secrets anywhere in the repository.

## Writing an issue
Use a template: Task, Bug or Owner task (only the maintainer can do it). Blank issues are off.
- Title: `<Area>: <outcome>`, short, no internal codes or version tags.
- Labels: one `type:*`, one `area:*`, one version (`v1`, `v1.1`, `v1.2`, `v1.3` or `post-v1`); add `p0`/`p1`, `blocked` or `needs-design` when true. `epic` only on a tracking checklist that links issues.
- One issue is one outcome for one PR. More than one PR: split. Two issues for one outcome: close one as a duplicate with a comment that links the other.
- Branches are `<type>/<issue>-<slug>`; PRs say `Fixes #n` or `Refs #n`.

## License
AGPL-3.0. A DCO sign-off (`git commit -s`) is required once outside contributors arrive. Trademarks (name, logo, mascot): [TRADEMARKS.md](TRADEMARKS.md). Security reports: [SECURITY.md](SECURITY.md).
