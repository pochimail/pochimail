// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { type ModelsStatus, UNAVAILABLE_STATUS } from "#shared/models-status.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

const NOTICE = "The AI model didn’t download.";

const open = (path: string, failure: ModelsStatus["failure"] = "failed") => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const calls: string[] = [];
  const status: ModelsStatus = {
    ...UNAVAILABLE_STATUS,
    state: "failed",
    failure,
    tier: "T2",
    models: [
      {
        id: "big",
        role: "generative",
        name: "Big model",
        publisher: "Test lab",
        license: "Apache-2.0",
        minRamGiB: 8,
        sizeBytes: 2,
        diskBytes: 1,
        inUse: true,
        recommended: true,
        state: "failed",
      },
    ],
  };
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [],
      "settings.get": () => ({ notifications: true }),
      "models.status": () => status,
      "models.retry": () => void calls.push("retry"),
      "models.delete": ({ modelId }) => void calls.push(`delete:${modelId}`),
    },
    subscriptions: { "app.events": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return calls;
};

describe("a failed AI model download after setup", () => {
  // Guards: a failed download that Overview or Clean up never mentions, or that cannot be retried.
  it.each(["/overview", "/cleanup"])("says so on %s and tries again", async (path) => {
    const calls = open(path);
    const notice = (await screen.findByText(NOTICE)).parentElement as HTMLElement;
    await userEvent.click(within(notice).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls).toEqual(["retry"]));
  });

  // Guards: a damaged file retried without being removed first.
  it("downloads a damaged model again", async () => {
    const calls = open("/overview", "hash-mismatch");
    await userEvent.click(await screen.findByRole("button", { name: "Download again" }));
    await waitFor(() => expect(calls).toEqual(["delete:big", "retry"]));
  });

  // Guards: the same failure told twice on Settings.
  it("leaves Settings to its own model row", async () => {
    open("/settings");
    expect(await screen.findByRole("heading", { name: "AI model" })).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});
