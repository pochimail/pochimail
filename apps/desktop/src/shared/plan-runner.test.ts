// Guards: a plan that moves mail it should not, keeps asking after it must stop, or miscounts what it did.
import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "#shared/ipc/client.ts";
import { planRunner, type SectionRow } from "./plan-runner.ts";

interface Script {
  readonly answers?: readonly object[];
  readonly messages?: readonly { messageIds: string[]; more: boolean }[];
  readonly pages?: readonly { items: SectionRow[]; nextCursor: string | null }[];
}

const fakeClient = (script: Script = {}) => {
  const calls: { name: string; input: Record<string, unknown> }[] = [];
  const answers = [...(script.answers ?? [])];
  const messages = [...(script.messages ?? [])];
  const pages = [...(script.pages ?? [])];
  const call = vi.fn(async (name: string, input: Record<string, unknown>) => {
    calls.push({ name, input });
    if (name === "cleanup.keep") return { kept: 1 };
    if (name === "review.senders") return pages.shift() ?? { items: [], nextCursor: null };
    if (name === "review.senderMessages")
      return messages.shift() ?? { messageIds: ["m1", "m2"], more: true };
    return answers.shift() ?? answer({});
  });
  const of = (wanted: string) =>
    calls.filter(({ name }) => name === wanted).map((each) => each.input);
  return { client: { call } as unknown as RpcClient, calls, of };
};

const answer = (counts: object) => ({
  applied: 0,
  queued: 0,
  refused: 0,
  failed: 0,
  batchId: "batch_1",
  ...counts,
});

const row = (over: Partial<SectionRow> = {}) =>
  ({
    accountId: "a1",
    senderKey: "s1",
    messageId: "r1",
    confidence: "sure",
    canUnsubscribe: true,
    kept: false,
    ...over,
  }) as SectionRow;

const runnerOn = (script?: Script) => {
  const fake = fakeClient(script);
  const moved: number[] = [];
  const runner = planRunner(fake.client, "newsletter", (emails) => moved.push(emails));
  return { ...fake, moved, runner };
};

describe("planRunner", () => {
  it("drains a move until mail is queued, under one batch, and tallies what was left", async () => {
    const { runner, of, moved } = runnerOn({
      answers: [answer({ applied: 2 }), answer({ queued: 1, refused: 1, failed: 1 })],
    });
    await runner.bulk("a1", "archive", []);
    expect(of("cleanup.apply")).toHaveLength(2);
    expect(moved).toEqual([2, 1]);
    expect(runner.tally).toMatchObject({
      moved: 2,
      waiting: 1,
      left: 2,
      stopped: true,
      batchIds: ["batch_1"],
    });
  });

  it("stops when nothing was applied, though more is waiting", async () => {
    const { runner, of } = runnerOn({ answers: [answer({ applied: 0 })] });
    await runner.bulk("a1", "archive", []);
    expect(of("cleanup.apply")).toHaveLength(1);
    expect(runner.tally.batchIds).toEqual([]);
  });

  it("stops at the last batch, and applies nothing when there is no message", async () => {
    const last = runnerOn({
      messages: [{ messageIds: ["m1"], more: false }],
      answers: [answer({ applied: 1 })],
    });
    await last.runner.bulk("a1", "trash", []);
    expect(last.of("cleanup.apply")).toMatchObject([{ kind: "trash", messageIds: ["m1"] }]);
    expect(last.of("review.senderMessages")).toHaveLength(1);

    const none = runnerOn({ messages: [{ messageIds: [], more: true }] });
    await none.runner.bulk("a1", "archive", []);
    expect(none.of("cleanup.apply")).toEqual([]);
  });

  it("does nothing for a section kept as a whole", async () => {
    const { runner, calls } = runnerOn();
    await runner.bulk("a1", "keep", []);
    expect(calls).toEqual([]);
  });

  it("unsubscribes across pages, leaving out excepted, kept and unsupported senders", async () => {
    const { runner, of, moved } = runnerOn({
      pages: [
        { items: [row(), row({ senderKey: "out", messageId: "r2" })], nextCursor: "next" },
        {
          items: [
            row({ senderKey: "s3", messageId: "r3", kept: true }),
            row({ senderKey: "s4", messageId: "r4", canUnsubscribe: false }),
            row({ senderKey: "s5", messageId: "r5" }),
          ],
          nextCursor: null,
        },
      ],
      messages: [{ messageIds: [], more: false }],
      answers: [answer({ applied: 2 })],
    });
    await runner.bulk("a1", "unsubscribe", ["out"]);
    expect(of("review.senders").map((input) => input.cursor)).toEqual([undefined, "next"]);
    expect(of("cleanup.apply")).toMatchObject([
      { kind: "unsubscribe", messageIds: ["r1"] },
      { kind: "unsubscribe", messageIds: ["r5"] },
    ]);
    expect(runner.tally).toMatchObject({ unsubscribed: 2, moved: 0, batchIds: [] });
    expect(moved).toEqual([]);
  });

  it("unsubscribes one sender, then archives it", async () => {
    const { runner, of } = runnerOn({
      messages: [{ messageIds: ["m1"], more: false }],
      answers: [answer({ applied: 1 }), answer({ applied: 1 })],
    });
    await runner.single(row(), "unsubscribe");
    expect(of("cleanup.apply").map((input) => input.kind)).toEqual(["unsubscribe", "archive"]);
    expect(of("review.senderMessages")).toMatchObject([{ actionableOnly: true }]);
    expect(runner.tally.done).toEqual(["a1|s1"]);
  });

  it("skips the unsubscribe call for a sender that cannot be unsubscribed", async () => {
    const { runner, of } = runnerOn({ messages: [{ messageIds: [], more: false }] });
    await runner.single(row({ canUnsubscribe: false }), "unsubscribe");
    expect(of("cleanup.apply")).toEqual([]);
  });

  it("moves everything of a protected sender the person chose, and says so", async () => {
    const { runner, of } = runnerOn({
      messages: [{ messageIds: ["m1"], more: false }],
      answers: [answer({ applied: 1 })],
    });
    await runner.single(row({ confidence: "protected" }), "trash");
    expect(of("cleanup.apply")).toMatchObject([{ kind: "trash", includeProtected: true }]);
    expect(of("review.senderMessages")[0]).not.toHaveProperty("actionableOnly");
  });

  it("never includes protected mail for a sender that is not protected", async () => {
    const { runner, of } = runnerOn({ messages: [{ messageIds: ["m1"], more: false }] });
    await runner.single(row(), "archive");
    expect(of("cleanup.apply")[0]).not.toHaveProperty("includeProtected");
  });

  it("keeps a sender without moving anything", async () => {
    const { runner, calls } = runnerOn();
    await runner.single(row(), "keep");
    expect(calls).toEqual([
      { name: "cleanup.keep", input: { accountId: "a1", messageIds: ["r1"] } },
    ]);
    expect(runner.tally).toMatchObject({ kept: 1, done: ["a1|s1"] });
  });
});
