import { describe, expect, it, vi } from "vitest";
import {
  createOneClickUnsubscribe,
  type OneClickFetch,
  type OneClickHeaders,
} from "./one-click-unsubscribe.ts";

const post = "List-Unsubscribe-Post: List-Unsubscribe=One-Click";
const headers = (url: string, p: string | null = post): OneClickHeaders => ({
  listUnsubscribe: `<mailto:u@example.com>, <${url}>`,
  listUnsubscribePost: p ?? undefined,
});
const setup = (options: { status?: number; addresses?: string[]; fail?: Error } = {}) => {
  const fetch = vi.fn<OneClickFetch>(async () => {
    if (options.fail) throw options.fail;
    return { status: options.status ?? 200 };
  });
  const send = createOneClickUnsubscribe({
    fetch,
    resolve: async () => options.addresses ?? ["93.184.216.34"],
  });
  return { fetch, send };
};

describe("one-click unsubscribe path", () => {
  // Guards: a POST to anything but the exact https URL of the header, with the one-click body, no cookies and no redirect.
  it("posts List-Unsubscribe=One-Click to the exact https URL with no cookies, referrer or redirect", async () => {
    const { fetch, send } = setup();
    expect((await send(headers("https://news.example.com/u?t=1"))).ok).toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      "https://news.example.com/u?t=1",
      expect.objectContaining({
        method: "POST",
        body: "List-Unsubscribe=One-Click",
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }),
    );
  });

  // Guards: sending without List-Unsubscribe-Post, or over http.
  it("refuses a message without List-Unsubscribe-Post and an http URL", async () => {
    const { fetch, send } = setup();
    expect(await send(headers("https://a.example.com/u", null))).toEqual({
      ok: false,
      error: "no-one-click",
    });
    expect((await send(headers("http://a.example.com/u"))).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  // Guards: reaching the user's own network: IP literals, localhost, private DNS answers.
  it("refuses IP literals, localhost and hosts that resolve to private addresses", async () => {
    const { fetch, send } = setup({ addresses: ["10.0.0.5"] });
    for (const url of [
      "https://127.0.0.1/u",
      "https://[::1]/u",
      "https://localhost/u",
      "https://192.168.1.1/u",
      "https://printer.local/u",
      "https://news.example.com/u",
    ])
      expect(await send(headers(url))).toEqual({ ok: false, error: "blocked-address" });
    const mapped = setup({ addresses: ["::ffff:127.0.0.1"] });
    expect((await mapped.send(headers("https://x.example.com/u"))).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  // Guards: following a redirect off the header's URL.
  it("refuses a redirect, however the transport reports it", async () => {
    expect(await setup({ status: 302 }).send(headers("https://a.example.com/u"))).toEqual({
      ok: false,
      error: "redirected",
    });
    const thrown = new TypeError("fetch failed", { cause: new Error("unexpected redirect") });
    expect(await setup({ fail: thrown }).send(headers("https://a.example.com/u"))).toEqual({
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
