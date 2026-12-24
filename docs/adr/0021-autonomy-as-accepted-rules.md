# 0021 — Autonomy as accepted rules, not modes

Status: Accepted (2026-12-04) · Changes: the three autonomy modes · Amends: [0003](0003-hexagonal-core-events-outbox.md), [0007](0007-oauth-credentials-scopes.md), [0016](0016-fixed-types-and-automatic-topics.md)

## Context
Setup asked how much Pochi may do (Just look, Suggest, Autopilot) before the user had seen anything, for everything at once. A mode next to rules would be two ways to automate. Personal and transactional email also appeared as cleanup lists, though they hold people waiting and documents.

## Decision
- **No global mode.** Pochi proposes suggestions over time, for email and documents. Each gets Accept, Later or Never; Never is remembered.
- **A rule is an accepted suggestion**; in v1, "Always do this" on a move. It runs for the user, with undo. The accepted rules together are Autopilot; none is on by default.
- **Pochi pre-picks only what it is sure about.** Outside accepted rules, nothing changes until the user confirms. Pochi never offers or pre-picks protected email ([ADR 0012](0012-delete-moves-to-trash-with-approval.md)); the user can still pick it by hand, after an explicit confirmation.
- **Limits stay.** A rule covers one cleanup type on all accounts and only archives: never trash, delete or unsubscribe. It acts on sure senders at or above the confidence threshold, on mail received after it was accepted and at least 7 days old, 500 emails per run. Personal, protected, unsure or kept email is never touched ([ADR 0012](0012-delete-moves-to-trash-with-approval.md)). What the user undoes is not redone.
- **Cleanup lists** cover alerts, newsletters and promotions. People waiting go into Pochi's plan, documents into Documents. Types and signals ([ADR 0016](0016-fixed-types-and-automatic-topics.md)) are unchanged.
- **Scope**: Connect asks for write access ([ADR 0007](0007-oauth-credentials-scopes.md)).
- **Fewer screens**: the unreachable `/review` page, the "While you were away" sheet, the section action bar with checkboxes and "Pick all", and separate Trash and Unsubscribe dialogs go. "What I've done" moves to Activity. Keep it tidy and Notifications merge into Settings → Pochi's rhythm. One scan entry point: the status line and ⌘R.

## Consequences
- Setup asks one question: what to help with.
- Settings swaps its autonomy choice for the list of rules, each with an off switch and Remove.
- The policy module checks rules, not a level. Settings stores each rule's type and start.

## Alternatives considered
- Keep the modes and add rules inside Autopilot: rejected; two automation concepts.
- Per-type switches: rejected; the user cannot see what one will touch.
