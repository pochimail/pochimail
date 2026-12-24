// Guards: a plan that keeps asking after mail is queued, or counts refused mail as moved.
import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "#shared/ipc/client.ts";
import { planRunner } from "./plan-runner.ts";

const fakeClient = (answers: readonly object[]) => {
  const applies: unknown[] = [];
  const queue = [...answers];
  const call = vi.fn(async (name: string, input: unknown) => {
    if (name === "review.senderMessages") return { messageIds: ["m1", "m2"], more: true };
    applies.push(input);
    return queue.shift();
  });
  return { client: { call } as unknown as RpcClient, applies };
};

const answer = (counts: object) => ({
  applied: 0,
  queued: 0,
  refused: 0,
  failed: 0,
  batchId: "batch_1",
  ...counts,
});

describe("planRunner", () => {
  it("drains a move until mail is queued, under one batch, and tallies what was left", async () => {
    const { client, applies } = fakeClient([
      answer({ applied: 2 }),
      answer({ queued: 1, refused: 1 }),
    ]);
    const moved: number[] = [];
    const runner = planRunner(client, "newsletter", (emails) => moved.push(emails));
    await runner.bulk("a1", "archive", []);
    expect(applies).toHaveLength(2);
    expect(moved).toEqual([2, 1]);
    expect(runner.tally).toMatchObject({ moved: 3, left: 1, stopped: true, batchIds: ["batch_1"] });
  });
});
