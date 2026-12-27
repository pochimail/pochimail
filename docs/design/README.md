# Design material

Reference screens and design-tool fonts only. Tokens, fonts, brand and mascot live in the code (`packages/ui`, `apps/desktop/build`); the rules are in [design.md](../design.md).

| Path | What |
|---|---|
| `screens/index.html` | Every screen and state, with switches for theme, motion, window width and platform. Opens offline from the repo; tokens and fonts load from `packages/ui` |
| `screens/assets/` | The page's styles and scripts, one script per screen family |
| `fonts/ttf/` | Full variable fonts for Figma and Sketch |

The screens show only what the app does today. A feature joins them when it is built.

Brand art is under the code license; the name, logo, icon and mascot are also trademarks: see [TRADEMARKS.md](../../TRADEMARKS.md).
