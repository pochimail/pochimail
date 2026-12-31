import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LIMITED_USE } from "../src/policy/types.ts";
import { buildSite } from "./build.ts";
import { checkSite } from "./check.ts";
import { buildRedirects } from "./redirects.ts";
import { latestRelease } from "./release.ts";

const installers = [
  ...readFileSync(
    join(import.meta.dirname, "../../desktop/packaging/release-assets.ts"),
    "utf8",
  ).matchAll(/Pochimail-[\w-]+\.(?:dmg|exe|AppImage|deb|rpm)/g),
].map(([name]) => name);
const hashOf = (name: string) => createHash("sha256").update(name).digest("hex");
const asked: string[] = [];
/* GitHub as the build sees it: "latest" redirects to the newest published release's file. */
const github = async (input: string | URL | Request) => {
  asked.push(String(input));
  return String(input).includes("/releases/latest/")
    ? new Response(null, {
        status: 302,
        headers: {
          location: "https://github.com/pochimail/pochimail/releases/download/v9.8.7/SHA256SUMS",
        },
      })
    : new Response(installers.map((name) => `${hashOf(name)}  ${name}\n`).join(""));
};

let dist = "";
let releasedDist = "";
beforeAll(async () => {
  dist = mkdtempSync(join(tmpdir(), "pochimail-website-"));
  releasedDist = mkdtempSync(join(tmpdir(), "pochimail-website-released-"));
  await buildSite(dist, async () => new Response("", { status: 404 }));
  await buildSite(releasedDist, github);
}, 120_000);
afterAll(() => {
  rmSync(dist, { recursive: true, force: true });
  rmSync(releasedDist, { recursive: true, force: true });
});

type Visitor = {
  readonly path?: string;
  readonly search?: string;
  readonly languages?: readonly string[];
  readonly referrer?: string;
  readonly userAgent?: string;
  readonly platform?: string;
  readonly touches?: number;
  readonly store?: Map<string, string> | "blocked";
  readonly systemDark?: boolean;
  readonly userAgentData?: {
    readonly getHighEntropyValues: (hints: string[]) => Promise<{ architecture?: string }>;
  };
};

/* Runs the script a page runs before painting, as that visitor's browser would. */
const visit = (file: string, visitor: Visitor = {}) => {
  const script = readFileSync(join(dist, file), "utf8").match(/<script>([\s\S]*?)<\/script>/)?.[1];
  const store = visitor.store ?? new Map<string, string>();
  const replace = vi.fn();
  const dataset: Record<string, string> = {};
  let dark = false;
  let onClick: (event: unknown) => void = () => undefined;
  runInNewContext(script ?? "throw new Error('no inline script')", {
    URLSearchParams,
    matchMedia: () => ({
      matches: visitor.systemDark ?? false,
      addEventListener: () => undefined,
    }),
    document: {
      referrer: visitor.referrer ?? "",
      documentElement: {
        dataset,
        classList: { toggle: (_: string, on: boolean) => (dark = on) },
      },
      querySelectorAll: () => [],
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        if (type === "click") onClick = listener;
      },
    },
    navigator: {
      languages: visitor.languages ?? ["en-US"],
      userAgent: visitor.userAgent ?? "",
      platform: visitor.platform ?? "MacIntel",
      maxTouchPoints: visitor.touches ?? 0,
      userAgentData: visitor.userAgentData,
    },
    location: {
      origin: "https://pochimail.github.io",
      pathname: visitor.path ?? "/",
      search: visitor.search ?? "",
      hash: "",
      replace,
    },
    window: {
      get localStorage() {
        if (store === "blocked") throw new Error("SecurityError");
        return {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
        };
      },
    },
  });
  /* A click on the theme control: only the control answers to its own selector. */
  const cycleTheme = () =>
    onClick({
      target: { closest: (selector: string) => (selector === "[data-theme-cycle]" ? {} : null) },
    });
  return {
    to: replace.mock.calls[0]?.[0] as string | undefined,
    os: dataset.os,
    arch: () => dataset.arch,
    dark: () => dark,
    cycleTheme,
  };
};

const page = (name: string) => join(dist, name);
const edit = (name: string, change: (text: string) => string) => {
  const original = readFileSync(page(name), "utf8");
  writeFileSync(page(name), change(original));
  return () => writeFileSync(page(name), original);
};

