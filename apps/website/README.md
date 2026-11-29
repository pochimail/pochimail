# @pochimail/website

## Why this package exists
The public site on GitHub Pages: the home page and the privacy policy that Google OAuth links to, in English, French and Japanese.

## Owns
- Static pages: React rendered to HTML at build time, no script but the dark-mode switch. `pnpm build`, then `pnpm check`.
- Its own copy (`src/messages`, `src/policy`), apart from the app's catalogs.
- The URL layout (`src/site.ts`): English at the root, `/fr/` and `/ja/` beside it.

## May import
`@pochimail/ui` (components, tokens, fonts, mascot, locale types), `react`, `vite`.

## Must not contain
- Copied CSS, fonts or images, third-party scripts or trackers, or any app code.
