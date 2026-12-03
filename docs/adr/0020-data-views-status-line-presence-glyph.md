# 0020 — Data views, scan status, Pochi presence and document glyph

Status: Accepted (2026-12-04) · Related: [ADR 0014](0014-store-reports-and-actions-not-mail.md), [ADR 0016](0016-fixed-types-and-automatic-topics.md)

## Context
The component list in [design.md](../design.md) is closed. Screens need to show a mailbox from 15 to 100,000+ emails, a quieter scan status, a calmer Pochi and a preview for documents off the device. Type colors made charts a rainbow; the scan control was a heavy block.

## Decision
- **Palette for data**: the ink scale plus one sage accent, `pick`, meaning only "Pochi suggests this" or "Autopilot did this". No other hue; can-go space is hatched. Every pair is gated in `contrast.test.ts` (WCAG 2.2 AA). A pick is never sage alone: a stripe, diamond or outline comes with it; forced colors keep borders.
- **Data views**: `BarChart`, `Sparkline`, `GrowthLine`, `SpaceBar`, `SenderMap`. Plain SVG, no chart library; a hidden table (`ChartTable`) carries the numbers. `SenderMap` is a squarified treemap (box = emails, striped = pick) of HTML buttons.
- **Scale**: `SenderMap` groups senders under 2.5% of emails, or past 20 boxes, into one box. Counts go compact from 10,000. Marks keep a minimum size; empty and single-value data render.
- **`ScanStatusLine`** replaces the scan dock block in the sidebar footer: one row with Pochi's state, the status and one action (`ScanStatusAction`: Scan now, Pause, Resume or Retry, with its shortcut). The existing `StatusLine` is unchanged.
- **`ScanProgress`**: a hairline for the top edge of the shell. Determinate with a total, a calm glide without, dashed and still with no motion. It announces only at the start, each quarter and the end.
- **`PochiPresence`** wraps `Mascot` with idle, lookToward, thinking, celebrate and sleepy. With Animations off or reduced motion he is upright and still.
- **`DocGlyph`**: a glyph per kind plus the issuer's monogram, for files not on the device. Never one image for everything.
- These components take text as children or formatted strings; the caller translates.
- `SpaceBar` overlaps `StorageBar`; screens move over, then `StorageBar` is deleted.

## Consequences
- Screens adopt the blocks later; no screen changes now.
- The scan glide joins Pochi's four loops; a test pins the list.
- Storybook's accessibility check fails a story on an axe error.

## Alternatives considered
- A chart library: rejected; weight, theming and table control for five simple views.
- Type colors in charts: rejected; color would carry meaning without a label.
