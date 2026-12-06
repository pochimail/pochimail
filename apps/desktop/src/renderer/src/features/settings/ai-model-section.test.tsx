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

afterEach(cleanup);

const GB = 1e9;
const model = (over: Partial<ModelInfo> & Pick<ModelInfo, "id" | "name" | "role">): ModelInfo => ({
  publisher: "Test lab",
  license: "Apache-2.0",
  minRamGiB: 8,
  sizeBytes: 2 * GB,
  diskBytes: 2 * GB,
  inUse: true,
  recommended: true,
  state: "ready",
  ...over,
});
const embedding = model({ id: "embed", name: "Embedder", role: "embedding", diskBytes: 0.1 * GB });
const big = model({ id: "big", name: "Big model", role: "generative", diskBytes: 5 * GB });
const small = model({
  id: "small",
  name: "Small model",
  role: "generative",
  inUse: false,
  recommended: false,
  state: "not-downloaded",
  diskBytes: 0,
});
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
  serveRpc(fromDomPort(port2), {
    procedures: {
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
        locale,
      }),
      "models.status": () => current,
      "models.select": ({ modelId }) => {
        calls.push(`select:${modelId}`);
        return true;
      },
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
  // Guards: the section missing a field of the issue, or a picker that is open by default.
  it("shows each model in use with publisher, licence, size and state, and keeps the picker closed", async () => {
    fakeApp(status("T2", [embedding, big, small]));
    expect(await screen.findByRole("heading", { name: "AI model" })).toBeTruthy();
    expect(screen.getByText(/^Pochi runs on this .+\.$/)).toBeTruthy();
    expect(screen.getByText("Model: Big model · Ready · 5 GB on disk")).toBeTruthy();
    expect(screen.getByText("Details")).toBeTruthy();
    expect(screen.getByText("Big model")).toBeTruthy();
    expect(screen.getByText("Embedder")).toBeTruthy();
    expect(screen.getByText("Test lab · Apache-2.0 · 5 GB on disk")).toBeTruthy();
    expect(screen.getAllByText("Ready")).toHaveLength(2);
    expect(
      screen.getByText("Runs on this device only. Your mail is never sent to a model host."),
    ).toBeTruthy();
    expect(screen.getByText("Detected level: T2")).toBeTruthy();
    for (const details of document.querySelectorAll("details")) expect(details.open).toBe(false);
    expect(screen.queryByRole("button", { name: /Back to recommended/ })).toBeNull();
  });

  // Guards: a switch that needs no click on the model, a recommended reset shown when nothing differs.
  it("switches to a smaller model, and offers Back to recommended only once the choice differs", async () => {
    const fake = fakeApp(status("T2", [embedding, big, small]));
    await screen.findByText("Big model");
    await userEvent.click(screen.getByText("Advanced"));
    await userEvent.click(screen.getByRole("button", { name: "Use this model: Small model" }));
    await waitFor(() => expect(fake.calls).toEqual(["select:small"]));
  });

  it("shows Back to recommended when a lower model is in use, and it chooses the recommended one", async () => {
    const fake = fakeApp(
      status("T2", [
        embedding,
        { ...small, inUse: true, state: "ready", diskBytes: 1.3 * GB },
        { ...big, inUse: false },
      ]),
    );
    await screen.findByRole("button", { name: "Delete: Small model" });
    await userEvent.click(screen.getByText("Advanced"));
    await userEvent.click(screen.getByRole("button", { name: "Back to recommended: Big model" }));
    await waitFor(() => expect(fake.calls).toEqual(["select:null"]));
  });

  // Guards: a delete with no confirmation, or a verify that does not reach the worker.
  it("verifies at once, and deletes only after the dialog says what is freed", async () => {
    const fake = fakeApp(status("T2", [embedding, big, small]));
    await screen.findByText("Big model");
    await userEvent.click(screen.getByRole("button", { name: "Check files" }));
    await waitFor(() => expect(fake.calls).toEqual(["verify"]));
    await userEvent.click(screen.getByRole("button", { name: "Delete: Big model" }));
    expect(screen.getByText(/This frees 5 GB\. Pochimail goes back to simple rules/)).toBeTruthy();
    expect(fake.calls).toEqual(["verify"]);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(fake.calls).toEqual(["verify", "delete:big"]));
  });

  // Guards: a picker with one choice, and a section on a tier with no generative model.
  it("shows no picker on T1 (one model) and only the embedding model on T0", async () => {
    fakeApp(status("T1", [embedding, { ...big, id: "only", name: "Only model" }]));
    await screen.findByText("Only model");
    expect(screen.queryByText("Advanced")).toBeNull();
    cleanup();
    fakeApp(status("T0", [embedding]));
    await screen.findByText("Embedder");
    expect(screen.queryByText("Advanced")).toBeNull();
  });

  // Guards: a missing French or Japanese string leaving the section in English or empty.
  it.each([
    ["fr", "Modèle d’IA", "Avancé"],
    ["ja", "AIモデル", "詳細設定"],
  ] as const)("is translated in %s", async (locale, title, advanced) => {
    fakeApp(status("T2", [embedding, big, small]), locale);
    expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByText(advanced)).toBeTruthy();
  });
});
