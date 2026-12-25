# 0025 — Documents: one list by month, with a tab per kind

Status: Accepted (2026-12-25) · Replaces: [ADR 0022](0022-documents-kinds-and-local-previews.md) and the document glyph of [ADR 0020](0020-data-views-status-line-presence-glyph.md)

## Context
Kind cards, month squares, sender rows and a side panel were hard to read and moved too much. People need to see what is not saved, and to save or open it.

## Decision
- One button saves every document not saved yet.
- A tab per kind, with its icon and count, kept in the address.
- One list grouped by month. A row shows the sender, the date, and Saved or Not saved.
- A click on a row opens the folder when saved, otherwise the email where the provider allows a link to it.
- No previews: the worker no longer reads saved files back, and file names are not listed.

## Consequences
- `KindCard`, `MonthStrip`, `DocPreview` and `DocGlyph` are removed; `KindIcon` and `Monogram` remain.
- File names and copy counts no longer show.
- Previews of any kind would need a new decision.
