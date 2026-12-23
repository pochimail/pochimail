# 0023 — Clean up is one page by action

Status: Accepted (2026-12-10) · Replaces parts of: [ADR 0020](0020-data-views-status-line-presence-glyph.md), [ADR 0021](0021-autonomy-as-accepted-rules.md) · Related: [ADR 0012](0012-delete-moves-to-trash-with-approval.md), [ADR 0016](0016-fixed-types-and-automatic-topics.md)

## Context
Clean up showed three places (alerts, newsletters, promotions), each with a Map and a List view. A full mailbox needed three visits and a choice of view before anything was clear, the map's legend was hidden, and its counts lagged during a scan. Each section already knows its sure senders, its one act and its totals per confidence.

## Decision
- **One page of moves.** Clean up is one page: one bar for the selected accounts whose parts are named by act, then a few moves, biggest first, then "Your call" and "Save documents".
- **A move is one kind's sure senders with that kind's act**: archive alerts, unsubscribe then archive newsletters ([ADR 0013](0013-unsubscribe-suggested-user-decides.md)), move promotions to the Trash after approval ([ADR 0012](0012-delete-moves-to-trash-with-approval.md)). Opening a move opens the existing section as its list; the user can change any sender before confirming.
- **The kinds stay as data.** Types and confidence are unchanged ([ADR 0016](0016-fixed-types-and-automatic-topics.md)); a move is a view over them, so no new read, IPC or engine.
- **`SenderMap` goes**, with the Map/List choice and its saved view. A section has one view, the list.
- **`Skeleton` shimmers** where a real value will land, and stands still with reduced motion or Animations off.

## What it replaces
- ADR 0020: `SenderMap` among the data views.
- ADR 0020, for `SpaceBar` acts: can-go space always hatched and a pick never sage alone. Each act has its own pattern, so can-go is not always hatched and Trash is solid sage.
- ADR 0021: "Cleanup lists" as three places; the three kinds become three moves on one page.
- The planned Map/List view saved app-wide, and the planned reason groups and dense table, never built.

## Consequences
- The sidebar has one Clean up entry; its count is what the moves clear.
- `SpaceBar` names every act by a pattern, so it reads without color.
- Search for a sender, kind filters and senders across kinds are not in v1.

## Alternatives considered
- Keep three sections and fix the map's legend: rejected; still three visits and two views of one list.
- One list of every sender across kinds: rejected for v1; it needs a new cross-kind read.
