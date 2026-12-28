# @pochimail/website

## Why this package exists
pochimail.github.io: the home page and the privacy policy Google OAuth links to, in the app's languages.

## Owns
- Static pages rendered at build time: `pnpm build`, then `pnpm check`.
- Two browser scripts: the head one (theme, system, language) and the tour (`src/tour.ts`).
- Release checksums, read at build time (`scripts/release.ts`); unreadable, downloads open Releases. Installer names: the desktop's `release-assets.ts`.
- Its own copy (`src/messages`, `src/policy`).
- `public/`: files served as written.
- `scripts/redirects.ts`: the old `/pochimail/` address.
- `pochimail/pochimail.github.io` publishes `main` hourly. After 60 quiet days GitHub stops that schedule: re-enable it there.
- The URL layout (`src/site.ts`): English at the root, `/fr/` and `/ja/` beside it, one `404.html`.

## May import
`@pochimail/ui` (components, tokens, fonts, mascot, locale types), `react`, `vite`.

## Must not contain
- Copied CSS, fonts or images, third-party scripts or trackers, or any app code.
