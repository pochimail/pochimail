import { Offline, StorageError } from "@pochimail/kernel/errors";
import { createLogger, type LogRecord } from "@pochimail/logger/logger";
import { afterEach, expect, it, vi } from "vitest";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createRpcClient } from "./client.ts";
import { describeRpcContract } from "./rpc.contract.ts";
import { serveRpc } from "./server.ts";
import { fromDomPort } from "./transport.ts";

describeRpcContract("MessageChannel", () => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  return {
    client: fromDomPort(port1),
    server: fromDomPort(port2),
    close: () => {
      port1.close();
      port2.close();
    },
  };
});

// Guards: a move or a check still running at Gmail being reported as failed because the screen stopped waiting.
it("waits past the usual limit for a call that waits on Gmail", async () => {
  const slow = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 60));
  const undone = {
    undone: 1,
    alreadyUndone: 0,
    irreversible: 0,
    notApplied: 0,
    failed: 0,
    emailsUndone: 1,
    emailsRemaining: 0,
  };
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "cleanup.undo": () => slow(undone),
      "sync.now": () => slow({ results: [] }),
    },
    subscriptions: {},
  });
  const client = createRpcClient(fromDomPort(port1), { timeoutMs: 20 });
  expect(await client.call("cleanup.undo", { batchId: "b1" })).toEqual(undone);
  expect(await client.call("sync.now", {})).toEqual({ results: [] });
  port1.close();
  port2.close();
});

// Guards: a call that waits on Gmail pending forever when its answer never comes.
it("gives up on a call that waits on Gmail after ten minutes", async () => {
  vi.useFakeTimers();
  const { port1, port2 } = new MessageChannel();
  const client = createRpcClient(fromDomPort(port1));
  let code: string | undefined;
  void client.call("sync.now", {}).catch((error: { code: string }) => (code = error.code));
  await vi.advanceTimersByTimeAsync(10 * 60_000 - 1);
  expect(code).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);
  expect(code).toBe("TIMEOUT");
  port1.close();
  port2.close();
});

// Guards: a failed call leaving no trace, or its trace carrying what the error said about mail.
it("logs a failed call by name and code, never by what the error says", async () => {
  const records: LogRecord[] = [];
  const secret = "Invoice from alice@example.com";
  const thrown: Record<string, Error> = {
    "sync.now": new StorageError(secret),
    "cleanup.undo": Object.assign(new Error(secret), { name: secret }),
    "app.state": new Offline(),
  };
  const fail = (procedure: string) => () => {
    throw thrown[procedure];
  };
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(
    fromDomPort(port2),
    createLogger({ sink: { write: (record) => records.push(record) } }),
    {
      procedures: {
        "sync.now": fail("sync.now"),
        "cleanup.undo": fail("cleanup.undo"),
        "app.state": fail("app.state"),
        "accounts.list": () => secret as never,
      },
      subscriptions: {},
    },
  );
  const client = createRpcClient(fromDomPort(port1));
  await client.call("sync.now", {}).catch(() => {});
  await client.call("cleanup.undo", { batchId: "b1" }).catch(() => {});
  await client.call("app.state").catch(() => {});
  await client.call("accounts.list").catch(() => {});
  expect(records).toEqual([
    {
      level: "error",
      message: "ipc sync.now failed HANDLER_FAILED (StorageError)",
      fields: { code: "storage.failed" },
    },
    { level: "error", message: "ipc cleanup.undo failed HANDLER_FAILED (unknown)", fields: {} },
    {
      level: "warn",
      message: "ipc app.state failed HANDLER_FAILED (Offline)",
      fields: { code: "provider.offline" },
    },
    { level: "error", message: "ipc accounts.list failed BAD_OUTPUT", fields: {} },
  ]);
  port1.close();
  port2.close();
});

const CHECK_EVERY_MS = 10 * 60_000;
const moves = {
  "cleanup.apply": {
    accountId: "a",
    kind: "trash" as const,
    messageIds: ["m"],
    confirmed: true as const,
  },
  "cleanup.undo": { batchId: "b" },
};

type Check = "answers" | "fails" | "silent";

