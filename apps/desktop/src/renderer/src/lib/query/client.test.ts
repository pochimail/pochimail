// Guards: a slow worker shown as "could not load", or a page that loads forever.
import { QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { Transport } from "#shared/ipc/transport.ts";
import { createAppQueryClient } from "./client.ts";

const worker = () => {
  let answer: (data: unknown) => void = () => {};
  let close: () => void = () => {};
  const calls: { id: number }[] = [];
  const transport: Transport = {
    post: (message) => void calls.push(message as { id: number }),
    onMessage: (handler) => {
      answer = handler;
    },
    onClose: (handler) => {
      close = handler;
    },
    close: () => {},
  };
  return {
    client: createRpcClient(transport),
    answerLatest: () => answer({ kind: "result", id: calls.at(-1)?.id, output: { started: true } }),
    die: () => close(),
  };
};

const watch = () => {
  const { client, ...controls } = worker();
  const observer = new QueryObserver(createAppQueryClient(), {
    queryKey: ["started"],
    queryFn: () => client.call("activity.started", {}),
  });
  const stop = observer.subscribe(() => {});
  return { ...controls, stop, result: () => observer.getCurrentResult() };
};

describe("app query client", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stays loading while the worker is slow and recovers by itself", async () => {
    const query = watch();
    await vi.advanceTimersByTimeAsync(24_000);
    expect(query.result().status).toBe("pending");
    query.answerLatest();
    await vi.advanceTimersByTimeAsync(0);
    expect(query.result().data).toEqual({ started: true });
    query.stop();
  });

  it("shows the error once a worker has not answered for about a minute", async () => {
    const query = watch();
    await vi.advanceTimersByTimeAsync(55_000);
    expect(query.result().status).toBe("pending");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(query.result().status).toBe("error");
    query.stop();
  });

  it("shows the error at once when the worker is gone", async () => {
    const query = watch();
    query.die();
    await vi.advanceTimersByTimeAsync(0);
    expect(query.result().status).toBe("error");
    query.stop();
  });
});
