// Guards: a big selection saved only in part, a go that takes the same documents again, and a later failure hiding what was saved.
import { describe, expect, it } from "vitest";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { type Selection, saveBatches } from "./save-batches.ts";

type Answer = OutputOf<"documents.save">;

const clientAnswering = (answers: Answer[]) => {
  const calls: unknown[] = [];
  const client = {
    call: async (_name: string, input: unknown) => {
      calls.push(input);
      return answers.shift() ?? { status: "failed" as const };
    },
  } as unknown as RpcClient;
  return { client, calls };
};

const cursor = (messageId: string) => ({
  receivedAt: "2026-01-02T10:00:00.000Z",
  accountId: "a1",
  messageId,
  partId: "1",
});

const done = (saved: number, failed: number, next: string | null): Answer => ({
  status: "done",
  saved,
  alreadySaved: 0,
  failed,
  next: next === null ? null : cursor(next),
});

describe("saving a selection", () => {
  const selection: Selection = { accountIds: ["a1"], kind: "invoice" };

  it("adds the goes up, each starting after the last one, until none is left", async () => {
    const { client, calls } = clientAnswering([
      done(40, 10, "m50"),
      done(0, 2, "m52"),
      done(9, 0, null),
    ]);
    expect(await saveBatches(client, selection)).toEqual({
      status: "done",
      saved: 49,
      alreadySaved: 0,
      failed: 12,
    });
    expect(calls).toEqual([
      { ...selection, after: undefined },
      { ...selection, after: cursor("m50") },
      { ...selection, after: cursor("m52") },
    ]);
  });

  it("tells a refusal, or what was saved before a later failure", async () => {
    expect(await saveBatches(clientAnswering([{ status: "no-folder" }]).client, selection)).toEqual(
      {
        status: "no-folder",
      },
    );
    expect(
      await saveBatches(clientAnswering([done(3, 0, "m3"), { status: "busy" }]).client, selection),
    ).toEqual({ status: "done", saved: 3, alreadySaved: 0, failed: 0 });
  });
});
