// Guards: a second indexing run starting while one is in flight, or a scan handler that reads batches without end.
import type { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { expect, it } from "vitest";
import { indexAfterScan } from "./index-after-scan.ts";

const workspaceId = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const accountId = "acc_00000000-0000-4000-8000-0000000000b1" as AccountId;
const logger = { error: () => undefined } as unknown as Logger;

function setup(execute: IndexAttachments["execute"]) {
  let handler: (event: never) => Promise<void> | void = () => undefined;
  indexAfterScan({
    bus: {
      subscribe: (_type, h) => {
        handler = h as typeof handler;
        return () => undefined;
      },
    },
    index: { execute },
    workspaceId,
    logger,
  });
  const scan = () => Promise.resolve(handler({ payload: { accountId } } as never));
  return { scan };
}

it("reads at most three batches per scan and ignores a scan that arrives meanwhile", async () => {
  let calls = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { scan } = setup(async () => {
    calls += 1;
    await gate;
    return ok({ indexed: 1, more: true });
  });
  const first = scan();
  await scan();
  expect(calls).toBe(1);
  release();
  await first;
  expect(calls).toBe(3);
  await scan();
  expect(calls).toBe(6);
});
