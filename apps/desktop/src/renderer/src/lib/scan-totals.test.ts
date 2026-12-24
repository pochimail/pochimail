// Guards: a progress bar that shows a percent while one account's size is unknown, or counts another account.
import { describe, expect, it } from "vitest";
import { scanTotals } from "./scan-totals.ts";

const job = (accountId: string, processed: number) => ({
  jobId: `job-${accountId}`,
  accountId,
  status: "running" as const,
  processed,
});
const seen = (accountId: string, processed: number, total: number | null) => ({
  event: { accountId, processed, total, phase: "fetching" as const },
  at: 0,
});

describe("scanTotals", () => {
  it("sums the chosen accounts and gives a percent only when every size is known", () => {
    const jobs = [job("a", 1), job("b", 5), job("c", 100)];
    expect(scanTotals(jobs, { a: seen("a", 10, 40) }, ["a", "b"])).toMatchObject({
      processed: 15,
      total: null,
      percent: 0,
    });
    expect(
      scanTotals(jobs, { a: seen("a", 10, 40), b: seen("b", 20, 80) }, ["a", "b"]),
    ).toMatchObject({ processed: 30, total: 120, percent: 25 });
  });
});
