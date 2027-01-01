import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  type ConsoleMessage,
  type ElectronApplication,
  _electron as electron,
  type Page,
} from "@playwright/test";
import type { E2eSeam } from "#shared/e2e-seam.ts";
import { E2E_OUT_DIR } from "#shared/gallery-build.ts";

export type ColorScheme = "light" | "dark";

export interface AppOptions {
  readonly firstRun?: boolean;
  /** The demo badge is hidden unless asked for, so that pictures show the screen a release has. */
  readonly demoBadge?: boolean;
  readonly signedOut?: boolean;
  readonly scanPaceMs?: number;
  readonly documents?: number;
  readonly colorScheme?: ColorScheme;
  readonly locale?: "en-US" | "fr" | "ja";
  readonly size?: { readonly width: number; readonly height: number };
  readonly exactSize?: boolean;
  /** Both start as on a computer with no password manager: a new profile, or the one already there. */
  readonly storage?: "new" | "kept";
  readonly real?: { readonly seam: E2eSeam; readonly userData?: string };
}

export interface RunningApp {
  readonly app: ElectronApplication;
  readonly page: Page;
  readonly problems: readonly string[];
  open(route: string): Promise<void>;
  close(): Promise<void>;
}

const problemIn = (message: ConsoleMessage): string | undefined => {
  if (message.type() !== "error") return undefined;
  if (message.text().includes('"renderer-error"')) return `boundary: ${message.text()}`;
  if (message.text().includes("Content Security Policy")) return `csp: ${message.text()}`;
  return undefined;
};

export async function loggedProblems(page: Page): Promise<string[]> {
  const logged = (await page.consoleMessages()).flatMap((message) => problemIn(message) ?? []);
  const thrown = (await page.pageErrors()).map((error) => `uncaught: ${error.message}`);
  return [...logged, ...thrown];
}

const WINDOW = { width: 1100, height: 760 } as const;

export const appRoot = resolve(import.meta.dirname, "..");
const mainEntry = join(appRoot, E2E_OUT_DIR, "main", "index.js");

const BLOCKED = /^(ELECTRON_RENDERER_URL|ELECTRON_RUN_AS_NODE|NODE_OPTIONS|POCHIMAIL_)/;

const environment = (options: AppOptions): Record<string, string> => {
  const env: Record<string, string> = {
    TZ: "UTC",
    // POCHIMAIL_BACKGROUND=0 shows the window.
    POCHIMAIL_BACKGROUND: process.env.POCHIMAIL_BACKGROUND ?? "1",
  };
  if (options.real === undefined) env.POCHIMAIL_DEMO = "small";
  for (const [name, value] of Object.entries(process.env)) {
    if (value !== undefined && !BLOCKED.test(name) && name !== "TZ") env[name] = value;
  }
  if (options.real !== undefined) {
    env.POCHIMAIL_E2E_SEAM = JSON.stringify(options.real.seam);
    env.POCHIMAIL_GOOGLE_CLIENT_ID = "e2e-client";
  }
  if (options.firstRun === true) env.POCHIMAIL_DEMO_FIRST_RUN = "1";
  if (options.signedOut === true) env.POCHIMAIL_DEMO_SIGNED_OUT = "1";
  if (options.scanPaceMs !== undefined)
    env.POCHIMAIL_DEMO_SCAN_PACE_MS = String(options.scanPaceMs);
  if (options.documents !== undefined) env.POCHIMAIL_DEMO_DOCUMENTS = String(options.documents);
  return env;
};

// A constructed sheet: the content security policy refuses an added <style>.
const hideDemoBadge = async (page: Page): Promise<void> => {
  const hide = () => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('[data-slot="demo-badge"] { visibility: hidden; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  };
  await page.addInitScript(hide);
  await page.evaluate(hide);
};

export async function launchApp(options: AppOptions = {}): Promise<RunningApp> {
  const userData = options.real?.userData ?? mkdtempSync(join(tmpdir(), "pochimail-e2e-"));
  const { storage } = options;
  if (storage === undefined) {
    writeFileSync(join(userData, "storage-protection.json"), '{"mode":"unprotected"}');
    writeFileSync(join(userData, "db.key.plain"), "0".repeat(64));
  }
  const app = await electron.launch({
    args: [
      mainEntry,
      `--user-data-dir=${userData}`,
      `--lang=${options.locale ?? "en-US"}`,
      ...(process.platform === "linux" ? ["--no-sandbox", "--disable-gpu"] : []),
      ...(storage === undefined ? [] : ["--password-store=basic"]),
    ],
    env: environment(options),
  });
  const problems: string[] = [];
  const report = (problem: string) => {
    if (!problems.includes(problem)) problems.push(problem);
  };
  const watch = (window: Page) => {
    window.on("pageerror", (error) => report(`uncaught: ${error.message}`));
    window.on("console", (message) => {
      const problem = problemIn(message);
      if (problem !== undefined) report(problem);
    });
  };
  app.on("window", watch);
  const page = await app.firstWindow();
  watch(page);
  if (options.demoBadge !== true) await hideDemoBadge(page);
  for (const problem of await loggedProblems(page)) report(problem);
  const size = options.size ?? WINDOW;
  await app.evaluate(
    ({ BrowserWindow }, size) =>
      new Promise<void>((done) => {
        const [window] = BrowserWindow.getAllWindows();
        if (window === undefined) throw new Error("no window");
        window.setContentSize(size.width, size.height);
        if (window.isVisible()) done();
        // The app shows it on this event. A locked Mac never sends `show`.
        else window.once("ready-to-show", () => done());
      }),
    size,
  );
  if (options.exactSize === true)
    await page.waitForFunction(
      (want) => innerWidth === want.width && innerHeight === want.height,
      size,
    );
  await page.emulateMedia({ colorScheme: options.colorScheme ?? "light", reducedMotion: "reduce" });
  const base = page.url().split("#")[0] ?? page.url();
  return {
    app,
    page,
    problems,
    open: async (route) => {
      await page.goto(`${base}#${route}`);
      await page.reload();
    },
    close: async () => {
      try {
        await app.close();
      } finally {
        if (options.real?.userData === undefined)
          rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      }
    },
  };
}
