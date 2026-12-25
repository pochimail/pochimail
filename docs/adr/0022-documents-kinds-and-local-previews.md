# 0022 — Documents: kind cards, month strips and previews made on the device

Status: Superseded by [ADR 0025](0025-documents-one-list-by-month.md) (was accepted 2026-12-04) · Related: [ADR 0010](0010-saved-attachments-go-to-user-storage.md), [ADR 0014](0014-store-reports-and-actions-not-mail.md), [ADR 0020](0020-data-views-status-line-presence-glyph.md)

## Context
Documents must read at a glance from 15 to 100,000+ emails: six kinds, saved or not, a folder per kind, one stack per issuer, and a real picture where one is on the device. Saved files come from email attachments, so they are untrusted.

## Decision
- **Parts in `packages/ui`**, each without text or locale: `KindCard` (its head selects, its foot holds the folder's Change, so no control sits in another), `MonthStrip` (twelve marks: filled is saved, dashed is only in Gmail, faint is none; shape, never colour), `DocPreview` and `DocPreviewStack` (a page in greyscale, piled for several documents), `Monogram` (taken out of `DocGlyph`).
- **Previews only for pictures saved on this device.** The worker reads the saved PNG or JPEG (at most 700 kB and 40 million pixels by its header, a path inside the chosen folder) and the renderer draws it with `createImageBitmap` to a PNG data URL at most twice as tall as wide (the top of a longer one), one at a time, cached for the session. No dependency. Any other file shows `DocGlyph` with the issuer's monogram. Nothing leaves the device.
- **PDFs are not drawn.** Parsing an untrusted PDF on the window's thread can freeze or exhaust it, and a timer cannot interrupt it. A PDF shows its kind's glyph; the worker never sends its bytes to the window.

## Consequences
- Most documents are PDFs, so most stacks show the glyph; scans and photos show their picture. A larger image or a damaged one shows the glyph too.
- PDF previews may return later, drawn in an isolated process with memory and time limits that can be stopped, under a new decision.

## Alternatives considered
- Electron's thumbnail call: macOS and Windows only, and a new preload method.
- Rendering in the worker: a native dependency per platform.
- PDF.js in the window, locked down (no worker, scripting, WebAssembly or network): tried and removed, since a hostile file of a few hundred kB could still freeze or exhaust the window.
- Thumbnails stored by Pochimail: rejected; the file stays the user's ([ADR 0014](0014-store-reports-and-actions-not-mail.md)).