function startMove(procedure: keyof typeof moves) {
  vi.useFakeTimers();
  let reply = (_data: unknown) => {};
  const posted: { id: number; procedure: string }[] = [];
  const move = { code: undefined as string | undefined, output: undefined as unknown };
  const worker = { check: "answers" as Check };
  const answer = (id: number, output: unknown) => reply({ kind: "result", id, output });
  const answerCheck = (id: number) => answer(id, { status: "ready", hasConnectedAccount: true });
  const client = createRpcClient({
    post: (message) => {
      const call = message as (typeof posted)[number];
      posted.push(call);
      if (call.procedure === procedure) return;
      if (worker.check === "answers") answerCheck(call.id);
      if (worker.check === "fails")
        reply({ kind: "failure", id: call.id, error: { code: "HANDLER_FAILED", message: "no" } });
    },
    onMessage: (handler) => {
      reply = handler;
    },
    onClose: () => {},
    close: () => {},
  });
  void client.call(procedure, moves[procedure]).then(
    (output) => (move.output = output),
    (error: { code: string }) => (move.code = error.code),
  );
  return {
    move,
    worker,
    sent: (name: string) => posted.filter((call) => call.procedure === name),
    answerMove: (output: unknown) => answer(posted[0]?.id ?? -1, output),
    answerLastCheck: () => answerCheck(posted.at(-1)?.id ?? -1),
    wait: (ms: number) => vi.advanceTimersByTimeAsync(ms),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

// Guards: a move too large to end within ten minutes being reported as failed while it continues.
it.each(["cleanup.apply", "cleanup.undo"] as const)(
  "%s waits as long as the worker answers, then gives up",
  async (procedure) => {
    const { move, worker, sent, wait } = startMove(procedure);
    await wait(6 * CHECK_EVERY_MS);
    expect(move.code).toBeUndefined();
    expect(sent(procedure)).toHaveLength(1);
    worker.check = "silent";
    await wait(CHECK_EVERY_MS + 10_000);
    expect(move.code).toBe("TIMEOUT");
  },
);

// Guards: a move that never ends keeping the screen busy forever.
it("gives up on a move after six hours even if the worker answers", async () => {
  const { move, wait } = startMove("cleanup.apply");
  await wait(36 * CHECK_EVERY_MS - 1);
  expect(move.code).toBeUndefined();
  await wait(1);
  expect(move.code).toBe("TIMEOUT");
});

// Guards: a worker too busy to answer one check in time failing a move that continues.
it("keeps waiting when a check is only answered on the second try", async () => {
  const { move, worker, sent, answerLastCheck, wait } = startMove("cleanup.apply");
  worker.check = "silent";
  await wait(CHECK_EVERY_MS + 5_000);
  expect(sent("app.state")).toHaveLength(2);
  answerLastCheck();
  await wait(0);
  expect(move.code).toBeUndefined();
});

// Guards: a failed check being read as a dead worker.
it("keeps waiting when the worker answers a check with an error", async () => {
  const { move, worker, wait } = startMove("cleanup.apply");
  worker.check = "fails";
  await wait(2 * CHECK_EVERY_MS);
  expect(move.code).toBeUndefined();
});

// Guards: a result that lands during a check being lost or followed by more checks.
it("returns a result that arrives while a check is in flight", async () => {
  const { move, worker, sent, answerMove, wait } = startMove("cleanup.apply");
  worker.check = "silent";
  await wait(CHECK_EVERY_MS);
  const output = { batchId: "b", applied: 1, queued: 0, refused: 0, failed: 0 };
  answerMove(output);
  await wait(CHECK_EVERY_MS);
  expect(move).toEqual({ code: undefined, output });
  expect(sent("cleanup.apply")).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(0);
});

// Guards: a stream of bad events during a scan flooding the log.
it("logs bad events once for each subscription", async () => {
  const records: LogRecord[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(
    fromDomPort(port2),
    createLogger({ sink: { write: (record) => records.push(record) } }),
    {
      procedures: {},
      subscriptions: {
        "app.events": (_input, emit) => {
          emit({} as never);
          emit({} as never);
          return undefined;
        },
      },
    },
  );
  createRpcClient(fromDomPort(port1)).subscribe("app.events", undefined, () => {});
  await vi.waitFor(() => expect(records).not.toHaveLength(0));
  expect(records.map((record) => record.message)).toEqual(["ipc app.events failed BAD_OUTPUT"]);
  port1.close();
  port2.close();
});

// Guards: a name sent by the renderer reaching the log.
it("logs an unknown procedure without its name", async () => {
  const records: LogRecord[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(
    fromDomPort(port2),
    createLogger({ sink: { write: (record) => records.push(record) } }),
    { procedures: {}, subscriptions: {} },
  );
  port1.postMessage({ kind: "call", id: 1, procedure: "alice.invoice", input: {} });
  await vi.waitFor(() => expect(records).not.toHaveLength(0));
  expect(records).toEqual([
    { level: "error", message: "ipc unknown procedure failed UNKNOWN_PROCEDURE", fields: {} },
  ]);
  port1.close();
  port2.close();
});

// Guards: a subscription dropped for a slow screen leaving no trace.
it("logs a subscription that overflows", async () => {
  const records: LogRecord[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(
    fromDomPort(port2),
    createLogger({ sink: { write: (record) => records.push(record) } }),
    {
      procedures: {},
      subscriptions: {
        "app.events": (_input, emit) => {
          for (let i = 0; i < 7000; i++)
            emit({ type: "ActionApplied", actionId: `a${i}` } as never);
          return undefined;
        },
      },
    },
  );
  createRpcClient(fromDomPort(port1)).subscribe("app.events", undefined, () => {});
  await vi.waitFor(() => expect(records).not.toHaveLength(0));
  expect(records.map((record) => record.message)).toEqual(["ipc app.events failed OVERFLOW"]);
  port1.close();
  port2.close();
});
