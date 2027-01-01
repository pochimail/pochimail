// Guards: an email opened in the wrong place, or a Message-ID, which its sender wrote, turned into another link.

import { describe, expect, it } from "vitest";
import { createEmailApps, type SystemMailApps } from "./open-email.ts";

const MAIL = "/System/Applications/Mail.app";
const WEBMAIL = "https://mail.yahoo.com/";

const system = (
  platform: NodeJS.Platform,
  { mailto, mid = "" }: { mailto?: string; mid?: string } = {},
) => {
  const opened: string[] = [];
  const apps: SystemMailApps = {
    platform,
    nameFor: () => mid,
    pathFor: async () => {
      if (mailto === undefined) throw new Error("no app");
      return mailto;
    },
    openExternal: async (url) => void opened.push(url),
  };
  return { opened, apps: createEmailApps(apps) };
};

describe("opening one email", () => {
  it("uses Apple Mail's message: link when Mail is the mail app", async () => {
    const { apps, opened } = system("darwin", { mailto: MAIL });
    expect(await apps.open({ messageId: "<a1@shop.example>", web: WEBMAIL })).toBe(true);
    expect(opened).toEqual(["message://%3Ca1%40shop.example%3E"]);
  });

  it.each(["linux", "win32"] as const)(
    "uses mid: where an app is registered, on %s",
    async (os) => {
      const { apps, opened } = system(os, { mid: "Thunderbird" });
      expect(await apps.hasMailApp()).toBe(true);
      await apps.open({ messageId: "<a1@shop.example>" });
      expect(opened).toEqual(["mid:a1@shop.example"]);
    },
  );

  it("falls back to webmail, then to nothing", async () => {
    const { apps, opened } = system("darwin", { mailto: "/Applications/Other.app" });
    expect(await apps.hasMailApp()).toBe(false);
    expect(await apps.open({ messageId: "<a1@shop.example>", web: WEBMAIL })).toBe(true);
    expect(await apps.open({ messageId: "<a1@shop.example>" })).toBe(false);
    expect(await apps.open({})).toBe(false);
    expect(opened).toEqual([WEBMAIL]);
  });

  it("encodes a hostile Message-ID whole, inside the mail link", async () => {
    const hostile = '<x"; rm -rf /?a=1#b%3E/../\\..@evil\n\ud800>';
    for (const os of [system("darwin", { mailto: MAIL }), system("linux", { mid: "Mail" })]) {
      await os.apps.open({ messageId: hostile });
      expect(os.opened[0]).toMatch(/^(message:\/\/%3C[\w.!~*'()%-]+%3E|mid:[\w.!~*'()%@-]+)$/u);
    }
    const { apps, opened } = system("linux", { mid: "Mail" });
    await apps.open({ messageId: "https://evil.example/" });
    expect(opened).toEqual(["mid:https%3A%2F%2Fevil.example%2F"]);
  });

  it("drops a Message-ID too long to hand on, and any page that is not a known webmail", async () => {
    const { apps, opened } = system("linux", { mid: "Mail" });
    const long = `<${"a".repeat(513)}@b>`;
    expect(await apps.open({ messageId: long, web: WEBMAIL })).toBe(true);
    for (const web of [
      "https://evil.example/",
      "http://mail.yahoo.com/",
      "https://mail.yahoo.com.evil.example/",
      "file:///etc/passwd",
      "message://%3Ca%3E",
    ])
      expect(await apps.open({ web })).toBe(false);
    expect(opened).toEqual([WEBMAIL]);
  });
});
