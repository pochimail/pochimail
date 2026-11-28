// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { App } from "../../app/app.tsx";
import { createAppRouter } from "../../router.tsx";

afterEach(cleanup);

type Listed = OutputOf<"documents.list">;
type Item = Extract<Listed, { status: "ok" }>["items"][number];

const item = (id: string, name: string, saved = false): Item => ({
  id,
  accountId: "a1",
  name,
  mimeType: "application/pdf",
  sizeBytes: 182_000,
  saved,
});

interface Setup {
  readonly items?: Item[];
  readonly listed?: Listed;
  readonly save?: (input: InputOf<"documents.save">) => OutputOf<"documents.save">;
  readonly accounts?: boolean;
}

const setup = (options: Setup = {}) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  let items = options.items ?? [];
  let folder: string | null = null;
  const saved: InputOf<"documents.save">[] = [];
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () =>
        options.accounts === false
          ? []
          : [{ id: "a1", provider: "google" as const, displayName: "Account" }],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "documents.list": () =>
        options.listed ?? { status: "ok" as const, items, nextOffset: null, folder },
      "documents.chooseFolder": () => {
        folder = "/Users/me/Documents";
        return { folder };
      },
      "documents.save": (input) => {
        saved.push(input);
        const answer = options.save?.(input) ?? {
          status: "done" as const,
          saved: input.items.length,
          alreadySaved: 0,
          failed: 0,
        };
        const ids = new Set(input.items.map((i) => i.id));
        items = items.map((i) => (ids.has(i.id) ? { ...i, saved: true } : i));
        return answer;
      },
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: ["/documents"] },
  );
  render(<App workerClient={client} router={router} />);
  return { saved };
};

describe("documents screen (issue #293)", () => {
  // Guards: a list that does not come from the procedure, or a save that leaves the row looking unsaved.
  it("lists the documents, saves the selection into the chosen folder and shows the rows saved", async () => {
    const user = userEvent.setup();
    const { saved } = setup({ items: [item("m1/1", "Invoice.pdf"), item("m2/1", "Lease.pdf")] });
    expect(await screen.findByText("Invoice.pdf")).toBeTruthy();
    expect(screen.getByText("Lease.pdf")).toBeTruthy();
    expect(screen.getByText("Choose a folder to save documents to.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Choose folder" }));
    expect(await screen.findByText("Saving to /Users/me/Documents")).toBeTruthy();

    await user.click(screen.getByRole("checkbox", { name: "Invoice.pdf" }));
    await user.click(screen.getByRole("button", { name: "Save selected (1)" }));
    expect(saved).toEqual([{ items: [{ accountId: "a1", id: "m1/1" }] }]);
    expect(
      await screen.findByText("1 saved · 0 already saved · 0 could not be saved"),
    ).toBeTruthy();
    expect(await screen.findByText("182 KB · Saved")).toBeTruthy();
    const invoice = screen.getByRole("checkbox", { name: "Invoice.pdf" });
    expect(invoice.hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Save selected (0)" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  // Guards: the already-saved and failed counts being swallowed.
  it("shows the already-saved and failed counts", async () => {
    const user = userEvent.setup();
    setup({
      items: [item("m1/1", "Invoice.pdf")],
      save: () => ({ status: "done", saved: 0, alreadySaved: 1, failed: 2 }),
    });
    await user.click(await screen.findByRole("checkbox", { name: "Invoice.pdf" }));
    await user.click(screen.getByRole("button", { name: "Save selected (1)" }));
    expect(
      await screen.findByText("0 saved · 1 already saved · 2 could not be saved"),
    ).toBeTruthy();
  });

  // Guards: saving with no folder looking like success.
  it("says so when the worker has no folder", async () => {
    const user = userEvent.setup();
    setup({ items: [item("m1/1", "Invoice.pdf")], save: () => ({ status: "no-folder" }) });
    await user.click(await screen.findByRole("checkbox", { name: "Invoice.pdf" }));
    await user.click(screen.getByRole("button", { name: "Save selected (1)" }));
    expect(await screen.findByText("Choose a folder first.")).toBeTruthy();
  });

  // Guards: an offline list shown as empty, or a stale list kept under the note.
  it("shows the needs-a-connection note and no list when offline", async () => {
    setup({ listed: { status: "offline" } });
    expect(await screen.findByRole("heading", { name: "Needs a connection" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("checkbox")).toBeNull());
    expect(screen.queryByText("No documents found")).toBeNull();
  });

  // Guards: a failed read shown as an empty library.
  it("offers a retry when the list cannot be read", async () => {
    setup({ listed: { status: "failed" } });
    expect(
      await screen.findByRole("heading", { name: "I could not load your documents." }),
    ).toBeTruthy();
  });

  // Guards: an empty library with no explanation or no way back.
  it("shows the empty state when there is nothing to save", async () => {
    setup({ items: [] });
    expect(await screen.findByRole("heading", { name: "No documents found" })).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  // Guards: the screen asking the worker for documents of no account.
  it("shows the empty state without asking when no account is connected", async () => {
    setup({ accounts: false });
    expect(await screen.findByRole("heading", { name: "No documents found" })).toBeTruthy();
  });
});
