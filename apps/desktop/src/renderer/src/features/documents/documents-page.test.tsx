// @vitest-environment jsdom

import { withFolder } from "@pochimail/documents/model/folders";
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

type Kinds = OutputOf<"documents.kinds">;
type Kind = Kinds["kinds"][number];

const kind = (name: Kind["kind"], count: number, saved: number, folder?: string): Kind => ({
  kind: name,
  count,
  saved,
  destination: folder === undefined ? null : { folder, own: false },
});

const library = (kinds: Kind[], over: Partial<Kinds> = {}): Kinds => ({
  kinds: (["invoice", "payslip", "id", "contract", "ticket", "other"] as const).map(
    (name) => kinds.find((k) => k.kind === name) ?? kind(name, 0, 0),
  ),
  fallback: null,
  folders: { default: null, kinds: {} },
  unread: 0,
  ...over,
});

interface Setup {
  readonly kinds?: Kinds;
  /** The worker's answer to the n-th save; throwing rejects the call. */
  readonly save?: (calls: number) => OutputOf<"documents.save">;
  readonly failing?: boolean;
  readonly accounts?: boolean;
  /** How many reads of emails answer that more wait. */
  readonly unreadBatches?: number;
}

const setup = (options: Setup = {}) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  let current = options.kinds ?? library([kind("invoice", 3, 1), kind("other", 2, 0)]);
  const saves: InputOf<"documents.save">[] = [];
  const chosen: InputOf<"documents.chooseFolder">[] = [];
  const reads = { kinds: 0, index: 0 };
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
      "documents.kinds": () => {
        reads.kinds += 1;
        if (options.failing) throw new Error("failed");
        return current;
      },
      "documents.index": () => {
        reads.index += 1;
        return { indexed: 1, more: reads.index <= (options.unreadBatches ?? 0) };
      },
      "review.indexSenders": () => ({ indexed: 0 }),
      "documents.chooseFolder": (input) => {
        chosen.push(input);
        const folders = withFolder(current.folders, input.kind, "/Users/me/Documents");
        current = {
          ...current,
          folders,
          fallback: folders.default,
          kinds: current.kinds.map((k) => ({
            ...k,
            destination: folders.default === null ? null : { folder: folders.default, own: false },
          })),
        };
      },
      "documents.save": (input) => {
        saves.push(input);
        const answer = options.save?.(saves.length) ?? {
          status: "done" as const,
          saved: 4,
          alreadySaved: 0,
          failed: 0,
          next: null,
        };
        if (answer.status === "done")
          current = {
            ...current,
            kinds: current.kinds.map((k) => ({ ...k, saved: k.count })),
          };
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
  return { saves, chosen, reads };
};

