import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { fillSenders, SENDER_FILL } from "./sender-fill.ts";

/** A worker whose `review.indexSenders` answers each batch with the next of `batches`; an Error is thrown. */
const fakeWorker = (batches: (number | Error)[]) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "review.indexSenders": () => {
        const next = batches.shift() ?? 0;
        if (next instanceof Error) throw next;
        return { indexed: next };
      },
    },
    subscriptions: {},
  });
  return createRpcClient(fromDomPort(port1));
};

describe("fillSenders", () => {
  // Guards: a fill that stores some domains then fails, leaving the lists on keys that no longer exist.
  it("refreshes the lists and the documents when a batch fails after others stored domains", async () => {
    const queryClient = new QueryClient();
    for (const queryKey of [
      ["review", "section"],
      ["documents", "kinds"],
      ["mailbox", "types"],
    ])
      queryClient.setQueryData(queryKey, 1);
    fillSenders(fakeWorker([100, new Error("provider offline")]), queryClient, "a1");
    await expect
      .poll(() => queryClient.getQueryState([...SENDER_FILL, "a1"])?.status)
      .toBe("error");
    expect(queryClient.getQueryState(["review", "section"])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(["documents", "kinds"])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(["mailbox", "types"])?.isInvalidated).toBe(false);
  });
});
