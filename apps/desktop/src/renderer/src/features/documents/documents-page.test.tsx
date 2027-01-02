// @vitest-environment jsdom

import { withFolder } from "@pochimail/documents/model/folders";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "pochimail");
});

type Kinds = OutputOf<"documents.kinds">;
type Kind = Kinds["kinds"][number];

const kind = (
  name: Kind["kind"],
  count: number,
  saved: number,
  destination: Kind["destination"] = null,
): Kind => ({ kind: name, count, saved, destination });

const library = (kinds: Kind[], over: Partial<Kinds> = {}): Kinds => ({
  kinds: (["invoice", "payslip", "id", "contract", "ticket", "other"] as const).map(
    (name) => kinds.find((k) => k.kind === name) ?? kind(name, 0, 0),
  ),
  fallback: "/docs",
  folders: { default: "/docs", kinds: {} },
  unread: 0,
  unreachable: null,
  ...over,
});

type DocumentFile = OutputOf<"documents.files">["files"][number];

const file = (domain: string, receivedAt: string, over: Partial<DocumentFile> = {}) => ({
  id: `${domain.split(".")[0]}${receivedAt.slice(5, 7)}/1`,
  accountId: "a1",
  domain,
  kind: "invoice" as const,
  receivedAt,
  saved: false,
  path: null,
  ...over,
});

const FILES: readonly DocumentFile[] = [
  file("harbor.example", "2026-11-12T09:00:00.000Z"),
  file("atlas.example", "2026-11-02T09:00:00.000Z", { saved: true, path: "/finance/atlas.pdf" }),
  file("harbor.example", "2025-03-02T09:00:00.000Z"),
];

const own = (folder: string) => ({ folder, own: true });
const shared = (folder: string) => ({ folder, own: false });

interface Setup {
  /** False where nothing on this computer could open an email. */
  readonly openable?: boolean;
  readonly kinds?: Kinds;
  readonly save?: (calls: number) => OutputOf<"documents.save">;
  readonly folderFails?: boolean;
  readonly failing?: boolean;
  readonly failsReadAfterSave?: boolean;
  readonly accounts?: boolean;
  readonly hidden?: number;
  readonly provider?: "gmail" | "graph";
  readonly namesPending?: boolean;
  /** A second account, signed out. */
  readonly oneSignedOut?: boolean;
  readonly files?: (calls: number, offset: number) => OutputOf<"documents.files">;
  readonly index?: (calls: number) => Promise<OutputOf<"documents.index">>;
}

