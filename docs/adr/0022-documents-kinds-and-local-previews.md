# 0022 — Documents: kind cards, month strips and previews made on the device

Status: Accepted (2026-12-04) · Related: [ADR 0010](0010-saved-attachments-go-to-user-storage.md), [ADR 0014](0014-store-reports-and-actions-not-mail.md), [ADR 0020](0020-data-views-status-line-presence-glyph.md)

## Context
Documents must read at a glance from 15 to 100,000+ emails: six kinds, saved or not, a folder per kind, one stack per issuer, and a real first page where the file is on the device.

## Decision
- **Parts in `packages/ui`**, each without text or locale: `KindCard` (its head selects, its foot holds the folder's Change, so no control sits in another), `MonthStrip` (twelve marks: filled is saved, dashed is only in Gmail, faint is none; shape, never colour), `DocPreview` and `DocPreviewStack` (a page in greyscale, piled for several documents), `Monogram` (taken out of `DocGlyph`).
- **Previews only for files saved on this device.** The worker reads the saved file (a PDF or an image, at most 700 kB, a path inside the chosen folder) and the renderer draws page 1 to a PNG data URL, one at a time, cached for the session. Any other file shows `DocGlyph` with the issuer's monogram. Nothing leaves the device.
- **PDF parsing is `pdfjs-dist`**, pinned, loaded on demand, running in the renderer without a Worker, WebAssembly, network, annotation layer or scripting, so the CSP stays as it is. It takes bytes only, first page only, with limits on image size, canvas area and time, and stops at the first error. A test pins this configuration and checks the library holds no `eval` or `new Function`.
- **Images** are drawn with `createImageBitmap`; no dependency.

## Consequences
- A larger PDF, a damaged one or one that takes too long shows the glyph instead.
- Upgrading `pdfjs-dist` is reviewed against the pinned configuration test.
- Non-embedded fonts use the system's fonts by name; no font is fetched.

## Alternatives considered
- Electron's thumbnail call: macOS and Windows only, and a new preload method.
- Rendering in the worker: a native dependency per platform.
- Thumbnails stored by Pochimail: rejected; the file stays the user's ([ADR 0014](0014-store-reports-and-actions-not-mail.md)).