describe("website", () => {
  // Guards: a broken build, or a moved page, reaching Pages: the URLs given to Google (/ and /privacy/), the 404 page and the fr/ja variants must exist.
  it("builds every page of every language and passes its own check", () => {
    expect(checkSite(dist)).toEqual([]);
    for (const name of [
      "index.html",
      "privacy/index.html",
      "fr/index.html",
      "fr/privacy/index.html",
      "ja/index.html",
      "ja/privacy/index.html",
      "404.html",
      "fr/404.html",
      "ja/404.html",
    ])
      expect(readFileSync(page(name), "utf8"), name).toContain("<html lang=");
    expect(readFileSync(page("fr/privacy/index.html"), "utf8")).toContain('lang="fr"');
    expect(readFileSync(page("ja/index.html"), "utf8")).toContain('lang="ja"');
  });

  // Guards: Google withdrawing its ownership check because the build dropped or rewrote the file.
  it("serves Google's verification file byte for byte", () => {
    expect(readFileSync(page("googlec6c017a2e7a2b8d5.html"), "utf8")).toBe(
      "google-site-verification: googlec6c017a2e7a2b8d5.html",
    );
  });

  // Guards: an address already given out under /pochimail/ stopping short of its new page, or losing Google's verification file.
  it("leaves a redirect at every old address", () => {
    const old = mkdtempSync(join(tmpdir(), "pochimail-website-old-"));
    buildRedirects(old);
    for (const [file, path] of [
      ["index.html", "/"],
      ["privacy/index.html", "/privacy/"],
      ["fr/index.html", "/fr/"],
      ["fr/privacy/index.html", "/fr/privacy/"],
      ["ja/index.html", "/ja/"],
      ["ja/privacy/index.html", "/ja/privacy/"],
      ["404.html", "/"],
    ] as const) {
      const text = readFileSync(join(old, file), "utf8");
      expect(text, file).toContain(`content="0; url=https://pochimail.github.io${path}"`);
      expect(text, file).toContain('<meta name="referrer" content="no-referrer">');
      expect(existsSync(page(join(path.slice(1), "index.html"))), path).toBe(true);
    }
    expect(readFileSync(join(old, "googlec6c017a2e7a2b8d5.html"), "utf8")).toBe(
      "google-site-verification: googlec6c017a2e7a2b8d5.html",
    );
    rmSync(old, { recursive: true, force: true });
  });

  // Guards: a policy that loses the Limited Use sentence, a scope, the contact address or its date, which Google's review reads (in any language).
  it("keeps the Limited Use sentence, the scopes, the contact address and the date in every policy", () => {
    for (const locale of ["privacy", "fr/privacy", "ja/privacy"]) {
      const file = `${locale}/index.html`;
      const text = readFileSync(page(file), "utf8");
      expect(text.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'")).toContain(LIMITED_USE);
      for (const [label, change] of [
        ["Limited Use", (t: string) => t.replace("Limited Use requirements", "usage guidelines")],
        ["scope", (t: string) => t.replaceAll("gmail.send", "gmail.compose")],
        ["contact", (t: string) => t.replaceAll("mailto:", "contact:")],
        ["date", (t: string) => t.replace("<time", "<span")],
      ] as const) {
        const restore = edit(file, change);
        expect(checkSite(dist).join("\n"), `${file} ${label}`).toMatch(/privacy \(/);
        restore();
      }
    }
  });

  // Guards: an analytics script, a hosted font, a remote image or a tracker link slipping onto a page.
  it("fails on any external script, stylesheet, font or image, and allows github.com links", () => {
    for (const bad of [
      '<script src="https://cdn.example/a.js"></script>',
      '<link rel="stylesheet" href="https://fonts.example/css">',
      '<img src="https://images.example/a.png" alt="">',
      '<img src="/x.png" srcset="//cdn.example/x.png 2x" alt="">',
    ]) {
      const restore = edit("index.html", (t) => t.replace("</head>", `${bad}</head>`));
      expect(checkSite(dist).join("\n"), bad).toMatch(/external resource/);
      restore();
    }
    const restore = edit("index.html", (t) =>
      t.replace("</main>", '<a href="https://tracker.example/">x</a></main>'),
    );
    expect(checkSite(dist).join("\n")).toMatch(/host the site does not allow/);
    restore();
  });

  // Guards: a link or asset that answers "not found", or a placeholder shown literally.
  it("fails on a missing target and an unfilled placeholder", () => {
    for (const [bad, message] of [
      ['<a href="/gone/">x</a>', /does not exist/],
      ['<img src="/assets/missing.png" alt="">', /does not exist/],
      ["<p>{contactEmail}</p>", /unfilled placeholder/],
    ] as const) {
      const restore = edit("privacy/index.html", (t) => t.replace("</main>", `${bad}</main>`));
      expect(checkSite(dist).join("\n"), bad).toMatch(message);
      restore();
    }
  });

  // Guards: a download link that answers "not found", or no explanation, when the release can't be read.
  it("opens the releases page and says so when there is no release to read", () => {
    for (const home of ["index.html", "fr/index.html", "ja/index.html"]) {
      const html = readFileSync(page(home), "utf8");
      const links = [...html.matchAll(/href="([^"]*\/releases[^"]*)"/g)].map((link) => link[1]);
      expect(links, home).toEqual([
        ...Array(12).fill("https://github.com/pochimail/pochimail/releases/latest"),
        "https://github.com/pochimail/pochimail/releases",
      ]);
      expect(html, home).toContain('class="unavailable"');
      expect(html, home).not.toContain("<dl>");
    }
  });

  // Guards: a draft or a prerelease being offered, or a file from another release than its checksum: ask GitHub's "latest", which skips both, and link the version it names.
  it("asks for the latest published release and links that version's files", () => {
    expect(installers).toHaveLength(6);
    const releases = "https://github.com/pochimail/pochimail/releases";
    expect(asked[0]).toBe(`${releases}/latest/download/SHA256SUMS`);
    for (const home of ["index.html", "fr/index.html", "ja/index.html"]) {
      const html = readFileSync(join(releasedDist, home), "utf8");
      const links = [...html.matchAll(/href="([^"]*\/releases\/[^"]*)"/g)].map((link) => link[1]);
      expect(new Set(links), home).toEqual(
        new Set([...installers, "SHA256SUMS"].map((file) => `${releases}/download/v9.8.7/${file}`)),
      );
      expect(html, home).not.toContain('class="unavailable"');
    }
    expect(checkSite(releasedDist)).toEqual([]);
  });

  // Guards: a release built into the page without a trustworthy version, or with an installer nobody can check.
  it("reads no release without a location in the repository or with an installer unlisted", async () => {
    const repository = "https://github.com/pochimail/pochimail";
    const redirect = (location?: string) =>
      new Response(null, { status: 302, headers: location ? { location } : {} });
    const elsewhere = "https://example.test/releases/download/v9.8.7/SHA256SUMS";
    const sums = `${repository}/releases/download/v9.8.7/SHA256SUMS`;
    const read = (...answers: Response[]) =>
      latestRelease(repository, installers, async () => answers.shift() ?? Response.error());
    const listed = (names: readonly string[]) =>
      new Response(names.map((name) => `${hashOf(name)}  ${name}\n`).join(""));

    expect(await read(redirect(), listed(installers))).toBeUndefined();
    expect(await read(redirect(elsewhere), listed(installers))).toBeUndefined();
    expect(await read(redirect(sums), listed(installers.slice(1)))).toBeUndefined();
    expect((await read(redirect(sums), listed(installers)))?.version).toBe("9.8.7");
  });

  // Guards: a checksum on the page that differs from the release's file, or sits beside another file's name.
  it("shows each installer's checksum from the release, without JavaScript", () => {
    for (const home of ["index.html", "fr/index.html", "ja/index.html"]) {
      const html = readFileSync(join(releasedDist, home), "utf8");
      for (const name of installers)
        expect(html, `${home} ${name}`).toContain(
          `<dt>${name}</dt><dd><code>${hashOf(name)}</code></dd>`,
        );
      expect(html, home).toContain("9.8.7");
    }
  });

  // Guards: a language picked in the switcher being undone by the redirect to the browser's language, or no redirect at all.
  it("sends a first visit to the browser's language and never overrides a picked one", () => {
    const french = { languages: ["fr-CA", "en"] };
    const privacy = { ...french, path: "/privacy/" };
    expect(visit("privacy/index.html", privacy).to).toBe("/fr/privacy/");
    expect(visit("index.html", { languages: ["de-DE"] }).to).toBeUndefined();
    expect(visit("fr/index.html", { languages: ["ja"] }).to).toBeUndefined();

    const store = new Map<string, string>();
    expect(visit("index.html", { ...french, store, search: "?lang=en" }).to).toBeUndefined();
    expect(visit("privacy/index.html", { ...privacy, store }).to).toBeUndefined();
    visit("ja/index.html", { store, search: "?lang=ja" });
    expect(visit("index.html", { store }).to).toBe("/ja/");

    const inside = { ...french, referrer: "https://pochimail.github.io/" };
    expect(visit("index.html", { ...inside, store: "blocked" }).to).toBeUndefined();
    expect(visit("index.html", { ...french, store: "blocked" }).to).toBe("/fr/");
    expect(visit("404.html", { path: "/ja/gone" }).to).toBe("/ja/404.html");
  });

  // Guards: a Windows visitor getting the macOS button, or a phone being offered an installer.
  it("tells the visitor's system apart", () => {
    const iPhone = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile/15E148";
    const android = "Mozilla/5.0 (Linux; Android 16) Mobile";
    for (const [visitor, os] of [
      [{ platform: "MacIntel" }, "mac"],
      [{ platform: "Win32" }, "windows"],
      [{ platform: "Linux x86_64" }, "linux"],
      [{ platform: "FreeBSD amd64" }, undefined],
      [{ platform: "iPhone", userAgent: iPhone }, "phone"],
      [{ platform: "Linux armv8l", userAgent: android }, "phone"],
      [{ platform: "MacIntel", touches: 5 }, "phone"],
    ] as const)
      expect(visit("index.html", visitor).os, visitor.platform).toBe(os);
  });

  // Guards: an Intel Mac being offered the Apple silicon build when its browser says which chip it has, or any other Mac losing that build.
  it("offers the Intel build only to a Mac whose browser says it is one", async () => {
    /* Made when asked, so a refusal is never a rejection nobody has caught yet. */
    const chip = (answer: () => Promise<{ architecture?: string }>) => ({
      getHighEntropyValues: vi.fn(answer),
    });
    const intel = chip(async () => ({ architecture: "x86" }));
    for (const [name, userAgentData, arch] of [
      ["x86", intel, "x64"],
      ["arm", chip(async () => ({ architecture: "arm" })), undefined],
      ["not said", chip(async () => ({})), undefined],
      ["refused", chip(() => Promise.reject(new Error("NotAllowedError"))), undefined],
      ["no userAgentData", undefined, undefined],
    ] as const) {
      const mac = visit("index.html", userAgentData ? { userAgentData } : {});
      await new Promise((settled) => setTimeout(settled));
      expect(mac.arch(), name).toBe(arch);
    }
    expect(intel.getHighEntropyValues).toHaveBeenCalledWith(["architecture"]);
  });

  // Guards: the theme button skipping or repeating a choice, a picked theme being forgotten on the next page, or "system" not following the system.
  it("cycles system, light and dark, remembers the choice and follows the system", () => {
    const store = new Map<string, string>();
    const chosen = () => store.get("pochimail.theme") ?? "system";
    const first = visit("index.html", { store, systemDark: true });
    expect([chosen(), first.dark()]).toEqual(["system", true]);
    for (const [theme, dark] of [
      ["light", false],
      ["dark", true],
      ["system", true],
      ["light", false],
    ] as const) {
      first.cycleTheme();
      expect([chosen(), first.dark()]).toEqual([theme, dark]);
    }
    const next = visit("privacy/index.html", { store, systemDark: true });
    expect(next.dark()).toBe(false);
    next.cycleTheme();
    expect([chosen(), next.dark()]).toEqual(["dark", true]);
    expect(visit("index.html", { store: "blocked" }).dark()).toBe(false);
  });

  // Guards: the theme being retyped in the website instead of coming from packages/ui.
  it("takes tokens and fonts from packages/ui", () => {
    const css = readFileSync(
      join(
        dist,
        readFileSync(page("index.html"), "utf8").match(/"\/(assets\/styles-[^"]+\.css)/)?.[1] ??
          "missing",
      ),
      "utf8",
    );
    expect(css).toMatch(/--background:\s*#121315/);
    expect(css).toMatch(/Newsreader/);
  });
});
