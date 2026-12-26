// Guards: an unsubscribe that did not happen being reported as done, or counted as emails left.
import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "#shared/ipc/client.ts";
import { planRunner } from "./plan-runner.ts";
import type { SectionRow } from "./section-plan.ts";

const row = {
  accountId: "a1",
  senderKey: "s1",
  messageId: "r1",
  confidence: "sure",
  canUnsubscribe: true,
  kept: false,
} as SectionRow;

describe("planRunner unsubscribe", () => {
  it.each(["failed", "queued", "refused"])("counts a %s sender apart", async (status) => {
    const call = vi.fn(async (name: string) => {
      if (name === "review.senderMessages") return { messageIds: [], more: false };
      return { applied: 0, queued: 0, refused: 0, failed: 0, batchId: "b", [status]: 1 };
    });
    const runner = planRunner({ call } as unknown as RpcClient, "newsletter", () => {});
    await runner.single(row, "unsubscribe");
    expect(runner.tally).toMatchObject({ unsubscribed: 0, notUnsubscribed: 1, left: 0 });
  });
});
