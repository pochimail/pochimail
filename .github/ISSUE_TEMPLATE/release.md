---
name: Release
about: Checklist to ship one version
title: "Release vX.Y.Z"
labels: type:chore, area:infra, maintainer
---
<!-- Commands and details: docs/release.md. Tick only what you saw pass. -->
**Ready**
- [ ] Every other issue of this version is closed.
- [ ] Security findings are closed or accepted in `docs/security.md`, and its threat model matches the app.
- [ ] The one-time step in `docs/release.md` is done: `check (macos-latest)` is required again.

**Dry run** (from `main`)
- [ ] All three builds and `publish` are green.
- [ ] macOS: the downloaded dmg opens as the release notes say.
- [ ] Windows: same for the installer.
- [ ] Linux: the AppImage, deb and rpm install and start.
- [ ] An installed build connects a Gmail account.

**Release**
- [ ] The tag is on the tip of `main`.
- [ ] The draft holds five installers, `SHA256SUMS`, `latest.json` and the SBOM.
- [ ] `sha256sum -c SHA256SUMS` and `gh attestation verify` pass on one installer.
- [ ] Release notes read, then published.

**After**
- [ ] An older build shows the update notice.
- [ ] `README.md`, `SECURITY.md` and the site mention the release.
