import { Socket } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolvePreset } from "./presets.ts";

afterEach(() => vi.restoreAllMocks());

describe("IMAP presets", () => {
  it.each([
    ["icloud.com", "me.com", "imap.mail.me.com", "app-password"],
    ["fastmail.com", "fastmail.fm", "imap.fastmail.com", "app-password"],
    ["yahoo.com", "ymail.com", "imap.mail.yahoo.com", "app-password"],
    ["gmx.com", "gmx.co.uk", "imap.gmx.com", "password"],
    ["gmx.net", "gmx.de", "imap.gmx.net", "password"],
  ])("fills in %s and its alias %s", (typical, alias, host, auth) => {
    // Guards: a known address being sent to manual entry or to the wrong server.
    const expected = { host, port: 993, security: "tls", auth };
    expect(resolvePreset(`someone@${typical}`)).toEqual(expected);
    expect(resolvePreset(`Some.One@${alias.toUpperCase()} `)).toEqual(expected);
  });

  it("leaves an unknown domain to manual entry without going online", () => {
    // Guards: a typed domain being looked up somewhere, which tells a third party who the user is.
    const connect = vi.spyOn(Socket.prototype, "connect");
    const fetch = vi.spyOn(globalThis, "fetch");
    for (const address of [
      "someone@example.com",
      "someone@sub.icloud.com",
      "icloud.com",
      "@me.com",
    ])
      expect(resolvePreset(address)).toBeNull();
    expect(connect).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
