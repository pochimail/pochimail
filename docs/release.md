# Releases

Direct download only: GitHub Releases, no app store. **v1 ships unsigned.** Signing steps run only when an OS's secrets exist: turning it on needs secrets, not code.

## Cut a release
Open an issue from the [Release checklist](../.github/ISSUE_TEMPLATE/release.md) and tick it as you go.

1. Tag the tip of `main` `vX.Y.Z` (plain version, no suffix) and push the tag; a tag on an older commit is refused. Workflow `release.yml` builds on macOS (Apple silicon and Intel, one job each), Windows and Linux, runs the packaging smoke, installs and launches each installer, and drafts a GitHub Release.
2. The draft holds six installers, `SHA256SUMS`, `latest.json` (`{"version":"X.Y.Z"}`, nothing else) and `pochimail-sbom.cdx.json` (CycloneDX). Each installer has signed build provenance: `gh attestation verify <file> -R pochimail/pochimail`. Read the notes, then publish. The app's update notice reads `latest.json` from the latest published Release and only opens the download page (nothing installs itself, [security.md](security.md)).
3. Dry run: start the workflow by hand from `main`. Same build and checks, no Release; the files stay as a workflow artifact for 7 days.

Asset names carry no version, so `releases/latest/download/<name>` works: `Pochimail-mac-arm64.dmg` (Apple silicon), `Pochimail-mac-x64.dmg` (Intel), `Pochimail-win-x64.exe`, `Pochimail-linux-x86_64.AppImage`, `Pochimail-linux-amd64.deb`, `Pochimail-linux-x86_64.rpm`. The list lives in `apps/desktop/packaging/release-assets.ts`.

## Signing mode
`apps/desktop/packaging/signing-mode.ts` decides per OS from the environment: `signed` (all secrets set), `unsigned` (none) or `invalid` (some: the release fails and names the missing secrets). The workflow log prints one line per OS, the verification step skips signature checks for an unsigned OS, and the Release notes name the unsigned installers. Pull request and merge-queue builds are unsigned whatever the environment holds.

## Secrets
Names only, in the protected `release` environment of the repository; only the Signing mode and Package steps see them. Never put a value in the repository, an artifact or a log.
- **macOS** (Developer ID, hardened runtime, notarization): `CSC_LINK` (base64 `.p12`), `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`.
- **Windows** (Azure Trusted Signing through electron-builder): `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TS_ENDPOINT`, `AZURE_TS_ACCOUNT`, `AZURE_TS_PROFILE`, `AZURE_TS_PUBLISHER`.
- Linux is never signed.
- **Gmail** ([ADR 0007](adr/0007-oauth-credentials-scopes.md), Desktop client): repository variable `POCHIMAIL_GOOGLE_CLIENT_ID`, secret `POCHIMAIL_GOOGLE_CLIENT_SECRET`; only tag builds get them and they need both, so dry-run installers have no Gmail client. Google requires that secret but [does not treat it as confidential](https://developers.google.com/identity/protocols/oauth2#installed). Its [API terms](https://developers.google.com/terms) bar credentials in open source: a grey area, as only installers hold them.
- **Outlook**: variable `POCHIMAIL_MICROSOFT_CLIENT_ID`, same rule.

macOS sees each ad-hoc signed version as a new app, so the data key is kept through `/usr/bin/security` ([ADR 0005](adr/0005-local-storage.md)).

The signed path is not proven until the first run with real secrets: the hardened-runtime entitlements (`apps/desktop/build/entitlements.mac.plist`) only bite on a signed build.

## Site
[`apps/website`](../apps/website/README.md) is built by `pnpm --filter @pochimail/website build` and checked by `check`. `pochimail/pochimail.github.io` publishes it at the root; Google OAuth links to `/privacy/`. `pages.yml` checks pull requests and keeps redirects at `/pochimail/`. The build reads the latest Release's checksums, following GitHub to its asset host. After publishing a Release, run Publish by hand in `pochimail/pochimail.github.io`: until then the site serves the previous version.