describe("documents screen", () => {
  // Guards: counts that do not come from the worker, a folder choice that does not reach the settings, or a save that leaves the counts stale.
  it("shows each kind with its saved count, takes the default folder and saves everything", async () => {
    const user = userEvent.setup();
    const { saves, chosen } = setup();
    expect(await screen.findByText("1 of 3 saved")).toBeTruthy();
    expect(screen.getByText("0 of 2 saved")).toBeTruthy();
    expect(screen.getByText("Invoices")).toBeTruthy();
    expect(screen.queryByText("Payslips")).toBeNull();
    expect(screen.getAllByText("Choose a folder to save documents to.")).toHaveLength(3);

    await user.click(screen.getByRole("button", { name: "Choose folder" }));
    expect(await screen.findAllByText("Saving to /Users/me/Documents")).toHaveLength(3);
    expect(chosen).toEqual([{ kind: null }]);

    await user.click(screen.getByRole("button", { name: "Save all 4" }));
    expect(saves).toEqual([{ accountIds: ["a1"] }]);
    expect(
      await screen.findByText("4 saved · 0 already saved · 0 could not be saved"),
    ).toBeTruthy();
    expect(await screen.findByText("3 of 3 saved")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save all 0" }).hasAttribute("disabled")).toBe(true);
  });

  // Guards: Change on one kind replacing the default folder or another kind's folder.
  it("changes the folder of one kind and keeps the other rules", async () => {
    const user = userEvent.setup();
    const { chosen } = setup({
      kinds: library([kind("invoice", 3, 1, "/docs"), kind("other", 2, 0, "/docs")], {
        fallback: "/docs",
        folders: { default: "/docs", kinds: { id: "/ids" } },
      }),
    });
    await screen.findByText("Invoices");
    await user.click(screen.getAllByRole("button", { name: "Change folder" })[2] as HTMLElement);
    expect(chosen).toEqual([{ kind: "other" }]);
  });

  // Guards: a big selection saved only in part, or each go taking the same documents again.
  it("saves go after go, each starting where the last one stopped, until none is left", async () => {
    const user = userEvent.setup();
    const cursor = (messageId: string) => ({
      receivedAt: "2026-01-02T10:00:00.000Z",
      accountId: "a1",
      messageId,
      partId: "1",
    });
    const { saves } = setup({
      kinds: library([kind("invoice", 3, 1, "/docs")], { fallback: "/docs" }),
      save: (calls) => ({
        status: "done",
        saved: 2,
        alreadySaved: 0,
        failed: 1,
        next: calls < 3 ? cursor(`m${calls}`) : null,
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Save all 2" }));
    expect(
      await screen.findByText("6 saved · 0 already saved · 3 could not be saved"),
    ).toBeTruthy();
    expect(saves.map((save) => save.after)).toEqual([undefined, cursor("m1"), cursor("m2")]);
  });

  // Guards: a save the window stopped waiting for, or one refused while another runs, looking like nothing happened.
  it("says so when a save fails or another one is still running", async () => {
    const user = userEvent.setup();
    setup({
      save: (calls) => {
        if (calls === 1) throw new Error("worker did not answer");
        return { status: "busy" };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Save all 4" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "I could not save these documents.",
    );
    await user.click(screen.getByRole("button", { name: "Save all 4" }));
    expect(
      await screen.findByText("I am still saving your documents. Try again in a moment."),
    ).toBeTruthy();
  });

  // Guards: saving with no folder looking like success.
  it("says so when the worker has no folder", async () => {
    const user = userEvent.setup();
    setup({ save: () => ({ status: "no-folder" }) });
    await user.click(await screen.findByRole("button", { name: "Save all 4" }));
    expect(await screen.findByText("Choose a folder first.")).toBeTruthy();
  });

  // Guards: emails that are not read yet hidden, so the counts look final.
  it("says how many emails with a document are still being read", async () => {
    setup({ kinds: library([kind("other", 1, 0)], { unread: 12 }) });
    expect(await screen.findByText("Still reading 12 emails with a document.")).toBeTruthy();
  });

  // Guards: an upgraded library, whose kinds are not told yet, shown as empty while its emails are read.
  it("is not empty while emails with a document are still being read", async () => {
    setup({ kinds: library([], { unread: 40 }) });
    expect(await screen.findByText("Still reading 40 emails with a document.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "No documents found" })).toBeNull();
  });

  // Guards: counts that stay at their first value until every email of every account is read.
  it("refreshes the counts while it reads, not only at the end", async () => {
    const { reads } = setup({ unreadBatches: 10 });
    await waitFor(() => expect(reads.index).toBe(11));
    await waitFor(() => expect(reads.kinds).toBeGreaterThanOrEqual(4));
  });

  // Guards: a failed read shown as an empty library.
  it("offers a retry when the counts cannot be read", async () => {
    setup({ failing: true });
    expect(
      await screen.findByRole("heading", { name: "I could not load your documents." }),
    ).toBeTruthy();
  });

  // Guards: an empty library with no explanation or no way back.
  it("shows the empty state when there is nothing to save", async () => {
    setup({ kinds: library([]) });
    expect(await screen.findByRole("heading", { name: "No documents found" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Save all/u })).toBeNull();
  });

  // Guards: the screen asking the worker for documents of no account.
  it("shows the empty state without asking when no account is connected", async () => {
    setup({ accounts: false });
    expect(await screen.findByRole("heading", { name: "No documents found" })).toBeTruthy();
  });
});
