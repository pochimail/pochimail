// Guards: the folder dialog's choice reported as lost after the ordinary wait while the person is still choosing, then stored anyway.

import { expect, it } from "vitest";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createRpcClient } from "./client.ts";
import { serveRpc } from "./server.ts";
import { fromDomPort } from "./transport.ts";

const ORDINARY_WAIT_MS = 20;
const PERSON_CHOOSING_MS = 150;

it("waits for the person in the folder dialog longer than an ordinary call", async () => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const later = () => new Promise((resolve) => setTimeout(resolve, PERSON_CHOOSING_MS));
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "documents.chooseFolder": async () => {
        await later();
      },
      "accounts.list": async () => {
        await later();
        return [];
      },
    },
    subscriptions: {},
  });
  const client = createRpcClient(fromDomPort(port1), { timeoutMs: ORDINARY_WAIT_MS });
  await expect(client.call("accounts.list")).rejects.toThrow("worker did not answer");
  await expect(client.call("documents.chooseFolder", { kind: null })).resolves.toBeUndefined();
  port1.close();
  port2.close();
});
