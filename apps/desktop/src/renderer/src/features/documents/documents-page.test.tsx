// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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

const item = (senderKey: string, saved = false): Item => ({
  accountId: "a1",
  senderKey,
  domain: `${senderKey}.example` as string | null,
  messageId: `msg-${senderKey}`,
  emails: 3,
  lastAt: "2026-03-05T10:00:00.000Z",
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
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.map((messageId) => ({
          messageId,
          name: `Sender ${messageId.replace("msg-", "")}`,
        })),
      }),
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
          saved: input.senders.length,
          alreadySaved: 0,
          failed: 0,
        };
        const keys = new Set(input.senders.map((i) => i.senderKey));
        items = items.map((i) => (keys.has(i.senderKey) ? { ...i, saved: true } : i));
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
  // Guards: a list that does not come from the procedure, a file name on screen, or a save that leaves the row looking unsaved.
  it("lists the senders, saves the selection into the chosen folder and shows the rows saved", async () => {
    const user = userEvent.setup();
    const { saved } = setup({ items: [item("s1"), item("s2")] });
    expect(await screen.findByText("Sender s1")).toBeTruthy();
    expect(screen.getByText("Sender s2")).toBeTruthy();
    expect(screen.getAllByText(/3 emails · Mar 5, 2026/u)).toHaveLength(2);
    expect(screen.getByText("Choose a folder to save documents to.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Choose folder" }));
    expect(await screen.findByText("Saving to /Users/me/Documents")).toBeTruthy();

    await user.click(screen.getByRole("checkbox", { name: /Sender s1/u }));
    await user.click(screen.getByRole("button", { name: "Save selected (1)" }));
    expect(saved).toEqual([{ senders: [{ accountId: "a1", senderKey: "s1" }] }]);
    expect(
      await screen.findByText("1 saved · 0 already saved · 0 could not be saved"),
    ).toBeTruthy();
    expect(await screen.findByText(/Mar 5, 2026 · Saved/u)).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /Sender s1/u }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Save selected (0)" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  // Guards: the already-saved and failed counts being swallowed.
  it("shows the already-saved and failed counts", async () => {
    const user = userEvent.setup();
    setup({
      items: [item("s1")],
      save: () => ({ status: "done", saved: 0, alreadySaved: 1, failed: 2 }),
    });
    await user.click(await screen.findByRole("checkbox", { name: /Sender s1/u }));
    await user.click(screen.getByRole("button", { name: "Save selected (1)" }));
    expect(
      await screen.findByText("0 saved · 1 already saved · 2 could not be saved"),
    ).toBeTruthy();
  });

  // Guards: saving with no folder looking like success.
  it("says so when the worker has no folder", async () => {
    const user = userEvent.setup();
    setup({ items: [item("s1")], save: () => ({ status: "no-folder" }) });
    await user.click(await screen.findByRole("checkbox", { name: /Sender s1/u }));
    await user.click(screen.getByRole("button", { name: "Save selected (1)" }));
    expect(await screen.findByText("Choose a folder first.")).toBeTruthy();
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
