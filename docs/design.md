# Design system

Tokens live in `packages/ui/src/styles/` (`tokens.json` is the source, then `tokens.css`, `theme.css`). Reference screens are in `docs/design/screens/index.html`: every screen and state, light and dark, wide and narrow.

## Direction
Calm, sober, editorial: screens read like a typeset document, not a dashboard of cards. Type, rules and space structure the page. Warmth lives only in Pochi and masthead scenes; data stays flat ([ADR 0024](adr/0024-v5-identity.md)).
- Thickness means pressable, flat means not; dashed means waiting on you; never a blank area, empty says what comes next ([ADR 0024](adr/0024-v5-identity.md)).
- Ledgers (rows, dotted leaders, tabular numbers), never stat tiles. Containers only where content needs one (list blocks).
- **Catch what matters**: people waiting on you, deadlines, things to remember. Old conversations never count.
- **Clean up**: a few moves, biggest first ([ADR 0023](adr/0023-cleanup-one-page-by-action.md)). Space freed by deleting is shown apart from email you can archive ([ADR 0012](adr/0012-delete-moves-to-trash-with-approval.md)).
- Every type and topic is listed, muted when empty ([ADR 0016](adr/0016-fixed-types-and-automatic-topics.md)).

## Tokens
- Use the tokens as-is; never hard-code a color. WCAG 2.2 AA in both themes, each pair gated in `contrast.test.ts`: text 4.5:1 (large 3:1); borders, lines, chart marks, the pick and the focus ring 3:1 against what they touch.
- **Palette for data**: the ink scale (`ink-1` to `ink-5`) plus one accent, sage `pick`, only for what Pochi suggests or Autopilot did. No other hue, not even red. Outside `SpaceBar` acts, "can go" is the hatch and picks are sage and striped or marked; series differ by pattern or label. `SpaceBar` acts: archive diagonal stripes, unsubscribe vertical, Trash solid sage, your call dashed outline, stays solid ink, kept light ink.
- Radius: 3 (bars), 4 (checkbox), 6, 10 (controls), 12 (buttons), 16 (cards, panels), pill. 4px spacing grid. Targets 32px, 36px sidebar items, 44px primary buttons.

## Typography
Two families only, self-hosted, upright: **Newsreader** for display, titles and figures, **Instrument Sans** for everything else. Japanese falls back to Hiragino Sans or Noto Sans JP. Tabular numbers for counts.

Classes (sizes in `styles/theme.css`): `text-display`, `text-title` (h1), `text-title-sm` (compact h1, signal figure), `text-figure` (all Newsreader); `text-section` (h2), `text-body`, `text-ui`, `text-caption`, `text-overline` (sidebar groups only); `leading-heading`, `leading-copy`.

## Responsive layout
Resizable, minimum 720×560. One markup, restyled by width.
- 960px and up: full sidebar.
- 760–960px: sidebar becomes an icon rail.
- Below 760px: frame goes edge to edge; the ledger drops its proportional bar.
- Below 560px (phone, companion): top bar, bottom tab bar, single column.
- Documents measures its own content: six kind cards and a side preview from 960px, three cards and the preview below the issuers under that, and below 640px (`compact`) a ledger without month strips.

## Components
shadcn/ui wrapped, not forked, in `packages/ui`: button, switch, radio cards, pill radio group, tabs, recommendation and ledger rows, status strip, account switcher, sidebar, sheet, empty state, sonner toast with Undo, data views (bar chart, sparkline, growth line, space bar), scan status line, scan progress, Pochi presence, document glyph, masthead, next up (What comes next), stamp tag, icon ([ADR 0024](adr/0024-v5-identity.md)). Only these exist; screen pieces live in the app.
Every component stays clear from 15 to 100,000+ emails, 1 to 60+ senders, 0 to 500 documents: long lists load in pages; extremes have stories.
Data views are plain SVG with a hidden table; new components take children or formatted strings, never a locale ([ADR 0020](adr/0020-data-views-status-line-presence-glyph.md)).
Text field: muted label above, 44px high, 10px radius, 1px border; focus is a 2px primary ring.

