# 0021 — Autonomy as accepted rules, not modes

Status: Accepted (2026-12-04) · Changes: the three autonomy modes · Amends: [0003](0003-hexagonal-core-events-outbox.md), [0007](0007-oauth-credentials-scopes.md), [0016](0016-fixed-types-and-automatic-topics.md)

## Context
Setup asked how much Pochi may do (Just look, Suggest, Autopilot) before the user had seen anything, for everything at once. A mode next to rules would be two ways to automate. Personal and transactional email also appeared as cleanup lists, though they hold people waiting and documents.

## Decision
- **No global mode.** Pochi proposes suggestions over time, for email and documents. Each gets Accept, Later or Never; Never is remembered.
- **A rule is an accepted suggestion.** It runs for the user, with undo. The accepted rules together are Autopilot; having none is Just look.
- **Pochi pre-picks only what it is sure about.** Outside accepted rules, nothing changes until the user confirms. Pochi never offers or pre-picks protected email ([ADR 0012](0012-delete-moves-to-trash-with-approval.md)); the user can still pick it by hand, after an explicit confirmation.
- **Limits stay.** A rule acts only on email at or above the confidence threshold; unsure or protected email is never touched ([ADR 0012](0012-delete-moves-to-trash-with-approval.md)). A rule never deletes and never acts on People, and unsubscribes only as [ADR 0013](0013-unsubscribe-suggested-user-decides.md) allows.
- **Cleanup lists** cover alerts, newsletters and promotions. People waiting go into Pochi's plan, documents into Documents. Types and signals ([ADR 0016](0016-fixed-types-and-automatic-topics.md)) are unchanged.
- **Scope**: Connect asks for read access. The write scope comes with the first accepted rule or confirmed change.
- **Fewer screens**: the unreachable `/review` page, the "While you were away" sheet, the section action bar with checkboxes and "Pick all", and separate Trash and Unsubscribe dialogs go. "What I've done" moves to Activity. Keep it tidy and Notifications merge into Settings → Pochi's rhythm. One scan entry point: the status line and ⌘R.

## Consequences
- Setup asks one question: what to help with.
- Settings swaps its autonomy choice for the list of rules, each with an off switch and Remove.
- Migration: Autopilot users keep two rules on: archive alerts, newsletters and promotions; unsubscribe from senders never opened ([ADR 0013](0013-unsubscribe-suggested-user-decides.md)). Suggest and Just look users start with none.
- The policy module checks rules, not a level.
- Screens, copy and tests follow later.

## Alternatives considered
- Keep the modes and add rules inside Autopilot: rejected; two automation concepts.
- Per-type switches: rejected; the user cannot see what one will touch.
