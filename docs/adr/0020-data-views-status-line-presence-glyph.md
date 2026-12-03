# 0020 — Data views, scan status line, Pochi presence and document glyph

Status: Accepted (2026-12-04) · Related: [ADR 0014](0014-store-reports-and-actions-not-mail.md), [ADR 0016](0016-fixed-types-and-automatic-topics.md)

## Context
The component list in [design.md](../design.md) is closed. The screens need to show the shape of a mailbox, a quieter scan status, a calmer Pochi and a preview for documents that are not on the device. Type colors in charts made every chart a different rainbow, and the scan control was a heavy block.

## Decision
- **Palette for data**: the ink scale plus one sage accent, `pick`, which means only "Pochi suggests this" or "Autopilot did this". No other hue. Can-go space is always hatched. The ink steps are tints of the text color, written in `tokens.json` and gated by the contrast test.
- **Data views** in `packages/ui`: `BarChart`, `Sparkline`, `GrowthLine`, `SpaceBar`, `SenderMap`. Plain SVG, no chart library. The drawing is hidden from assistive technology and a visually hidden table (`ChartTable`) carries the same numbers. `SenderMap` is a squarified treemap: box = emails, striped = Pochi's pick, each box a real button. Its boxes are HTML, not SVG, so they are native controls with text and focus.
- **`ScanStatusLine`** replaces the scan dock block in the sidebar footer: idle, scanning with or without a total, done, offline, error. The caller passes the icon button. The existing `StatusLine` (a page-flow offline line) is unchanged.
- **`PochiPresence`** wraps `Mascot` with five states: idle, lookToward, thinking, celebrate, sleepy. Calm springs and sine loops. With Animations off or reduced motion he is upright and still, and only the pose fades.
- **`DocGlyph`**: a glyph per document kind plus the issuer's monogram, for files not on the device. Never one image for everything.
- These components take text as children or already formatted strings. The caller translates; `packages/ui` gets no new catalog keys.
- `SpaceBar` overlaps `StorageBar`. Screens move to `SpaceBar` in their own changes, then `StorageBar` is deleted.

## Consequences
- Screens adopt the blocks one by one; this change touches no screen.
- Three more looping animations (thinking sway, slower breathing, calm breathing) join the two that existed; a test pins the list.
- Storybook's accessibility check now fails a story on an axe error.

## Alternatives considered
- A chart library: rejected; weight, theming and hidden-table control for five simple views.
- Type colors in charts: rejected; color would carry meaning without a label.
