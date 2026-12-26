# @pochimail/website

## Why this package exists
The public site on GitHub Pages: the home page and the privacy policy that Google OAuth links to, in every language the app ships.

## Owns
- Static pages: React rendered to HTML at build time. `pnpm build`, then `pnpm check`.
- Two scripts of its own: one in the head (theme, system, language) and the home page's tour (`src/tour.ts`).
- The `released` switch (`site.config.json`). Installer names are read from the desktop app's `release-assets.ts` at build time.
- Its own copy (`src/messages`, `src/policy`), apart from the app's catalogs.
- `public/`: files served as written.
- The URL layout (`src/site.ts`): English at the root, `/fr/` and `/ja/` beside it, one `404.html`.

## May import
`@pochimail/ui` (components, tokens, fonts, mascot, locale types), `react`, `vite`.

## Must not contain
- Copied CSS, fonts or images, third-party scripts or trackers, or any app code.
