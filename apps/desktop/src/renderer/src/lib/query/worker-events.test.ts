import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { subscribeAppEvents } from "./worker-events.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const createFakeIpc = () => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  return {
    client: createRpcClient(fromDomPort(port1)),
    server: fromDomPort(port2),
    close: () => {
      port1.close();
      port2.close();
    },
  };
};

describe("query-from-events", () => {
  it("updates a cached query from an app event without a refetch", async () => {
    let emitEvent: ((event: EventOf<"app.events">) => void) | undefined;
    const { client, server, close } = createFakeIpc();
    serveRpc(server, silentLogger, {
      procedures: {},
      subscriptions: {
        "app.events": (_input, push) => {
          emitEvent = push;
          return undefined;
        },
      },
    });

    const queryClient = new QueryClient();
    const fetcher = vi.fn(async () => "initial");
    await queryClient.fetchQuery({ queryKey: ["settings"], queryFn: fetcher });
    expect(fetcher).toHaveBeenCalledTimes(1);

    const unsubscribe = client.subscribe("app.events", undefined, (event) => {
      if (event.type === "ActionApplied") queryClient.setQueryData(["settings"], event.actionId);
    });

    await vi.waitFor(() => expect(emitEvent).toBeTypeOf("function"));
    emitEvent?.({ type: "ActionApplied", actionId: "applied-1" });

    await vi.waitFor(() => expect(queryClient.getQueryData(["settings"])).toBe("applied-1"));
    expect(fetcher).toHaveBeenCalledTimes(1);

    unsubscribe();
    close();
  });

  it("logs subscription error codes and resubscribes with backoff", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let subscribeCount = 0;
    const { client, server, close } = createFakeIpc();
    serveRpc(server, silentLogger, {
      procedures: {},
      subscriptions: {
        "app.events": () => {
          subscribeCount += 1;
          if (subscribeCount === 1) throw new Error("boom");
          return undefined;
        },
      },
    });

    const unsubscribe = subscribeAppEvents(client);

    await vi.waitFor(() => expect(subscribeCount).toBe(1));
    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledWith("[app.events]", "HANDLER_FAILED"));
    await vi.waitFor(() => expect(subscribeCount).toBe(2), { timeout: 1500 });

    unsubscribe();
    close();
  });

  it("re-reads scan status and tells the person when a scan fails (guards a progress indicator stuck after the scan stopped)", async () => {
    // Guards: a silent failed scan, or one leaving the shell's scan state stale.
    let emitEvent: ((event: EventOf<"app.events">) => void) | undefined;
    const { client, server, close } = createFakeIpc();
    serveRpc(server, silentLogger, {
      procedures: {},
      subscriptions: {
        "app.events": (_input, push) => {
          emitEvent = push;
          return undefined;
        },
      },
    });
    const onScanEnded = vi.fn();
    const onScanFailed = vi.fn();
    const unsubscribe = subscribeAppEvents(client, { onScanEnded, onScanFailed });

    await vi.waitFor(() => expect(emitEvent).toBeTypeOf("function"));
    emitEvent?.({ type: "ScanFailed", accountId: "acc-1", reason: "offline" });

    await vi.waitFor(() => expect(onScanEnded).toHaveBeenCalledTimes(1));
    expect(onScanFailed).toHaveBeenCalledTimes(1);
    unsubscribe();
    close();
  });

  it("re-reads the lists when an action is applied, undone or fails (guards an Activity list that stays stale after Undo)", async () => {
    // Guards: ActionUndone or ActionFailed not refreshing what the screens show.
    let emitEvent: ((event: EventOf<"app.events">) => void) | undefined;
    const { client, server, close } = createFakeIpc();
    serveRpc(server, silentLogger, {
      procedures: {},
      subscriptions: {
        "app.events": (_input, push) => {
          emitEvent = push;
          return undefined;
        },
      },
    });
    const onMailboxChanged = vi.fn();
    const unsubscribe = subscribeAppEvents(client, { onMailboxChanged });

    await vi.waitFor(() => expect(emitEvent).toBeTypeOf("function"));
    emitEvent?.({ type: "ActionApplied", actionId: "a1" });
    emitEvent?.({ type: "ActionUndone", actionId: "a1" });
    emitEvent?.({ type: "ActionFailed", actionId: "a2", reason: "provider-error" });

    await vi.waitFor(() => expect(onMailboxChanged).toHaveBeenCalledTimes(3));
    unsubscribe();
    close();
  });
});

describe("app event routing", () => {
  // Guards: an event kind that reaches no screen callback (a stale count, a dock stuck running, a lost reauth).
  it("routes every kind of app event to the callback that owns it", async () => {
    let emit: ((event: EventOf<"app.events">) => void) | undefined;
    const { client, server, close } = createFakeIpc();
    serveRpc(server, silentLogger, {
      procedures: {},
      subscriptions: {
        "app.events": (_input, push) => {
          emit = push;
          return undefined;
        },
      },
    });
    const seen: string[] = [];
    const stop = subscribeAppEvents(client, {
      onScanFailed: (reason, accountId) => seen.push(`failed:${reason}:${accountId}`),
      onMailboxChanged: () => seen.push("mailbox"),
      onScanEnded: () => seen.push("ended"),
      onDigestReady: () => seen.push("digest"),
      onAccountChanged: (event) => seen.push(`account:${event.type}`),
      onSyncChanged: (finished) => seen.push(`sync:${finished}`),
      onOnline: () => seen.push("online"),
      onScanCompleted: (accountId) => seen.push(`completed:${accountId}`),
    });
    await vi.waitFor(() => expect(emit).toBeTypeOf("function"));
    for (const event of [
      { type: "ActionApplied", actionId: "a1" },
      { type: "ActionFailed", actionId: "a2", reason: "conflict" },
      { type: "ScanCompleted", accountId: "x", processed: 1 },
      { type: "ScanFailed", accountId: "x", reason: "model-unavailable" },
      { type: "DigestReady", itemCount: 1 },
      { type: "NeedsReauth", accountId: "x", provider: "Gmail", reason: "auth-expired" },
      { type: "Reconnected", accountId: "x" },
      { type: "AccountRemoved", accountId: "x" },
      { type: "SyncChanged", accountId: "x", running: false },
      { type: "Offline" },
      { type: "Online" },
    ] as EventOf<"app.events">[])
      emit?.(event);
    await vi.waitFor(() => expect(seen).toContain("online"), { timeout: 10_000 });
    expect(seen).toEqual([
      "mailbox",
      "mailbox",
      "completed:x",
      "mailbox",
      "failed:model-unavailable:x",
      "ended",
      "digest",
      "account:NeedsReauth",
      "account:Reconnected",
      "account:AccountRemoved",
      "sync:true",
      "online",
    ]);
    stop();
    close();
  });

  // Guards: a subscription that throws never being retried, or retried in a hot loop.
  it("retries with growing waits when subscribing throws", () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const client = {
      subscribe: vi.fn(() => {
        throw Object.assign(new Error("closed"), { code: "CLOSED" });
      }),
    } as unknown as Parameters<typeof subscribeAppEvents>[0];
    const stop = subscribeAppEvents(client);
    vi.advanceTimersByTime(250);
    expect(client.subscribe).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(500);
    expect(client.subscribe).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(10_000);
    expect(client.subscribe).toHaveBeenCalledTimes(3);
  });
});
