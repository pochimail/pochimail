# 0024 — v5 identity: SVG Pochi, mastheads, thickness, purposeful empties

Status: Accepted (2026-12-12; icons 2026-12-24) · Replaces parts of: [ADR 0020](0020-data-views-status-line-presence-glyph.md), [ADR 0017](0017-electron-e2e-and-visual-tests.md)

## Context
Until now Pochi was 15 placeholder PNGs (7.6 MB), one per pose and theme, with a 3D render planned at megabytes per state. Clickable things looked like panels, empty areas were blank, brand files were exported by hand.

## Decision
- **Pochi is one SVG build** in `@pochimail/ui/illustrations`, in layers. A pose is a row of one table (`POSES`); CSS animates between rows. This is the final art; below 40 px a baked still, except the scan status line's live 24 px Pochi (owner, 2026-12-17). No PNG poses, Lottie or Rive.
- **Mastheads with scenes**: each feature family has a post-office world drawn from one object kit. `Masthead` shows it behind the page title; data never sits on a scene. Always on, with no setting. Ships in v1.0.
- **Thickness means pressable**: buttons, card choices, chips and the selected segment keep a 2 px edge and nothing moves on press. Panels and rows stay flat.
- **Empty with purpose**: `EmptyState` shows an object from the page's world, what will appear, when, and at most one way on; never Pochi. `NextUp` (What comes next) shows up to three steps where a page would end early.
- **`StampTag`**: one perforated sage "Pochi's pick" per screen.
- **Generated brand set**: logo, app icon, favicons, tray and social image come from the same Pochi build by one script; a test pins it.
- Tokens are only added. Icons: the v5 line set (`Icon`), replacing lucide-react (#370).

## What it replaces
- ADR 0020: `PochiPresence` states drawn as PNG poses; they become rows of the pose table.
- ADR 0017: the Welcome reference's placeholder mascot art.
- design.md: the PNG mascot, its pose list and the 3D render plan.

## Consequences
- The mascot PNGs, their rim script and the hand-made brand files are deleted: 7.6 MB less.
- Baseline cost: nearly every Linux picture baseline is regenerated, some twice. None is kept beside its replacement.
- Budgets: a scene ≤ 6 KB gzip, Pochi ≤ 3 KB; every fill is a token; wall colors join `contrast.test.ts`; meaning stays in text.

## Alternatives considered
- A 3D render: megabytes per state, no theming.
- Lottie or Rive: dependencies for what CSS does.
- Scenes behind lists: slower to scan.
