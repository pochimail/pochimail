# 0026 — Rows open a panel; screens state facts

Status: Accepted (2026-12-31) · Replaces parts of: [ADR 0023](0023-cleanup-one-page-by-action.md)

## Context
"Review 2 senders" on Overview landed on another page and lit another sidebar entry; "All moves" then led to a page the person had not come from. Lines of advice and guesses sat beside the facts.

## Decision
- **The sidebar changes the page.** Nothing else does, except a menu item that names a page.
- **A row or figure opens a side panel over the page**, the same `Sheet` everywhere. The page never narrows or reflows. ✕, Esc or a click outside closes, except while a move is applying: its result and Undo are in the panel. One level deeper, such as a sender in a move, has a way back in the same panel.
- **A move is the `move` search param**, so any page can open it. `/type/:id` pages are gone; their links open Clean up with the panel.
- **What cannot be undone asks in the panel's footer**, in the words of the dialog used elsewhere.
- **Only facts.** No question, guess or advice. A line stays only if it changes what you do.

## Consequences
- A panel is its own view: its one primary button is in its footer.
- While a panel is open the page behind it is inert; a toast's Undo stays usable, with the pointer or with Alt+T then Tab.

## Alternatives considered
- A side column beside the list: rejected; the page reflowed under the pointer.
- Keeping the pages and marking the entry you came from: rejected; still two places for one list.
