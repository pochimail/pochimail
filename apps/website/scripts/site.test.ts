import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LIMITED_USE } from "../src/policy/types.ts";
import { buildSite } from "./build.ts";
import { checkSite } from "./check.ts";

let dist = "";
beforeAll(async () => {
  dist = mkdtempSync(join(tmpdir(), "pochimail-website-"));
  await buildSite(dist);
}, 120_000);
afterAll(() => rmSync(dist, { recursive: true, force: true }));

const page = (name: string) => join(dist, name);
const edit = (name: string, change: (text: string) => string) => {
  const original = readFileSync(page(name), "utf8");
  writeFileSync(page(name), change(original));
  return () => writeFileSync(page(name), original);
};

describe("website", () => {
  // Guards: a broken build, or a moved page, reaching Pages: the URLs already given to Google (/pochimail/ and /pochimail/privacy/) and the fr/ja variants must exist.
  it("builds every page of every language and passes its own check", () => {
    expect(checkSite(dist)).toEqual([]);
    for (const name of [
      "index.html",
      "privacy/index.html",
      "fr/index.html",
      "fr/privacy/index.html",
      "ja/index.html",
      "ja/privacy/index.html",
    ])
      expect(readFileSync(page(name), "utf8"), name).toContain("<html lang=");
    expect(readFileSync(page("fr/privacy/index.html"), "utf8")).toContain('lang="fr"');
    expect(readFileSync(page("ja/index.html"), "utf8")).toContain('lang="ja"');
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
      '<img src="/pochimail/x.png" srcset="//cdn.example/x.png 2x" alt="">',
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

  // Guards: a link or asset that works at a domain root but breaks under /pochimail/, or a placeholder shown literally.
  it("fails on a link that leaves the base path, a missing target and an unfilled placeholder", () => {
    for (const [bad, message] of [
      ['<a href="/privacy/">x</a>', /leaves/],
      ['<a href="/pochimail/gone/">x</a>', /does not exist/],
      ['<img src="/pochimail/assets/missing.png" alt="">', /does not exist/],
      ["<p>{contactEmail}</p>", /unfilled placeholder/],
    ] as const) {
      const restore = edit("privacy/index.html", (t) => t.replace("</main>", `${bad}</main>`));
      expect(checkSite(dist).join("\n"), bad).toMatch(message);
      restore();
    }
  });

  // Guards: the theme being retyped in the website instead of coming from packages/ui.
  it("takes tokens and fonts from packages/ui", () => {
    const css = readFileSync(
      join(
        dist,
        readFileSync(page("index.html"), "utf8").match(
          /\/pochimail\/(assets\/styles-[^"]+\.css)/,
        )?.[1] ?? "missing",
      ),
      "utf8",
    );
    expect(css).toMatch(/--background:\s*#121315/);
    expect(css).toMatch(/Newsreader/);
  });
});
