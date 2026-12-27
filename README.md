<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="packages/ui/src/assets/brand/logo-dark.svg">
    <img src="packages/ui/src/assets/brand/logo-light.svg" alt="Pochimail" width="420">
  </picture>
</p>

A private assistant for the email accounts you already have. It shows the big picture of your mailboxes, flags what matters, proposes cleanups and saves your important documents. **Your email never leaves your computer.**

Free and open source ([AGPL-3.0](LICENSE)). The assistant is **Pochi**, a small plush envelope (from *pochi-bukuro*, ポチ袋). Website: [pochimail.github.io](https://pochimail.github.io/). [Download the latest release](https://github.com/pochimail/pochimail/releases/latest).

Pochimail is **not a mail client**: any single email opens in your usual mail app. v1 supports Gmail; Outlook and other providers come in v1.2.

## Prompts to expect
Pochimail is unverified: at Google's "unverified app" warning, choose **Advanced**, then **Go to Pochimail (unsafe)**. Sign-in happens in your browser: Pochimail never sees your password. Google allows up to 100 new users in total.

While builds are unsigned, macOS will likely ask once per update for your login password. **Always Allow** covers that version.

## The privacy promise
- **Your email stays on this computer.** There is no Pochimail server.
- **Local AI only.** Models run on your device and are downloaded once, checksummed.
- **No telemetry** and no crash reporting in v1.
- **You decide.** Nothing changes without your approval. Autopilot only archives mail from senders you answered about, and you can undo it.
- **The promise on deleting email** is in [docs/product.md](docs/product.md). Every batch is previewed and every action is logged.
- **No email content is stored**: only ids, dates, counts and what Pochimail did.

Security design, network allow-list and threat model: [docs/security.md](docs/security.md). Report vulnerabilities privately, and review the code: [SECURITY.md](SECURITY.md) (public call for review).

## Documentation
[docs/product.md](docs/product.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [docs/design.md](docs/design.md) · [docs/adr/](docs/adr/) · [AGENTS.md](AGENTS.md) · [CONTRIBUTING.md](CONTRIBUTING.md)

## License and brand
Code: [AGPL-3.0](LICENSE). The name, logo, icon and mascot are not covered by it: see [TRADEMARKS.md](TRADEMARKS.md).
