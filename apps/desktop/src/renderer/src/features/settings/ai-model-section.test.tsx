// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

const GB = 1e9;
const model = (over: Partial<ModelInfo> & Pick<ModelInfo, "id" | "name">): ModelInfo => ({
  publisher: "Test lab",
  license: "Apache-2.0",
  sizeBytes: 2 * GB,
  diskBytes: 2 * GB,
  state: "ready",
  ...over,
});
const embedding = model({ id: "embed", name: "Embedder", diskBytes: 0.1 * GB });
const status = (tier: ModelsStatus["tier"], models: ModelInfo[]): ModelsStatus => ({
  state: "ready",
  tier,
  failure: null,
  receivedBytes: 1,
  totalBytes: 1,
  etaSeconds: null,
  models,
});

function fakeApp(current: ModelsStatus, locale: "en" | "fr" | "ja" = "en") {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const calls: string[] = [];
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "settings.get": () => ({
        notifications: true,
        locale,
      }),
      "models.status": () => current,
      "models.verify": () => void calls.push("verify"),
      "models.delete": ({ modelId }) => void calls.push(`delete:${modelId}`),
    },
    subscriptions: { "app.events": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/settings"] },
  );
  render(<App workerClient={client} router={router} />);
  return { calls };
}

describe("Settings › AI model", () => {
  // Guards: the section missing a field, or details that are open by default.
  it("shows the model with publisher and licence on hover, size and state, and keeps the details closed", async () => {
    fakeApp(status("T2", [embedding]));
    expect(await screen.findByRole("heading", { name: "AI model" })).toBeTruthy();
    expect(screen.getByText("Embedder, 100 MB")).toBeTruthy();
    expect(screen.getByText("Details")).toBeTruthy();
    expect(
      screen.getByTitle(/Compares emails by meaning.*Test lab, Apache-2\.0, 100 MB/),
    ).toBeTruthy();
    expect(screen.getByText("Ready")).toBeTruthy();
    for (const details of document.querySelectorAll("details")) expect(details.open).toBe(false);
  });

  // Guards: a delete with no confirmation, or a verify that does not reach the worker.
  it("verifies at once, and deletes only after the dialog says what is freed", async () => {
    const fake = fakeApp(status("T2", [embedding]));
    await screen.findByText("Embedder");
    await userEvent.click(screen.getByRole("button", { name: "Check files" }));
    await waitFor(() => expect(fake.calls).toEqual(["verify"]));
    await userEvent.click(screen.getByRole("button", { name: "Delete…: Embedder" }));
    expect(
      screen.getByText(/This frees 100 MB\. Pochimail goes back to simple rules/),
    ).toBeTruthy();
    expect(fake.calls).toEqual(["verify"]);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(fake.calls).toEqual(["verify", "delete:embed"]));
  });

  // Guards: a missing French or Japanese string leaving the section in English or empty.
  it.each([
    ["fr", "Modèle d’IA", "Détails"],
    ["ja", "AIモデル", "詳細"],
  ] as const)("is translated in %s", async (locale, title, details) => {
    fakeApp(status("T2", [embedding]), locale);
    expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByText(details)).toBeTruthy();
  });
});
