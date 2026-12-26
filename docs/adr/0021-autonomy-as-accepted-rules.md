# 0021 — Autonomy as accepted senders, not modes

Status: Accepted (2026-12-04), rewritten 2026-12-26 · Changes: the three autonomy modes · Amends: [0003](0003-hexagonal-core-events-outbox.md), [0007](0007-oauth-credentials-scopes.md), [0016](0016-fixed-types-and-automatic-topics.md)

## Context
Setup asked how much Pochi may do before the user had seen anything. A rule per cleanup type was still too wide: the user cannot see which senders it will touch.

## Decision
- **No global mode.** Pochi proposes suggestions over time, for email and documents. Each gets Accept, Later or Never; Never is remembered.
- **Autopilot is the accepted senders.** Pochi asks before unsubscribing from a sender; that answer covers one sender address in one account.
- **Archive only, and only when needed.** A sender with no one-click unsubscribe, or whose request failed: their mail received since the answer is archived. An unsubscribed sender who sends an email more than 5 days after it: everything since the answer is archived, and each later one. Never a second request.
- **Limits.** Never trash or delete. 500 emails per sender per run. Personal, protected, unsure (below 0.6) or kept email is never touched ([ADR 0012](0012-delete-moves-to-trash-with-approval.md)). What the user undoes is not redone. Stop removes the sender, keeps it (removable in Clean up) and drops a move still queued.
- **Visible.** Activity lists the senders being archived and why. An unsubscribed sender that still writes shows on Overview for 7 days.
- **Otherwise the user confirms.** Pochi never pre-picks protected email; picking it by hand needs an explicit confirmation.
- **Cleanup lists** cover alerts, newsletters and promotions. People waiting go into Pochi's plan, documents into Documents.
- **Scope**: Connect asks for write access ([ADR 0007](0007-oauth-credentials-scopes.md)).
- **Fewer screens**: the unreachable `/review` page, the "While you were away" sheet, the section action bar with checkboxes and "Pick all", and separate Trash and Unsubscribe dialogs go. "What I've done" moves to Activity. Keep it tidy and Notifications merge into Settings → Pochi's rhythm. One scan entry point: the status line and ⌘R.

## Consequences
- Settings stores each accepted sender: account, sender hash, start, and why: watched, no one-click way, or failed. No address.
- Mail is archived only while Pochimail is open and visible, otherwise at the next opening.
- A sender who changes address is a new sender.

## Alternatives considered
- Modes with rules inside Autopilot: rejected; two automation concepts.
- Rules per cleanup type: rejected; one answer would cover senders never shown.
