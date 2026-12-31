import { Socket } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { presetFor, providerAt, resolvePreset } from "./presets.ts";

afterEach(() => vi.restoreAllMocks());

describe("IMAP presets", () => {
  it.each([
    ["icloud", "icloud.com", "me.com", "imap.mail.me.com", "app-password"],
    ["fastmail", "fastmail.com", "fastmail.fm", "imap.fastmail.com", "app-password"],
    ["yahoo", "yahoo.com", "ymail.com", "imap.mail.yahoo.com", "app-password"],
    ["gmx", "gmx.com", "gmx.co.uk", "imap.gmx.com", "password"],
    ["gmx", "gmx.net", "gmx.de", "imap.gmx.net", "password"],
  ])("fills in %s and its alias %s", (provider, typical, alias, host, auth) => {
    // Guards: a known address being sent to manual entry or to the wrong server.
    const expected = { provider, host, port: 993, security: "tls", auth };
    expect(resolvePreset(`someone@${typical}`)).toEqual(expected);
    expect(resolvePreset(`Some.One@${alias.toUpperCase()} `)).toEqual(expected);
  });

  it("gives a picked provider its server for any domain", () => {
    // Guards: a custom domain, hosted by a provider picked by name, being sent nowhere.
    expect(presetFor("icloud", "someone@example.com")?.host).toBe("imap.mail.me.com");
    expect(presetFor("gmx", "someone@gmx.de")?.host).toBe("imap.gmx.net");
    expect(presetFor("gmx", "someone@example.com")?.host).toBe("imap.gmx.com");
  });

  it("knows whose server it is", () => {
    expect(providerAt("imap.mail.me.com")).toBe("icloud");
    expect(providerAt("imap.gmx.net")).toBe("gmx");
    expect(providerAt("mail.example.com")).toBeNull();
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
