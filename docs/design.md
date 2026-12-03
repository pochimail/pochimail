# Design system

Tokens live in `packages/ui/src/styles/` (`tokens.json` is the source, then `tokens.css`, `theme.css`). Reference screens are in `docs/design/screens/`; the light desktop ones are canonical, the rest show theme and layout only. A screen that differs from its reference is rejected.

## Direction
Calm, sober, editorial: screens read like a typeset document, not a dashboard of cards. Type, rules and space structure the page. Pochi is the only warm element.
- Ledgers (rows, dotted leaders, tabular numbers), never stat tiles. Containers only where content needs one (summary sheet, list blocks).
- **Catch what matters**: people waiting on you, deadlines, things to remember. Old conversations never count.
- **Clean up** is a list of recommendations ordered by impact, each a sentence ("Unsubscribe from 120 newsletters"), a one-line reason and one "Review" button. Space you can free by deleting is shown apart from email you can archive ([ADR 0012](adr/0012-delete-moves-to-trash-with-approval.md)).
- **Summary** is a plain sheet from Pochi over the current screen, never a page: "From Pochi · date", a title, one sentence, three figures, one next step, Keep it tidy choices. It shows only what is new. Bottom sheet on phones.
- **Saved attachments** go to the user's own storage ([ADR 0010](adr/0010-saved-attachments-go-to-user-storage.md)).
- **Review lists** (proposed): Pochimail may label the emails in the provider and open that list in the user's mail app.
- Every type and topic is listed, muted when empty ([ADR 0016](adr/0016-fixed-types-and-automatic-topics.md)).

## Tokens
- Use the tokens as-is; never hard-code a color. Light and dark, text pairs at least 4.5:1, graphics at least 3:1.
- Values live in [tokens.json](../packages/ui/src/styles/tokens.json) (light and dark); do not copy them here.
- **Palette for data**: the ink scale (`ink-1` to `ink-5`) plus one accent, sage `pick`, only for what Pochi suggests or Autopilot did. No other hue, not even red; "can go" is always the hatch. Labels and patterns carry meaning, never color. Document previews are greyscale.
- Radius: 3 (bars), 4 (checkbox), 6, 10 (controls), 12 (buttons), 16 (cards, panels), pill. 4px spacing grid. Targets 32px, 36px sidebar items, 44px primary buttons.

## Typography
Two families only, self-hosted, upright: **Newsreader** for display, titles and figures, **Instrument Sans** for everything else. Japanese falls back to Hiragino Sans or Noto Sans JP. Tabular numbers for counts.

Classes (sizes live in `styles/theme.css`): display `text-display`, h1 (one per screen) `text-title`, compact h1 and signal figure `text-title-sm`, figure `text-figure` (all Newsreader); h2 `text-section`, body `text-body`, UI `text-ui`, caption `text-caption`, overline (sidebar groups only, uppercase) `text-overline`; line height `leading-heading`, `leading-copy`.

## Responsive layout
Resizable, minimum 720×560. One markup, restyled by width.
- 960px and up: full sidebar.
- 760–960px: sidebar becomes an icon rail (Overview, Documents, Activity, Settings, account switcher).
- Below 760px: frame goes edge to edge; the ledger drops its proportional bar.
- Below 560px (phone, companion): top bar, bottom tab bar, single column, summary as a bottom sheet.

## Components
shadcn/ui wrapped, not forked, in `packages/ui`: button, switch, checkbox and radio cards, pill radio group, recommendation, ledger and signal rows, status strip, speech bubble, account switcher, sidebar, sheet, empty state, sonner toast with Undo, data views (bar chart, sparkline, growth line, space bar, sender map), scan status line, Pochi presence, document glyph. Only these exist; screen pieces live in the app.
Data views are plain SVG with a visually hidden table. New components take text as children or formatted strings, never catalog keys ([ADR 0020](adr/0020-data-views-status-line-presence-glyph.md)).
Text field: 13px/500 muted label 10px above; 44px high, 10px radius, 1px border, body text; focus is a 2px ring in the primary color.

