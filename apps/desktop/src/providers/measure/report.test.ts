// Guards: a measure run printing anything about the mail, or a figure that is not the provider's.
import { createCancelSource } from "@pochimail/kernel/common";
import { createInMemoryHistory } from "@pochimail/mailbox/testing/in-memory-history";
import { makeIncoming } from "@pochimail/mailbox/testing/mailbox-repository-contract";
import { expect, it } from "vitest";
import { report } from "#providers/measure/report.ts";

it("prints the counts and the pace, and nothing from the mail", async () => {
  const history = createInMemoryHistory();
  history.deliver(
    ...["2026-12-20", "2026-12-10", "2025-01-01"].map((day, n) =>
      makeIncoming(n + 1, { receivedAt: `${day}T08:00:00.000Z` }),
    ),
  );
  const lines: string[] = [];
  const done = await report(
    { provider: history.provider, requests: () => 0, throttled: () => [429] },
    {
      say: (line) => lines.push(line),
      now: () => new Date("2026-12-31T00:00:00.000Z"),
      sleep: async () => {},
      signal: createCancelSource().signal,
    },
  );

  expect(done).toBe(true);
  const printed = lines.join("\n");
  expect(printed).toContain("count 1 month: 2 ");
  expect(printed).toContain("count everything: 3 ");
  expect(printed).toContain("last month, whole: read 2, counted 2");
  expect(printed).toContain("throttled replies: 1 (status 429)");
  expect(printed).not.toMatch(/msg-|@example|Subject|Snippet/);
});
