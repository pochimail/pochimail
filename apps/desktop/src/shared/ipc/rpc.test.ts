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

// Guards: a move too large to end within ten minutes being reported as failed while it continues.
it.each(["cleanup.apply", "cleanup.undo"] as const)(
  "%s waits as long as the worker answers, then gives up",
  async (procedure) => {
    vi.useFakeTimers();
    const { port1, port2 } = new MessageChannel();
    let worker = (_message: unknown) => {};
    let answering = true;
    let moveId = -1;
    const client = createRpcClient({
      post: (message) => worker(message),
      onMessage: (handler) => port1.addEventListener("message", (event) => handler(event.data)),
      onClose: () => {},
      close: () => port1.close(),
    });
    worker = (message) => {
      const call = message as { id: number; procedure: string };
      if (call.procedure === procedure) moveId = call.id;
      else if (answering)
        port2.postMessage({
          kind: "result",
          id: call.id,
          output: { status: "ready", hasConnectedAccount: true },
        });
    };
    port1.start();
    let code: string | undefined;
    const input =
      procedure === "cleanup.apply"
        ? { accountId: "a", kind: "trash" as const, messageIds: ["m"], confirmed: true as const }
        : { batchId: "b" };
    void client.call(procedure, input).catch((error: { code: string }) => (code = error.code));
    for (let minutes = 0; minutes < 60; minutes += 10) {
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      await vi.waitFor(() => expect(vi.getTimerCount()).toBe(1));
    }
    expect(moveId).toBeGreaterThanOrEqual(0);
    expect(code).toBeUndefined();
    answering = false;
    await vi.advanceTimersByTimeAsync(10 * 60_000 + 5_000);
    expect(code).toBe("TIMEOUT");
    vi.useRealTimers();
    port1.close();
    port2.close();
  },
);
