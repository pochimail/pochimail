# 0020 — Data views, scan status, Pochi presence and document glyph

Status: Accepted (2026-12-04) · Related: [ADR 0014](0014-store-reports-and-actions-not-mail.md), [ADR 0016](0016-fixed-types-and-automatic-topics.md) · Amended by [0024](0024-v5-identity.md)

## Context
The component list in [design.md](../design.md) is closed. Screens must show a mailbox from 15 to 100,000+ emails, a quieter scan status, a calmer Pochi and a preview for documents off the device. Type colors made charts a rainbow.

## Decision
- **Palette for data**: the ink scale plus one sage accent, `pick`, meaning only "Pochi suggests this" or "Autopilot did this". No other hue; can-go space is hatched. Every pair is gated in `contrast.test.ts` (WCAG 2.2 AA). A pick is never sage alone: a stripe, diamond or outline comes with it; forced colors keep borders and stripes.
- **Data views**: `BarChart`, `Sparkline`, `GrowthLine`, `SpaceBar`, `SenderMap`. Plain SVG, no chart library; a hidden table carries the numbers. `SenderMap` is a treemap (box = emails, striped = pick) of buttons.
- **Scale**: `splitTail` groups senders under 2.5% of emails, or past 20 boxes, into one box and shows more senders until it holds at most a fifth of the emails, within 40 boxes with room for their name. Marks keep a minimum size; empty and one-value data render.
- **`ScanStatusLine`** replaces the scan dock in the sidebar footer: Pochi, the status, the count read, always one action (`ScanStatusAction`, with its shortcut).
- **`ScanProgress`**: a hairline under the status line, the only scan bar. It announces the start, each quarter and the end.
- **`PochiPresence`** wraps `Mascot`; idle, lookToward, thinking, celebrate and sleepy are pose-table rows. Animations off or reduced motion: still.
- **`DocGlyph`**: a glyph per kind plus the issuer's monogram, for files not on the device.
- These components never build or format text and take no locale. The caller passes children or formatted strings (a sender's name, a formatted count).
- **`Tabs`** (Radix, wrapped): a header switch between two views of one screen, the shown one told by fill and weight as well as `aria-selected`. Overview: Today and Your mailbox.
- `SpaceBar` overlaps `StorageBar`; screens move over, then `StorageBar` is deleted.

## Consequences
- The scan glide joins Pochi's four loops; a test pins the list.
- Storybook fails a story on an axe error.

## Alternatives considered
- A chart library: rejected; weight, theming and table control for five views.
- Type colors in charts: rejected; color would carry meaning alone.
