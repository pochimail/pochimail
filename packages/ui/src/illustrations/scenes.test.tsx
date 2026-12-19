// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { ObjectIcon } from "@pochimail/ui/illustrations/object-icon";
import {
  ActivityScene,
  CleanupScene,
  DocumentsScene,
  NightScene,
  OverviewScene,
  SettingsScene,
  SetupScene,
} from "@pochimail/ui/illustrations/scenes";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const SCENES = {
  overview: OverviewScene,
  cleanup: CleanupScene,
  documents: DocumentsScene,
  activity: ActivityScene,
  setup: SetupScene,
  settings: SettingsScene,
  night: NightScene,
};
const drawn = Object.entries(SCENES).map(([u, Scene]) => ({
  u,
  html: renderToStaticMarkup(<Scene />),
}));
const gzip = (text: string) => gzipSync(text).length;

describe("scenes", () => {
  // Guards: a scene that grows past the ADR 0024 budget of 6 KB gzip.
  it.each(drawn)("$u stays within 6 KB gzip", ({ html }) => {
    expect(gzip(html)).toBeLessThanOrEqual(6 * 1024);
  });

  // Guards: illustration code growing past the 40 KB gzip budget for all of it.
  it("keeps all illustration code within 40 KB gzip", () => {
    const dir = new URL("./", import.meta.url);
    const code = readdirSync(dir)
      .filter((f) => /\.tsx?$/.test(f) && !/\.(test|stories)\.tsx$/.test(f))
      .map((f) => readFileSync(new URL(f, dir), "utf8"));
    expect(gzip(code.join(""))).toBeLessThanOrEqual(40 * 1024);
  });

  // Guards: a scene drawn in another world's colours.
  it.each(drawn)("$u paints with its own universe", ({ u, html }) => {
    expect(html).toMatch(new RegExp(`^<svg[^>]*data-u="${u}"`));
  });

  // Guards: a looping scene; the one-shot mail drop is the only motion and Reduced motion stills it.
  it("animates nothing but the mail drop", () => {
    const motion = drawn.flatMap(({ html }) => html.match(/animate-[\w-]+/g) ?? []);
    expect(motion).toEqual(["animate-mail-drop"]);
  });

  // Guards: two illustrations on one screen sharing a filter id, so one blurs with the other's filter.
  it("gives every instance its own ids", () => {
    const html = renderToStaticMarkup(
      <>
        <OverviewScene />
        <OverviewScene />
        <ObjectIcon u="cleanup" />
      </>,
    );
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });
});
