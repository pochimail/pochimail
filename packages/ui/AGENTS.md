# UI rules
- Match `docs/design/screens/index.html` at the same viewport. Attach the screenshot pair to the PR. Never invent a layout: open a design issue.
- Composition over configuration: no boolean or mode props that change what a component is. Declare only APIs you honour (`asChild` only with one child). Render lists from data.
- Wrap shadcn primitives, never fork them. `data-slot`, CVA variants, `cn()`, `focus-visible`.
- Tokens and the named scale only: no `[..px]`, no color literals, named breakpoints.
- Copy only through the i18n catalog (en, fr, ja). Never name a platform such as "Mac": use `{device}`, which reads "this computer". New components never build or format text and take no locale: the caller passes children or formatted strings ([ADR 0020](../../docs/adr/0020-data-views-status-line-presence-glyph.md)).
- Accessible: real controls, keyboard reachable, visible focus, contrast ≥ 4.5:1.
- Components render from props only.