## Interaction and accessibility
Real `button`, `a`, `input`, switch, checkbox and radio, reachable by keyboard with a visible `focus-visible`. One `h1` per screen, headings never skipped. Progress uses `role="status"` with `aria-live="polite"`. Never color alone. Copy survives French and Japanese expansion; long names get ellipsis and tooltip.

## Anti-patterns
No cards inside cards, icon-tile stacks, numbered section labels, eyebrow chips, thin borders with wide shadows, app-wide beige "AI" themes (Pochi's felt Scan surface is the one exception), pulsing dots, generic spinners (use skeletons and real progress), gradients, emoji.

## Motion
150ms press and hover, 220ms panels and toasts, easing `cubic-bezier(0.22, 1, 0.36, 1)`, pressed buttons scale to 0.98. Only Pochi's breathing, blink, thinking sway and sleepy breathing loop; glance/nod/tilt are one-shot (800ms). Timings live in `packages/ui/src/lib/motion.ts`, pinned by a test to `screens/source/Motion.dc.html`, the source of truth. Reduced motion and Settings › Animations off share one rule: instant opacity cross-fades, final values shown, mascot still. The system setting always wins.

## Motion catalog
| Moment | Motion |
|---|---|
| Live progress | Line glides (600ms); each finding slides up 8px and fades in |
| Numbers arrive | Count up once from 0 (600ms) |
| Storage settles | The bar shows what stays against what can be deleted ([ADR 0012](adr/0012-delete-moves-to-trash-with-approval.md)) |
| Clean up, then undo | Row folds away (260ms); dark Undo toast for 5s; Undo unfolds the row |
| Pochi at rest | Breathing 1 → 1.012 wide / 1.025 tall (4.2s), blink (5.3s) |
| Pochi present | Breathes (5.2s); leans toward a row (700ms spring, back in 900ms); thinking sways ±2° (2.8s); celebrate hops 20px (1.2s); sleepy breathes slower (7.5s) |
| Pochi idle flourish | glance/nod/tilt, 800ms one-shot, randomized 9-18s gap; JS-triggered, not in the board |
| Pochi finds something | Squish, bounce up 14px, settle (620ms) |
| Summary arrives | Scrim fades, sheet slides in (about 250ms); no stamp, overshoot or rotation |
| Choices respond | Checkmark draws itself; switch thumb glides (150–220ms) |
| Screen to screen | Mascot stays; content slides in 16px (220–240ms) |
| Panels and menus | Fade and 4px scale-up (220ms) |

## Writing
- "email/emails", never "mails". "Pochi" or "I" for the assistant. "Review" opens a list, "Undo" reverses, "View summary" opens the sheet. Screen titles are functional ("Overview"), never greetings.
- Reassure about privacy and reversibility where data is read or changed. One primary action per state.
- Use `{device}`, never "Mac". Realistic mock data, never "[X]".
- Every empty, error, offline and update state, and every motion, is a feature with its own tests. Required states: sign-in cancelled, offline (a status line, never a pop-up), account needs reconnecting, model download failed (rules fallback), rate limit (auto-resume), empty list, update ready.

## Pochi
A plush felt envelope: puffy body, stitched flap seam, two glossy bead eyes, no mouth. Cream by default; charcoal in dark mode, rimmed by `mascot-rim` (3:1, dark only); stone and sage exist. Poses (`Mascot`'s `pose` prop): default, happy, reading (glasses), saving (paperclip), sleepy, oops, night.

`PochiPresence` adds states: idle, lookToward (leans up to 11°), thinking (glasses), celebrate (hop, then happy), sleepy (eyes closed, tilted). Poses cross-fade; with Animations off he is upright and still.

Pochi mirrors the app state through events, one pose at a time: curious at Welcome, patient during sign-in, happy on success and after a cleanup ("You can undo it anytime"), calm when cancelled ("I didn't get access to anything"), reading while sorting, found on discoveries, sleepy when paused or offline, oops on errors.

Mascot uses PNG placeholders with CSS keyframes; final art stays a 3D render. It plays only when visible. Settings lets people turn Animations off or hide Pochi.
