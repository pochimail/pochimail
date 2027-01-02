// Guards: a read that runs past a provider's published limits: units in a minute, requests in ten
// minutes, or requests at one time.

import { describe, expect, it } from "vitest";
import { createGmailHarness } from "./gmail/gmail-harness.ts";
import { createGraphHarness } from "./graph/graph-harness.ts";
import { live } from "./imap/imap-harness.ts";
import { mailbox, walk } from "./provider-box.ts";

describe("pacing", () => {
  it("reads three minutes' worth of Gmail without one request refused for the allowance", async () => {
    const h = createGmailHarness();
    h.deliver(...mailbox(900));
    const read = await walk(h.provider);
    expect(read.messages).toHaveLength(900);
    // Gmail publishes no number of parallel requests, so those are refused and asked again.
    expect(h.quota.refused().overAtOnce).toBeGreaterThan(0);
    expect(h.quota.refused().overLimit).toBe(0);
  }, 30_000);

  it("stays inside Outlook's ten minutes and four at a time across operations", async () => {
    const h = createGraphHarness();
    const ids = mailbox(4_000).map((message) => message.id);
    h.deliver(...mailbox(4_000));
    const gone = await Promise.all([0, 1, 2].map(() => h.provider.missingIds?.(ids, live())));
    expect(gone.map((result) => result?.ok)).toEqual([true, true, true]);
    expect(h.quota.refused()).toEqual({ overLimit: 0, overAtOnce: 0 });
  }, 60_000);
});
