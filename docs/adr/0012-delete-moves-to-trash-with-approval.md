# 0012 — Delete moves email to the Trash, only with the user's approval

Status: Accepted (2026-11-19) · 2026-12-12: Outlook v1.2 · Amended by [0021](0021-autonomy-as-accepted-rules.md)

## Context
Users want a disk cleaner result, safely; "nothing is ever deleted" made that impossible.

## Decision
- Pochimail can delete email. **Delete always means moving to the provider's Trash**: Gmail `users.messages.trash` (`gmail.modify`), Microsoft Graph (v1.1) move to Deleted Items (`Mail.ReadWrite`). No new scope.
- Never permanent deletion, never emptying the Trash, never Gmail's full-access scope.
- **Every deletion is approved by the user** in a Review list (preview, checkboxes, one confirm). Autopilot never deletes.
- **Protection comes from detected signals, not category names.** An email is never pre-selected for deletion when any is true; the user may select it manually:
  - written by a real person, or the user ever replied to that sender;
  - starred or flagged (Gmail: or marked important; IMAP: or `$Important`; never Outlook’s importance, set by the sender);
  - in a recent conversation, or carrying a "Needs a reply" or "Time-sensitive" signal;
  - has an attachment the user has not saved;
  - the sender is marked Keep.
  Signals are computed per email locally ([ADR 0016](0016-fixed-types-and-automatic-topics.md)); when unsure, it is protected.
- Every deletion is logged with its inverse; **Undo restores from the Trash**.
- Clean up reports freeable space apart from archivable email, using provider sizes (Gmail `sizeEstimate`).
- Promise: "Nothing is deleted without your approval. Deleted emails go to the Trash, and you can undo."

## Addendum (#128): unsure
- Unsure: confidence below `UNSURE_BELOW` (0.6), no recorded decision, or an unknown fact (attachment count, sender, date, flag). It protects unconditionally: never pre-selected, proposed or auto-applied. Its signal has confidence `UNSURE_CONFIDENCE` (0.5) and reason "Not sure, kept safe", and is never counted.
- At the action boundary only unsure is enforced (`authorize` denies Autopilot).
- "Time-sensitive" is a proxy: a recent unopened `transactional` email (deadlines are unread, ADR 0014).
- Gmail metadata gives a lower-bound attachment count and no size (the "attachments saved" figure is a floor). Known gap: a top-level `multipart/alternative` holding a nested `multipart/mixed` reads as 0 attachments, so the attachment signal does not protect it.

## Consequences
- "GB you can free" is real again, tied to deletion only.
- The UI states that Undo ends at the provider's Trash retention.

## Alternatives considered
- Archive only: frees no space. Permanent deletion: irreversible, needs full access.
