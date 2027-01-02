// Guards: a demo that connects differently from the app: a second sign-in that adds nothing or shows another
// account's mail, a Cancel that still connects, or a reconnect it refuses.

import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createDemoHandlers } from "./demo-handlers.ts";
import { ALWAYS_PLUGGED, ALWAYS_VISIBLE } from "./environment/static-environment.ts";

const closing: (() => void)[] = [];
afterEach(() => {
  for (const close of closing.splice(0)) close();
});

const start = async (env: Record<string, string> = {}) => {
  let holding = false;
  const timer: Timer = {
    set: (fn) => {
      if (holding) return () => undefined;
      const handle = setTimeout(fn, 0);
      return () => clearTimeout(handle);
    },
  };
  const handlers = await createDemoHandlers("small", {
    env,
    timer,
    logger: silentLogger,
    classifier: createFakeClassifier(),
    power: ALWAYS_PLUGGED,
    activity: ALWAYS_VISIBLE,
    postMessage: () => undefined,
  });
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, handlers);
  closing.push(() => {
    port1.close();
    port2.close();
  });
  const client = createRpcClient(fromDomPort(port1));
  const connect = async (provider: "gmail" | "graph") => {
    const outcome = await client.call("accounts.connect", { provider });
    if (outcome.status !== "connected") throw new Error(`connect answered ${outcome.status}`);
    await client.call("scan.start", { accountId: outcome.accountId });
    return outcome.accountId;
  };
  const addresses = async () =>
    (await client.call("accounts.list")).map((account) => account.displayName);
  return {
    client,
    connect,
    addresses,
    hold: () => {
      holding = true;
    },
  };
};

describe("demo accounts", () => {
  it("adds a new account with its own mail at every sign-in", async () => {
    const { client, connect, addresses } = await start({ POCHIMAIL_DEMO_FIRST_RUN: "1" });
    expect(await addresses()).toEqual([]);
    const ids: string[] = [];
    for (const provider of ["gmail", "gmail", "gmail", "gmail", "gmail"] as const)
      ids.push(await connect(provider));
    for (const provider of ["graph", "graph", "graph"] as const) ids.push(await connect(provider));
    expect(new Set(await addresses()).size).toBe(8);
    for (const accountId of ids)
      await vi.waitFor(async () =>
        expect((await client.call("overview.get", { accountId })).scanned).toBeGreaterThan(0),
      );
  });

  it("connects nothing when the sign-in is cancelled", async () => {
    const { client, addresses, hold } = await start({ POCHIMAIL_DEMO_FIRST_RUN: "1" });
    hold();
    const connecting = client.call("accounts.connect", { provider: "gmail" });
    await client.call("accounts.cancelConnect");
    expect(await connecting).toEqual({ status: "cancelled" });
    expect(await addresses()).toEqual([]);
  });

  it("says already connected only for the same address again", async () => {
    const { client } = await start();
    const add = () =>
      client.call("accounts.connect", {
        provider: "icloud",
        address: "pochi.demo@icloud.com",
        password: "made-up",
      });
    expect((await add()).status).toBe("connected");
    expect((await add()).status).toBe("already-connected");
  });

  it("signs the expired account in again", async () => {
    const { client } = await start({ POCHIMAIL_DEMO_SIGNED_OUT: "1" });
    const [expired] = (await client.call("app.state")).needsReauth;
    const accountId = expired?.accountId ?? "";
    expect(await client.call("accounts.reconnect", { accountId })).toEqual({
      status: "reconnected",
    });
    expect((await client.call("app.state")).needsReauth).toEqual([]);
  });
});
