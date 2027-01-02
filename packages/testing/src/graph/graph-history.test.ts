// Guards: Outlook mail past the 5,000 a filtered delta stops at, and mail older than the date.

import { describe, expect, it } from "vitest";
import { makeIncomingMessage } from "../fixtures.ts";
import { walk } from "../provider-box.ts";
import { createGraphHarness } from "./graph-harness.ts";

const HELD = 6_000;
const IN_RANGE = 5_500;
const minute = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString();
const held = Array.from({ length: HELD }, (_, n) =>
  makeIncomingMessage(n + 1, { receivedAt: minute(n + 1) }),
);
const SINCE = minute(HELD - IN_RANGE + 1);
const idsOf = (messages: readonly { id: string }[]) => messages.map((m) => m.id).sort();

describe("reading a large Outlook folder from a date", () => {
  it("reads all of it from the date, then what arrives, then the older mail once", async () => {
    const { provider, server, deliver } = createGraphHarness();
    deliver(...held);

    const first = await walk(provider, provider.readingFrom(null, SINCE));
    expect(idsOf(first.messages)).toEqual(idsOf(held.slice(HELD - IN_RANGE)));

    deliver(makeIncomingMessage(HELD + 1, { receivedAt: minute(HELD + 1) }));
    const later = await walk(provider, first.cursor);
    expect(idsOf(later.messages)).toEqual([`msg-${HELD + 1}`]);

    const further = await walk(provider, provider.readingFrom(later.cursor, null));
    expect(idsOf(further.messages)).toEqual(idsOf(held.slice(0, HELD - IN_RANGE)));

    const filtered = server.requests().filter(({ url }) => url.searchParams.has("$filter"));
    expect(filtered).toEqual([]);
  }, 60_000);

  it("counts all of it, short depths first, folder totals standing in for everything", async () => {
    const { provider, deliver } = createGraphHarness();
    deliver(...held);
    const dates = [minute(HELD - 150), SINCE, null];
    const live = new AbortController().signal;
    let page: string | null = null;
    const pages = [];
    do {
      const counted = await provider.countSince(dates, page, live);
      if (!counted.ok) throw counted.error;
      pages.push(counted.value);
      page = counted.value.next;
    } while (page !== null);

    expect(pages[0]?.depths[2]).toEqual({ found: HELD, final: false });
    const settled = pages.findIndex((p) => p.depths[0]?.final);
    expect(pages[settled]?.depths[0]).toEqual({ found: 151, final: true });
    expect(settled).toBeLessThan(10);
    expect(pages.length).toBeGreaterThan(HELD / 100);
    expect(pages.at(-1)?.depths.map((d) => d.found)).toEqual([151, IN_RANGE, HELD]);
  }, 60_000);

  it("starts a folder over when Graph forgets the page it was reading back", async () => {
    const { provider, server, deliver } = createGraphHarness({ pageSize: 2 });
    const few = held.slice(0, 8);
    deliver(...few);
    const first = await walk(provider, provider.readingFrom(null, minute(7)));
    const begun = await walk(provider, provider.readingFrom(first.cursor, null), 1);

    server.failNext(410);
    const rest = await walk(provider, begun.cursor);

    expect(rest.failed).toBeUndefined();
    expect(new Set(idsOf([...begun.messages, ...rest.messages]))).toEqual(
      new Set(idsOf(few.slice(0, 6))),
    );
  });
});
