<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="packages/ui/src/assets/brand/logo-dark.svg">
    <img src="packages/ui/src/assets/brand/logo-light.svg" alt="Pochimail" width="420">
  </picture>
</p>

Pochimail is a free, open-source desktop app that tidies your email on your own computer. It runs on macOS, Windows and Linux, and helps you:

- see who is waiting on you
- see where you have accounts, subscriptions and orders
- clean up what you approve
- unsubscribe from newsletters
- save documents from your email to your folders
- undo a cleanup (an unsubscribe can't be undone)

It works with Gmail, Outlook.com, iCloud Mail, Yahoo Mail and IMAP; a work or school Outlook account may need an administrator to approve. It is not a mail client: an email opens in your usual mail app.

[Website](https://pochimail.github.io/) · [Download](https://github.com/pochimail/pochimail/releases/latest)

Its assistant is **Pochi**, a plush envelope (from *pochi-bukuro*, ポチ袋).

## Warnings you will see
Google has not verified Pochimail: at its warning, choose **Advanced**, then **Go to Pochimail (unsafe)**. Google limits the app to 100 users.

Builds are not code-signed: the [release notes](https://github.com/pochimail/pochimail/releases/latest) say how to open them.

## Privacy
- **Your email stays on your computer.** There is no Pochimail server. [Privacy policy](https://pochimail.github.io/privacy/).
- **Local AI only.** Models run locally.
- **No telemetry** or crash reporting.
- **You decide.** Nothing changes without your approval. Autopilot only archives email from senders you accepted a suggestion for, when they have no unsubscribe link or keep writing after you unsubscribe. You can undo it.
- **Deleting means the Trash.** Every batch is previewed and every action is logged.
- **No email content is stored**: no subjects, text, names or addresses.

Threat model: [docs/security.md](docs/security.md). Security reports and review: [SECURITY.md](SECURITY.md).

## Documentation
[docs/product.md](docs/product.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [docs/design.md](docs/design.md) · [docs/adr/](docs/adr/) · [AGENTS.md](AGENTS.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [Code signing policy](docs/code-signing.md)

## License and brand
Code and artwork: [AGPL-3.0](LICENSE). The names, logo, icon and mascot are also trademarks: see [TRADEMARKS.md](TRADEMARKS.md).
