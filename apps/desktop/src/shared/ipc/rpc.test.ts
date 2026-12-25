import { expect, it, vi } from "vitest";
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
  serveRpc(fromDomPort(port2), {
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
  vi.useRealTimers();
  port1.close();
  port2.close();
});