## Interaction and accessibility
Real controls (`button`, `a`, `input`, switch, checkbox, radio), keyboard reachable, visible `focus-visible`. One `h1` per screen, headings never skipped. Progress uses `role="status"` with `aria-live="polite"`. Forced colors keep borders and focus. Copy survives French and Japanese expansion; long names get ellipsis and tooltip.

## Anti-patterns
No icon-tile stacks, numbered labels, thin borders with wide shadows, beige "AI" themes, pulsing dots, generic spinners (use skeletons and real progress), gradients, emoji.

## Motion
The app holds still: nothing moves on hover, on press or when a list updates, and hover colours change at once. Motion only explains a change, with easing `cubic-bezier(0.22, 1, 0.36, 1)`. Loops: Pochi's breathing, blink and sways, and the scan hairline. Timings live in `packages/ui/src/lib/motion.ts`, pinned by a test to the reference screens. The system’s reduced motion preference turns motion into 200 ms cross-fades, Pochi still. Documents pose: flap 420ms, letter 520ms.

| Moment | Motion |
|---|---|
| Live progress | Line glides (600ms); findings appear in place |
| Scan, total unknown | A short segment glides along the sidebar's 3px scan bar, the only scan bar (2.4s); dashed without motion |
| Pochi present | Breathes (5.2s), blinks (5.3s); thinking sways ±2° (2.8s); celebrate hops 20px (1.2s); sleepy breathes slower (7.5s) |
| Pochi idle flourish | Glance, nod or tilt (800ms) every 9–18s |
| Pochi finds something | Squish, bounce up 14px, settle (620ms) |
| Screen to screen | The sidebar stays; the new screen fades in and slides 16px (220ms) |
| Sheet arrives | Scrim fades, sheet slides in (250ms) |
| Panels and menus | Fade (220ms), the confirm bar too |
| Switch | Thumb glides (180ms) |

Loading: one still skeleton per view, shaped like the final layout. Never one skeleton after another, never an empty state while loading. A running or finished action always says so.

## Screen rules
When two answers fit, take the calmer, shorter one that reuses more.
- Delete text the reader can act without; secondary explanation goes in a tooltip. Each fact once per page, one term per concept, no tech jargon.
- Say Gmail only where the service matters (connect, sign-in, opening it); elsewhere email or mailbox. No "X, not Y".
- One label per input; buttons name the action. No slogans, eyebrows, all caps or separator characters.
- Cut words and unactionable data, keep visuals: no screen looks bare.
- Few borders, never nested. Badges for exceptions, colour for meaning.
- Related items sit close, controls by what they change, content above the fold, one dominant element and filled button per view.
- Full rows click, with a cue before hover; a button on a row does something else. Long lists end in "Show more"; tabs and filters live in the URL.
- Nothing shifts on load, hover or selection, weight included. A fix applies to sibling pages.

## Writing
- French and Japanese are rewritten naturally, never word for word.
- "email", never "mails". "Pochi" or "I" for the assistant. "Review" opens a list, "Undo" reverses. Screen titles are functional, never greetings.
- Reassure about privacy and reversibility where data is read or changed. One primary action per state.
- Use `{device}`, never "Mac". Realistic mock data.
- Every empty, error, offline and update state has tests. Required states: sign-in cancelled, offline (a status line, never a pop-up), account needs reconnecting, model download failed (rules fallback), rate limit (auto-resume), empty list, update ready.

## Pochi
A felt envelope, no mouth; charcoal in dark mode. Pochi mirrors the app state: reading while sorting, sleepy when paused. Never in a panel or a list.

One layered SVG build ([ADR 0024](adr/0024-v5-identity.md)): a pose is a row of `POSES` (idle, reading, happy, sleepy, lean, signed out, offline, docs), `PochiPresence` included; under 40 px a baked still. Never in an empty state.
