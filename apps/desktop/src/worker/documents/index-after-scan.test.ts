// Guards: a second indexing run starting while one is in flight, another account's scan being dropped, or a scan
// handler that reads batches without end.
import type { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { DomainEventOf } from "@pochimail/workflows/events";
import { expect, it } from "vitest";
import { indexAfterScan } from "./index-after-scan.ts";

const workspaceId = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const first = "acc_00000000-0000-4000-8000-0000000000b1" as AccountId;
const second = "acc_00000000-0000-4000-8000-0000000000b2" as AccountId;

const logger: Logger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  child: () => logger,
};

const scanCompleted = (accountId: AccountId): DomainEventOf<"ScanCompleted"> => ({
  id: "evt-1",
  type: "ScanCompleted",
  version: 1,
  workspaceId,
  occurredAt: "2026-04-01T00:00:00.000Z",
  payload: { accountId, processed: 1 },
});

function setup(execute: IndexAttachments["execute"], log: Logger = logger) {
  let handler: (event: DomainEventOf<"ScanCompleted">) => Promise<void> | void = () => undefined;
  indexAfterScan({
    bus: {
      subscribe: (_type, h) => {
        handler = h;
        return () => undefined;
      },
    },
    index: { execute },
    workspaceId,
    logger: log,
  });
  return (accountId: AccountId) => Promise.resolve(handler(scanCompleted(accountId)));
}

it("reads at most three batches per scan and ignores a scan that arrives meanwhile for the same account", async () => {
  let calls = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const scan = setup(async () => {
    calls += 1;
    await gate;
    return ok({ indexed: 1, more: true });
  });
  const running = scan(first);
  await scan(first);
  expect(calls).toBe(1);
  release();
  await running;
  expect(calls).toBe(3);
  await scan(first);
  expect(calls).toBe(6);
});

it("indexes another account while one is still running", async () => {
  const seen: AccountId[] = [];
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const scan = setup(async (_ws, accountId) => {
    seen.push(accountId);
    if (accountId === first) await gate;
    return ok({ indexed: 0, more: false });
  });
  const running = scan(first);
  await scan(second);
  expect(seen).toEqual([first, second]);
  release();
  await running;
});

it("names why attachments were not indexed, never the path", async () => {
  const messages: string[] = [];
  const scan = setup(
    async () => {
      throw Object.assign(new Error("/Users/x"), { code: "EACCES" });
    },
    { ...logger, error: (message) => void messages.push(message) },
  );
  await scan(first);
  expect(messages).toEqual(["attachments not indexed (EACCES)"]);
});
