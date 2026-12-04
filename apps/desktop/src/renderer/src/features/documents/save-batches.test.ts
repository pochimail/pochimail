// Guards: a big selection saved only in part, a batch that only fails repeating for ever, and a later failure hiding what was saved.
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

const done = (saved: number, failed: number, more: boolean): Answer => ({
  status: "done",
  saved,
  alreadySaved: 0,
  failed,
  more,
});

describe("saving a selection", () => {
  const selection: Selection = { accountIds: ["a1"], kind: "invoice" };

  it("adds the batches up while more wait", async () => {
    const { client, calls } = clientAnswering([done(500, 1, true), done(40, 0, false)]);
    expect(await saveBatches(client, selection)).toEqual({
      status: "done",
      saved: 540,
      alreadySaved: 0,
      failed: 1,
    });
    expect(calls).toEqual([selection, selection]);
  });

  it("stops when a batch saved nothing", async () => {
    const { client, calls } = clientAnswering([
      done(2, 0, true),
      done(0, 2, true),
      done(9, 0, false),
    ]);
    expect(await saveBatches(client, selection)).toMatchObject({ saved: 2, failed: 2 });
    expect(calls).toHaveLength(2);
  });

  it("tells a refusal, or what was saved before a later failure", async () => {
    expect(await saveBatches(clientAnswering([{ status: "no-folder" }]).client, selection)).toEqual(
      {
        status: "no-folder",
      },
    );
    expect(
      await saveBatches(
        clientAnswering([done(3, 0, true), { status: "failed" }]).client,
        selection,
      ),
    ).toEqual({ status: "done", saved: 3, alreadySaved: 0, failed: 0 });
  });
});
