import { describe, expect, it, vi } from "vitest";
import {
  createOneClickUnsubscribe,
  type OneClickHeaders,
  type OneClickPost,
} from "./one-click-unsubscribe.ts";

const onePost = "List-Unsubscribe-Post: List-Unsubscribe=One-Click";
const headers = (url: string, p: string | null = onePost): OneClickHeaders => ({
  listUnsubscribe: `<mailto:u@example.com>, <${url}>`,
  listUnsubscribePost: p ?? undefined,
});
const setup = (options: { status?: number; addresses?: string[] } = {}) => {
  const post = vi.fn<OneClickPost>(async () => ({ status: options.status ?? 200 }));
  const resolve = vi.fn(async () => options.addresses ?? ["93.184.216.34"]);
  const send = createOneClickUnsubscribe({ post, resolve });
  return { post, resolve, send };
};

describe("one-click unsubscribe path", () => {
  // Guards: a POST to anything but the exact https URL of the header, or a second DNS answer (rebinding) choosing where it connects.
  it("posts List-Unsubscribe=One-Click to the exact https URL, at the one address it checked", async () => {
    const { post, resolve, send } = setup();
    expect((await send(headers("https://news.example.com/u?t=1"))).ok).toBe(true);
    expect(resolve).toHaveBeenCalledOnce();
    expect(post).toHaveBeenCalledWith(
      new URL("https://news.example.com/u?t=1"),
      "93.184.216.34",
      "List-Unsubscribe=One-Click",
      expect.any(AbortSignal),
    );
  });

  // Guards: sending without List-Unsubscribe-Post, or over http.
  it("refuses a message without List-Unsubscribe-Post and an http URL", async () => {
    const { post, send } = setup();
    expect(await send(headers("https://a.example.com/u", null))).toEqual({
      ok: false,
      error: "no-one-click",
    });
    expect((await send(headers("http://a.example.com/u"))).ok).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  // Guards: reaching the user's own network: IP literals, localhost, private DNS answers.
  it("refuses IP literals, localhost and hosts that resolve to private addresses", async () => {
    const { post, send } = setup({ addresses: ["10.0.0.5"] });
    for (const url of [
      "https://127.0.0.1/u",
      "https://[::1]/u",
      "https://localhost/u",
      "https://192.168.1.1/u",
      "https://printer.local/u",
      "https://news.example.com/u",
    ])
      expect(await send(headers(url))).toEqual({ ok: false, error: "blocked-address" });
    expect(post).not.toHaveBeenCalled();
  });

  // Guards: a DNS answer in a special-purpose range that is not public slipping through.
  it("refuses every non-public range a name can resolve to", async () => {
    for (const address of [
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
      "198.18.0.1",
      "192.0.0.8",
      "203.0.113.5",
      "255.255.255.255",
      "64:ff9b::a00:1",
      "2002:a00:1::1",
      "fe80::1",
      "fd00::1",
    ]) {
      const { post, send } = setup({ addresses: ["93.184.216.34", address] });
      expect(await send(headers("https://x.example.com/u"))).toEqual({
        ok: false,
        error: "blocked-address",
      });
      expect(post).not.toHaveBeenCalled();
    }
  });

  // Guards: following a redirect off the header's URL.
  it("refuses a redirect", async () => {
    expect(await setup({ status: 302 }).send(headers("https://a.example.com/u"))).toEqual({
      ok: false,
      error: "redirected",
    });
  });

  // Guards: a refusing sender counted as unsubscribed.
  it("does not count an error status as sent", async () => {
    expect(await setup({ status: 500 }).send(headers("https://a.example.com/u"))).toEqual({
      ok: false,
      error: "rejected",
    });
  });
});
