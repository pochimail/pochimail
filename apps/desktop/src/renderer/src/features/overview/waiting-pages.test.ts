import { describe, expect, it } from "vitest";
import {
  type FetchWaiting,
  firstStreams,
  nextWaitingPage,
  type WaitingSender,
} from "./waiting-pages.ts";

const sender = (accountId: string, day: number): WaitingSender => ({
  accountId,
  senderKey: `d:${accountId}-${day}.example`,
  domain: `${accountId}-${day}.example`,
  emails: 1,
  firstAt: `2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`,
  lastAt: `2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`,
  messageId: `m${day}`,
});

describe("Waiting on you pages", () => {
  // Guards: a page that is oldest first only within one account, so a newer sender shows before an older one loaded later.
  it("keeps every page oldest first across accounts, fetching each account's next page only when needed", async () => {
    const lists: Record<string, WaitingSender[]> = {
      a1: [1, 4, 5, 9].map((day) => sender("a1", day)),
      a2: [2, 3, 7, 8].map((day) => sender("a2", day)),
    };
    const asked: string[] = [];
    const fetch: FetchWaiting = async ({ accountId, cursor }) => {
      asked.push(`${accountId}@${cursor ?? 0}`);
      const offset = Number(cursor ?? 0);
      const list = lists[accountId] ?? [];
      return {
        asOf: "2026-12-01T00:00:00.000Z",
        items: list.slice(offset, offset + 2),
        nextCursor: offset + 2 < list.length ? String(offset + 2) : null,
      };
    };
    const first = await nextWaitingPage(firstStreams(["a1", "a2"], ["personal"]), fetch, 3);
    expect(first.rows.map((row) => row.firstAt.slice(8, 10))).toEqual(["01", "02", "03"]);
    expect(asked).toEqual(["a1@0", "a2@0", "a2@2"]);
    const second = await nextWaitingPage(first.next ?? [], fetch, 5);
    expect(second.rows.map((row) => row.firstAt.slice(8, 10))).toEqual([
      "04",
      "05",
      "07",
      "08",
      "09",
    ]);
    expect(second.next).toBeNull();
  });
});