const setup = (options: Setup = {}) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const current: { kinds: Kinds } = {
    kinds:
      options.kinds ??
      library([
        kind("invoice", 3, 1, own("/finance")),
        kind("ticket", 2, 0, shared("/docs")),
        kind("payslip", 4, 4, own("/pay")),
      ]),
  };
  const saves: InputOf<"documents.save">[] = [];
  const asked: InputOf<"documents.files">[] = [];
  const chosen: InputOf<"documents.chooseFolder">[] = [];
  const shows: InputOf<"documents.showHidden">[] = [];
  const hides: InputOf<"documents.hideSmallPictures">[] = [];
  let indexCalls = 0;
  const emails: InputOf<"accounts.openEmail">[] = [];
  const other: { lastHide: OutputOf<"documents.otherTypes">["lastHide"] } = { lastHide: null };
  let failed = false;
  let listed = 0;
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "accounts.list": () =>
        options.accounts === false
          ? []
          : [
              {
                id: "a1",
                provider: options.provider ?? "gmail",
                displayName: "owner@example.test",
              },
              ...(options.oneSignedOut
                ? [{ id: "a2", provider: "graph", displayName: "ann@work.example.test" }]
                : []),
            ],
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: true,
        needsReauth: options.oneSignedOut
          ? [{ accountId: "a2", provider: "graph", reason: "auth-expired" }]
          : [],
      }),
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "documents.kinds": () => {
        const failsNow = options.failsReadAfterSave === true && saves.length === 1 && !failed;
        if (options.failing || failsNow) {
          failed = true;
          throw new Error("failed");
        }
        return current.kinds;
      },
      "documents.otherTypes": () => ({
        counts: {
          "small-picture": other.lastHide === null ? 3 : 0,
          pdf: 2,
          image: 0,
          spreadsheet: 1,
          archive: 0,
          other: 0,
        },
        hidden: options.hidden ?? other.lastHide?.count ?? 0,
        lastHide: other.lastHide,
      }),
      "documents.hideSmallPictures": (input) => {
        hides.push(input);
        other.lastHide = { at: "2026-12-06T10:00:00.000Z", count: 3 };
        return other.lastHide;
      },
      "documents.showHidden": (input) => {
        shows.push(input);
        other.lastHide = null;
        return { count: 3 };
      },
      "documents.files": (input) => {
        asked.push(input);
        listed += 1;
        return (
          options.files?.(listed, input.offset ?? 0) ?? { files: [...FILES], nextOffset: null }
        );
      },
      "documents.index": () => {
        indexCalls += 1;
        return options.index?.(indexCalls) ?? { indexed: 0, more: false };
      },
      "accounts.openableEmail": () => (options.openable === false ? [] : ["a1"]),
      "accounts.openEmail": (input) => {
        emails.push(input);
        return { opened: true };
      },
      "review.senderNames": ({ messageIds }) => {
        const answer = {
          status: "ok" as const,
          names: messageIds.map((messageId) => ({
            messageId,
            name: messageId.includes("harbor") ? "Harbor Energy" : "Atlas Water",
          })),
        };
        return options.namesPending ? new Promise<typeof answer>(() => {}) : answer;
      },
      "documents.chooseFolder": (input) => {
        chosen.push(input);
        if (options.folderFails) throw new Error("not kept");
        current.kinds = {
          ...current.kinds,
          folders: withFolder(current.kinds.folders, input.kind, "/Users/me/Documents"),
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
          current.kinds = {
            ...current.kinds,
            kinds: current.kinds.kinds.map((k) => ({ ...k, saved: k.count })),
          };
        return answer;
      },
      "settings.get": () => ({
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
  return { saves, asked, chosen, router, hides, shows, emails, indexCalls: () => indexCalls };
};

const page = () => screen.getByRole("main");

const bridge = (over: Record<string, unknown> = {}) => {
  const api = {
    showInFinder: vi.fn(async () => undefined),
    onOpenScreen: () => () => undefined,
    ...over,
  };
  Object.assign(window, { pochimail: api });
  return api;
};

const saveOne = "Save the document from Harbor Energy";
const rowsOf = (month: string) =>
  within(screen.getByRole("region", { name: month })).getAllByRole("listitem");
const harborRow = async () =>
  (await screen.findAllByRole("button", { name: saveOne }))[0] as HTMLElement;

describe("documents screen", () => {
  // Guards: one signed-out account taking the save button away from the accounts that still read.
  it("keeps the save button while one account is signed out, and offers to reconnect it", async () => {
    setup({ oneSignedOut: true });
    await screen.findByRole("button", { name: "Reconnect Outlook" });
    expect(await screen.findByRole("button", { name: "Save 4 documents" })).toBeTruthy();
    expect(page().textContent).toContain("ann@work.example.test signed out");
  });

  // Guards: a second Pochi, a line without its number, or more than one filled button.
  it("says how many documents are not saved, with one button to save them", async () => {
    setup();
    expect(await screen.findByText("4 documents not saved")).toBeTruthy();
    expect(page().querySelectorAll('[data-slot="pochi-presence"]')).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Save 4 documents" })).toBeTruthy();
    expect(page().querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
  });

  // Guards: a tab without its count, a kind with nothing in it that can be opened, or a selection nobody can hear.
  it("has a tab per kind with its count, and says where the shown kind is saved", async () => {
    setup();
    const invoices = await screen.findByRole("tab", { name: /^Invoices 3$/u });
    expect(invoices.getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("tab")).toHaveLength(6);
    expect(screen.getByRole("tab", { name: /^IDs 0$/u }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Saving to /finance")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Change the folder for Invoices" })).toBeTruthy();
  });

  // Guards: a long path shown whole, a Windows path read as one name, a full path out of a screen reader's reach, or a folder control that changes nothing.
  it("shows where files go from the folder's start to its last name, and Choose folder… changes the default", async () => {
    const user = userEvent.setup();
    const { chosen } = setup({
      kinds: library([kind("invoice", 3, 1)], { fallback: "C:\\Users\\me\\Documents\\Pochimail" }),
    });
    const trail = (await screen.findByText("Files go to")).nextElementSibling;
    expect(trail?.getAttribute("title")).toBe("C:\\Users\\me\\Documents\\Pochimail");
    expect(trail?.querySelector("span[aria-hidden]")?.textContent).toBe("C:Users…Pochimail");
    expect(trail?.querySelector(".sr-only")?.textContent).toBe(
      "C:\\Users\\me\\Documents\\Pochimail",
    );
    await user.click(screen.getByRole("button", { name: "Choose folder…" }));
    expect(chosen).toEqual([{ kind: null }]);
  });

  // Guards: a document under the wrong month, a row without sender, date or state, or an older year out of reach.
  it("lists the documents under their month with sender, date and state", async () => {
    setup();
    await screen.findByRole("heading", { name: "November 2026" });
    await harborRow();
    const [harbor, atlas] = rowsOf("November 2026");
    expect(harbor?.textContent).toContain("Harbor Energy");
    expect(harbor?.textContent).toContain("Nov 12");
    expect(harbor?.textContent).toContain("Not saved");
    expect(atlas?.textContent).toContain("Atlas Water");
    expect(atlas?.textContent).toContain("Saved");
    expect(within(atlas as HTMLElement).queryByRole("button", { name: /^Save/u })).toBeNull();
    expect(rowsOf("March 2025")).toHaveLength(1);
  });

  // Guards: a failed read that looks like reading forever, locks the rows already listed, or cannot be tried again.
  it("says a read failed, keeps the rows savable and reads again on Try again", async () => {
    const user = userEvent.setup();
    const { indexCalls } = setup({
      kinds: library([kind("invoice", 3, 1, own("/finance"))], { unread: 5 }),
      index: async (calls) => {
        if (calls === 1) throw new Error("offline");
        return { indexed: 0, more: false };
      },
    });
    expect(await screen.findByText("I couldn’t read your documents.")).toBeTruthy();
    expect((await harborRow()).hasAttribute("disabled")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(indexCalls()).toBe(2));
    await waitFor(() => expect(screen.queryByText("I couldn’t read your documents.")).toBeNull());
  });

  // Guards: a long list cut off with no way to the rest, or a next page replacing the first.
  it("adds the next page under the first with Show more", async () => {
    const user = userEvent.setup();
    const { asked } = setup({
      files: (_, offset) =>
        offset === 0
          ? { files: FILES.slice(0, 2), nextOffset: 50 }
          : { files: FILES.slice(2), nextOffset: null },
    });
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await screen.findByRole("heading", { name: "March 2025" });
    expect(screen.getByRole("heading", { name: "November 2026" })).toBeTruthy();
    expect(asked.map((input) => input.offset)).toEqual([0, 50]);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  // Guards: a row that leaves the app on a click, a panel without its folder or actions, a failure that stays silent, or focus lost on close.
  it("opens a row in a panel, where a saved file is shown in its folder or its email opened", async () => {
    const user = userEvent.setup();
    const { showInFinder } = bridge({
      showInFinder: vi.fn(async () => Promise.reject(new Error("moved"))),
    });
    const { emails } = setup();
    const row = await screen.findByRole("button", { name: "Details: Atlas Water" });
    await user.click(row);
    expect(showInFinder).not.toHaveBeenCalled();
    const panel = within(screen.getByRole("dialog", { name: "Atlas Water" }));
    expect(panel.getAllByRole("listitem").map((fact) => fact.textContent)).toEqual([
      "Folder/finance",
      "FileSaved",
    ]);
    expect(panel.queryByRole("button", { name: "Save" })).toBeNull();
    await user.click(panel.getByRole("button", { name: "Show in folder" }));
    expect(showInFinder).toHaveBeenCalledWith("/finance/atlas.pdf");
    expect(await screen.findByText(/I couldn’t show that file/)).toBeTruthy();
    await user.click(panel.getByRole("button", { name: "Open email" }));
    await waitFor(() => expect(emails).toHaveLength(1));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(row);
  });

  // Guards: a panel with a blank title and no accessible name while sender names are still being read.
  it("names the panel before the sender's name is read", async () => {
    const user = userEvent.setup();
    bridge();
    setup({
      namesPending: true,
      files: () => ({
        files: [file("harbor.example", "2026-11-12T09:00:00.000Z", { domain: null })],
        nextOffset: null,
      }),
    });
    const month = await screen.findByRole("region", { name: "November 2026" });
    const [row] = within(month).getAllByRole("button");
    await user.click(row as HTMLElement);
    expect(screen.getByRole("dialog", { name: "Unknown sender" })).toBeTruthy();
  });

  // Guards: a row or its Save button whose name has a blank where the sender should be, while names are still being read.
  it("names a row's buttons before the sender's name is read", async () => {
    bridge();
    setup({
      namesPending: true,
      files: () => ({
        files: [file("harbor.example", "2026-11-12T09:00:00.000Z", { domain: null })],
        nextOffset: null,
      }),
    });
    const month = await screen.findByRole("region", { name: "November 2026" });
    const names = within(month)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));
    expect(names).toHaveLength(2);
    for (const name of names) expect(name).toContain("Unknown sender");
  });

  // Guards: a file saved with no known path offered for saving again, or shown in a folder it may not be in.
  it("offers neither Save nor the folder for a saved file with no path", async () => {
    const user = userEvent.setup();
    bridge();
    setup({
      files: () => ({
        files: [file("atlas.example", "2026-11-02T09:00:00.000Z", { saved: true })],
        nextOffset: null,
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Details: Atlas Water" }));
    const panel = within(screen.getByRole("dialog", { name: "Atlas Water" }));
    expect(panel.getAllByRole("listitem").map((fact) => fact.textContent)).toEqual(["FileSaved"]);
    expect(panel.queryByRole("button", { name: /^(Save|Show in folder)$/u })).toBeNull();
    expect(await panel.findByRole("button", { name: "Open email" })).toBeTruthy();
  });

  // Guards: the panel of an unsaved file saving another one, or staying unsaved after it was saved.
  it("saves an unsaved document from its panel", async () => {
    const user = userEvent.setup();
    bridge();
    const { saves } = setup();
    const [row] = await screen.findAllByRole("button", { name: "Details: Harbor Energy" });
    await user.click(row as HTMLElement);
    const panel = within(screen.getByRole("dialog", { name: "Harbor Energy" }));
    expect(panel.queryByRole("button", { name: "Show in folder" })).toBeNull();
    await user.click(panel.getByRole("button", { name: "Save" }));
    expect(saves).toEqual([{ accountIds: ["a1"], fileId: "harbor11/1" }]);
  });

  // Guards: a button that could open nothing, on a computer with no mail app and no web page.
  it("offers no button where the email cannot be opened", async () => {
    const user = userEvent.setup();
    bridge();
    setup({ openable: false });
    await user.click(await screen.findByRole("button", { name: "Details: Atlas Water" }));
    const panel = within(screen.getByRole("dialog", { name: "Atlas Water" }));
    expect(panel.getByRole("button", { name: "Show in folder" })).toBeTruthy();
    expect(panel.queryByRole("button", { name: "Open email" })).toBeNull();
  });

  // Guards: a row's Save reaching other documents, or also opening the email.
  it("saves only the row's document", async () => {
    const user = userEvent.setup();
    bridge();
    const { saves, emails } = setup();
    await user.click(await harborRow());
    expect(saves).toEqual([{ accountIds: ["a1"], fileId: "harbor11/1" }]);
    expect(await screen.findByText("Saved 4 documents.")).toBeTruthy();
    expect(emails).toEqual([]);
  });

  // Guards: Save all writing before the person has seen where each kind goes, or two destinations shown as one.
  it("confirms by destination, then saves everything and celebrates with copies, not changes", async () => {
    const user = userEvent.setup();
    const { saves } = setup({
      kinds: library([
        kind("invoice", 34, 0, own("/finance")),
        kind("contract", 2, 0, shared("/docs")),
        kind("ticket", 9, 0, shared("/docs")),
      ]),
    });
    await user.click(await screen.findByRole("button", { name: "Save 45 documents" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Save 45 documents to this computer?")).toBeTruthy();
    expect(within(dialog).getByTitle("/finance")).toBeTruthy();
    expect(within(dialog).getByText("Invoices 34")).toBeTruthy();
    expect(within(dialog).getByText("Contracts 2, Tickets 9")).toBeTruthy();
    expect(saves).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Save 45 documents" }));
    expect(saves).toEqual([{ accountIds: ["a1"] }]);
    expect(await screen.findByText("Saved 4 documents.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Guards: pictures hidden before the person confirmed, or Show them again undoing another hide.
  it("offers to hide the small pictures on Other, only once confirmed, with a way back", async () => {
    const user = userEvent.setup();
    const { hides, shows } = setup({
      kinds: library([
        kind("invoice", 3, 1, own("/finance")),
        kind("other", 6, 0, shared("/docs")),
      ]),
    });
    await user.click(await screen.findByRole("tab", { name: /^Other \d/u }));
    await user.click(await screen.findByRole("button", { name: "Hide 3 small pictures" }));
    expect(hides).toEqual([]);
    const confirm = await screen.findByRole("dialog", { name: "Hide 3 small pictures?" });
    expect(within(confirm).getByText(/Nothing changes in your email/u)).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Hide 3 small pictures" }));
    expect(hides).toEqual([{ accountIds: ["a1"] }]);
    expect(await screen.findByText("3 small pictures hidden.")).toBeTruthy();

    await user.click(await screen.findByRole("button", { name: "Show them again" }));
    expect(shows).toEqual([{ accountIds: ["a1"], at: "2026-12-06T10:00:00.000Z" }]);
    await vi.waitFor(() => expect(screen.queryByText("3 small pictures hidden.")).toBeNull());
  });

  // Guards: Save all quietly leaving hidden pictures out.
  it("says in the save confirmation how many hidden pictures are left out", async () => {
    const user = userEvent.setup();
    setup({ hidden: 2 });
    await user.click(await screen.findByRole("button", { name: "Save 4 documents" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("2 hidden small pictures are left out.")).toBeTruthy();
  });

  // Guards: a missing folder answered with a save that fails, and Change on one kind replacing the others.
  it("asks for a folder first, and changes one kind's folder without the others", async () => {
    const user = userEvent.setup();
    const { chosen } = setup({
      kinds: library([kind("invoice", 3, 0), kind("ticket", 2, 0, shared("/docs"))], {
        fallback: null,
        folders: { default: null, kinds: { id: "/ids" } },
      }),
    });
    expect(await screen.findByText("5 documents not saved. Choose a folder.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Choose folder" }));
    expect(chosen).toEqual([{ kind: null }]);
    await user.click(await screen.findByRole("tab", { name: /^Tickets \d/u }));
    await user.click(screen.getByRole("button", { name: "Change the folder for Tickets" }));
    expect(chosen[1]).toEqual({ kind: "ticket" });
  });

  // Guards: the shown kind living in component state (a reload would lose it), or one the worker is not asked for.
  it("keeps the shown kind in the address and asks for it", async () => {
    const user = userEvent.setup();
    const { asked, router } = setup();
    await user.click(await screen.findByRole("tab", { name: /^Tickets \d/u }));
    expect(router.state.location.search).toMatchObject({ kind: "ticket" });
    await vi.waitFor(() => expect(asked.at(-1)).toMatchObject({ kind: "ticket" }));
  });

  // Guards: a folder that is gone looking fine, saves started into it, or Choose again choosing for the wrong kind.
  it("says when the folder can't be reached, keeps the counts, and holds every save", async () => {
    const user = userEvent.setup();
    const { chosen, saves } = setup({
      kinds: library(
        [
          kind("invoice", 3, 1, own("/Volumes/Backup/Pochimail")),
          kind("ticket", 2, 0, shared("/docs")),
        ],
        { unreachable: { folder: "/Volumes/Backup/Pochimail", kind: "invoice" } },
      ),
    });
    expect(await screen.findByText("I can’t reach your folder, so saving waits.")).toBeTruthy();
    expect(await screen.findByText("Can’t reach")).toBeTruthy();
    expect(screen.getByText(/^The folder \/Volumes\/…\/Pochimail isn’t there\./u)).toBeTruthy();
    expect(screen.getByText(/1 saved file is safe/u, { ignore: ".sr-only" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /^Invoices 3/u })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Save \d/u })).toBeNull();
    const held = await screen.findAllByRole("button", { name: saveOne });
    for (const button of held) expect((button as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getAllByRole("button", { name: "Choose again…" })[0] as HTMLElement);
    expect(chosen).toEqual([{ kind: "invoice" }]);
    expect(saves).toEqual([]);
  });

  // Guards: a mailbox still being read looking empty, or zero announced as news.
  it("says it is reading while no document is counted yet", async () => {
    setup({ kinds: library([], { unread: 1200 }) });
    expect(await screen.findByText("Reading 1,200 emails with a document")).toBeTruthy();
    const next = await screen.findByRole("region", { name: "When the read ends" });
    expect(screen.queryByRole("button", { name: /^Save/u })).toBeNull();
    expect(within(next).getByText("1,200 emails with a document left")).toBeTruthy();
    expect(within(next).getByRole("listitem", { current: "step" }).textContent).toContain(
      "I read your email",
    );
  });

  // Guards: a page that ends blank before the first document, or a second way on beside the folder control.
  it("shows what will appear when nothing is found yet", async () => {
    setup({ kinds: library([]) });
    const empty = await screen.findByRole("region", { name: "Your documents appear here" });
    expect(within(empty).queryByRole("button")).toBeNull();
    expect(page().querySelector('[data-slot="masthead"]')?.getAttribute("data-u")).toBe(
      "documents",
    );
  });

  // Guards: saving everything before the read ends, or a listed row locked until it does.
  it("holds Save all while reading and lets a listed row be saved", async () => {
    setup({ kinds: library([kind("invoice", 3, 1, own("/finance"))], { unread: 1200 }) });
    expect(
      await screen.findByText("3 documents found so far. You can save them all once I finish."),
    ).toBeTruthy();
    const held = await screen.findAllByRole("button", { name: saveOne });
    expect(held.some((button) => button.hasAttribute("disabled"))).toBe(false);
    expect(screen.queryByRole("button", { name: /^Save \d/u })).toBeNull();
  });

  it("sleeps when everything is saved and when there is nothing yet", async () => {
    setup({ kinds: library([kind("invoice", 3, 3, own("/finance"))]) });
    expect(await screen.findByText("All saved")).toBeTruthy();
    expect(page().querySelector('[data-slot="pochi-presence"]')?.getAttribute("data-state")).toBe(
      "sleepy",
    );
    cleanup();
    setup({ kinds: library([]) });
    expect(await screen.findByText("No documents yet")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  // Guards: a failed read shown as an empty library, or a failed save looking like success.
  it("offers a retry when the counts cannot be read", async () => {
    setup({ failing: true });
    expect(await screen.findByText("I couldn’t read your documents.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  // Guards: a failed refresh hiding the library already on screen, or a Retry that does not bring the counts back.
  it("keeps the library when a refresh fails, and Try again reads the counts again", async () => {
    const user = userEvent.setup();
    setup({
      failsReadAfterSave: true,
      save: () => ({ status: "done", saved: 0, alreadySaved: 0, failed: 0, next: null }),
    });
    await user.click(await harborRow());
    expect(await screen.findByText("I couldn’t read your documents.")).toBeTruthy();
    expect(screen.getByRole("tablist")).toBeTruthy();
    const again = screen.getByRole("button", { name: "Try again" });
    await vi.waitFor(() => expect(again.hasAttribute("disabled")).toBe(false));
    await user.click(again);
    await vi.waitFor(() =>
      expect(screen.queryByText("I couldn’t read your documents.")).toBeNull(),
    );
    expect(screen.getByRole("tablist")).toBeTruthy();
  });

  it("says what went wrong when a save fails or has no folder", async () => {
    const user = userEvent.setup();
    setup({ save: () => ({ status: "failed" }) });
    await user.click(await screen.findByRole("button", { name: "Save 4 documents" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Save 4 documents" }),
    );
    expect(await screen.findByText("I could not save these documents.")).toBeTruthy();
  });

  // Guards: a save the window stopped waiting for showing nothing, or Try again only reading the counts.
  it("says so when a save is rejected, and Try again runs the same save again", async () => {
    const user = userEvent.setup();
    const { saves } = setup({
      save: (calls) => {
        if (calls === 1) throw new Error("worker did not answer");
        return { status: "done", saved: 4, alreadySaved: 0, failed: 0, next: null };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Save 4 documents" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Save 4 documents" }),
    );
    expect(await screen.findByText("I could not save these documents.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Saved 4 documents.")).toBeTruthy();
    expect(saves.map((save) => save.accountIds)).toEqual([["a1"], ["a1"]]);
  });

  // Guards: the last save's answer staying on screen after the person moved on, hiding the next Save.
  it("lets the last answer go once the shown kind changes", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await harborRow());
    const saved = "Saved 4 documents.";
    expect(await screen.findByText(saved)).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: /^Tickets \d/u }));
    await vi.waitFor(() => expect(screen.queryByText(saved)).toBeNull());
  });

  // Guards: a folder the worker could not keep looking chosen, or its message outliving a move to another kind.
  it("says so when the chosen folder could not be kept", async () => {
    const user = userEvent.setup();
    setup({ folderFails: true });
    await user.click(await screen.findByRole("button", { name: "Change the folder for Invoices" }));
    expect(await screen.findByText("I could not keep that folder. Choose it again.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose folder" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Choose again…" }).parentElement?.className,
    ).toContain("border-dashed");
    await user.click(screen.getByRole("tab", { name: /^Tickets \d/u }));
    await vi.waitFor(() =>
      expect(screen.queryByText("I could not keep that folder. Choose it again.")).toBeNull(),
    );
  });

  // Guards: a list that failed to load looking like an empty kind, with no way to try again.
  it("says when the list cannot be read, and reads it again", async () => {
    const user = userEvent.setup();
    const { asked } = setup({
      files: (calls) => {
        if (calls === 1) throw new Error("failed");
        return { files: [...FILES], nextOffset: null };
      },
    });
    await screen.findByText("I couldn’t read your documents.", undefined, { timeout: 10_000 });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "November 2026" })).toBeTruthy();
    expect(asked.length).toBeGreaterThan(1);
  });

  // Guards: a read that stops after one batch, or keeps asking the worker after the screen is gone.
  it("reads batch after batch, and asks for no more once the screen is left", async () => {
    const waiting: (() => void)[] = [];
    const { router, indexCalls } = setup({
      index: () =>
        new Promise((resolve) => waiting.push(() => resolve({ indexed: 0, more: true }))),
    });
    await waitFor(() => expect(waiting).toHaveLength(1));
    waiting.shift()?.();
    await waitFor(() => expect(indexCalls()).toBe(2));

    await act(() => router.navigate({ to: "/settings" }));
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    const answerAll = async () => {
      for (const answer of waiting.splice(0)) answer();
      await new Promise((resolve) => setTimeout(resolve, 50));
    };
    await act(answerAll);
    const asked = indexCalls();
    await act(answerAll);

    expect(indexCalls()).toBe(asked);
  });

  // Guards: the screen asking the worker for documents of no account.
  it("asks for no document when no account is connected", async () => {
    setup({ accounts: false });
    expect(await screen.findByText("No account connected")).toBeTruthy();
  });
});
