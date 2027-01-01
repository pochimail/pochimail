// Guards: a reclassify that crashes or fails without a log line, or one that logs when it worked.
import { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createLogger, type LogRecord } from "@pochimail/logger/logger";
import { describe, expect, it, vi } from "vitest";
import { wireModels } from "./wire-models.ts";

const reclassifyWith = async (list: () => Promise<unknown>) => {
  const records: LogRecord[] = [];
  const read = vi.fn(list);
  const account = { id: "a1" };
  wireModels({
    models: {
      status: async () => ({ state: "ready" }),
      start: async () => {},
      onRestart: () => {},
    } as never,
    timer: { set: () => () => {} } as never,
    bus: { subscribe: () => () => {} } as never,
    uow: {
      reads: { accounts: { list: async () => ok([account]) }, derived: { list: read } },
    } as never,
    workspaceId: "w1" as never,
    classifier: {} as never,
    providerFor: () => ({}) as never,
    clock: { now: () => new Date(0) },
    logger: createLogger({ sink: { write: (record) => void records.push(record) } }),
    settings: { get: async () => ok({ aiModel: null }) } as never,
  });
  await vi.waitFor(() => expect(read).toHaveBeenCalled());
  await new Promise((resolve) => setImmediate(resolve));
  return records.map((record) => record.message);
};

describe("reclassify once the model is ready", () => {
  it.each([
    [
      "crashes",
      async () => {
        throw new TypeError("someone@example.com");
      },
      ["reclassify crashed (TypeError)"],
    ],
    ["returns an error", async () => err(new StorageError()), ["reclassify failed"]],
    ["succeeds", async () => ok({ items: [], nextCursor: null }), []],
  ])("logs what happened when it %s", async (_name, list, logged) => {
    expect(await reclassifyWith(list)).toEqual(logged);
  });
});
