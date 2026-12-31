---
name: verify
description: Check a Pochimail change end to end. Launch the desktop app on demo data, drive it, take screenshots, run the right tests, then stop it. Use before saying a change works.
---

# Verify a change

Run from the repository root, after `pnpm install`. Tests passing is not enough for anything a user sees: open the app.

## Launch

```sh
V="${TMPDIR:-/tmp}/pochimail-verify-$(printf %s "$PWD" | cksum | cut -d' ' -f1)"
APP_LANG=en-US   # then fr, ja
mkdir -p "$V/profile"
node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})' > "$V/port"
POCHIMAIL_BACKGROUND=1 POCHIMAIL_DEMO=small nohup pnpm --filter @pochimail/desktop exec electron-vite dev \
  --remoteDebuggingPort "$(cat "$V/port")" -- --user-data-dir="$V/profile" --lang="$APP_LANG" > "$V/app.log" 2>&1 &
for i in $(seq 60); do curl -sf "http://127.0.0.1:$(cat "$V/port")/json/list" | grep -q '"page"' && break; sleep 1; done
```

- `POCHIMAIL_BACKGROUND=1` keeps a Mac run out of the way: no Dock icon, no focus, a see-through window that still renders. Always set it. Leave it out only when the person at the Mac asks to see the window.
- `POCHIMAIL_DEMO` must be `small` or `full`. Anything else starts the real app.
- The free port and private profile let other copies keep running. Never take a port or stop a process you did not start.
- Other states: `POCHIMAIL_DEMO_FIRST_RUN=1`, `POCHIMAIL_DEMO_SIGNED_OUT=1`, `POCHIMAIL_DEMO_SCAN_PACE_MS=200`, `POCHIMAIL_DEMO_DOCUMENTS=500`.

## Drive and screenshot

Playwright attaches to the running app. For your flow, add clicks such as `await page.getByRole("button", { name: "See who" }).click()`.

```sh
V="${TMPDIR:-/tmp}/pochimail-verify-$(printf %s "$PWD" | cksum | cut -d' ' -f1)"
(cd apps/desktop && PORT="$(cat "$V/port")" OUT="$V" ROUTES="overview cleanup documents activity settings" \
node --input-type=module <<'EOF'
import { chromium } from "@playwright/test";
const { PORT, OUT, ROUTES } = process.env;
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
const page = browser.contexts()[0].pages()[0];
page.on("pageerror", (error) => console.log("pageerror:", error.message));
page.on("console", (message) => message.type() === "error" && console.log(message.text()));
const home = page.url().split("#")[0];
for (const route of ROUTES.split(" "))
  for (const colorScheme of ["light", "dark"])
    for (const [width, height] of [[1100, 760], [720, 560]]) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height });
      await page.goto(`${home}#/${route}`);
      await page.reload();
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.waitForLoadState("networkidle");
      const lang = await page.evaluate(() => navigator.language);
      await page.screenshot({ path: `${OUT}/${lang}-${route}-${colorScheme}-${width}.png`, animations: "disabled" });
    }
await browser.close();
EOF
)
```

Open the images. Check:

- light and dark, 1100×760 and the 720×560 minimum;
- `fr` and `ja` (stop, launch again): nothing clipped, overlapping or left in English;
- the screen matches [the reference](../../../docs/design/screens/index.html) and [design.md](../../../docs/design.md);
- no error printed, no flash, jump or empty state while loading (screenshot during the load; the window is see-through).

## Stop

```sh
V="${TMPDIR:-/tmp}/pochimail-verify-$(printf %s "$PWD" | cksum | cut -d' ' -f1)"
pkill -f -- "--user-data-dir=$V/profile"
```

Delete `$V` when you no longer need the screenshots.

Stop Storybook, this copy only: `pkill -f "$PWD/packages/ui/.*storybook"`.

## Tests and checks

| Change | Run |
|---|---|
| Any, before a PR | `pnpm check` |
| One package | `pnpm --filter @pochimail/<name> test`, then `typecheck` and `lint` the same way |
| Imports or a new file | `pnpm arch`, `pnpm knip` |
| Documents | `pnpm quality` |
| Classification, signals, models | `pnpm eval` |
| Screens, IPC, main or preload | `pnpm --filter @pochimail/desktop e2e` (add a file name such as `smoke` to run part) |
| UI components | `pnpm --filter @pochimail/ui storybook`, stopped as below |
| Website | `pnpm --filter @pochimail/website build`, then `check` |

On a Mac, e2e runs in the background too; `POCHIMAIL_BACKGROUND=0` shows the windows.

Picture baselines are made on Linux only ([ADR 0017](../../../docs/adr/0017-electron-e2e-and-visual-tests.md)): on another system, read picture differences as expected and let CI judge.
