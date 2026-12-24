// @vitest-environment jsdom

import { withFolder } from "@pochimail/documents/model/folders";
import { act, cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

vi.mock("./render-thumbnail.ts", () => ({
  renderThumbnail: async () => "data:image/png;base64,AAAA",
}));

configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "pochimail");
});

type Kinds = OutputOf<"documents.kinds">;
type Kind = Kinds["kinds"][number];
type Issuers = OutputOf<"documents.issuers">;
type Issuer = Issuers["issuers"][number];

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

const months = (counts: Record<number, [number, number]>) =>
  Array.from({ length: 12 }, (_, i) => {
    const [count, saved] = counts[i] ?? [0, 0];
    return { count, saved };
  });

const issuer = (domain: string, over: Partial<Issuer> = {}): Issuer => ({
  domain,
  count: 3,
  saved: 1,
  bytes: 2_400_000,
  months: months({ 2: [2, 1], 10: [1, 0] }),
  newest: { accountId: "a1", messageId: `msg-${domain}` },
  preview: null,
  ...over,
});

type DocumentFile = OutputOf<"documents.files">["files"][number];

const file = (domain: string, receivedAt: string, over: Partial<DocumentFile> = {}) => ({
  id: `${domain.slice(0, 2)}${receivedAt.slice(5, 7)}/1`,
  accountId: "a1",
  kind: "invoice" as const,
  domain,
  receivedAt,
  sizeBytes: 84_000,
  mimeType: "application/pdf",
  extension: "pdf",
  name: null,
  duplicates: 0,
  saved: false,
  path: null,
  ...over,
});

const FILES: readonly DocumentFile[] = [
  file("harbor.example", "2026-11-12T09:00:00.000Z"),
  file("harbor.example", "2026-10-11T09:00:00.000Z", {
    saved: true,
    duplicates: 1,
    path: "/finance/harbor.pdf",
  }),
  file("atlas.example", "2026-03-02T09:00:00.000Z", {
    saved: true,
    mimeType: "image/png",
    extension: "png",
  }),
];

const own = (folder: string) => ({ folder, own: true });
const shared = (folder: string) => ({ folder, own: false });

interface Setup {
  readonly kinds?: Kinds;
  readonly issuers?: Issuers;
  readonly save?: (calls: number) => OutputOf<"documents.save">;
  readonly folderFails?: boolean;
  readonly failing?: boolean;
  readonly failingRead?: number;
  readonly accounts?: boolean;
  readonly hidden?: number;
  readonly provider?: "google" | "microsoft";
  readonly files?: readonly DocumentFile[];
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
  const asked: InputOf<"documents.issuers">[] = [];
  const chosen: InputOf<"documents.chooseFolder">[] = [];
  const shows: InputOf<"documents.showHidden">[] = [];
  const hides: InputOf<"documents.hideSmallPictures">[] = [];
  let indexCalls = 0;
  const other: { lastHide: OutputOf<"documents.otherTypes">["lastHide"] } = { lastHide: null };
  let reads = 0;
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () =>
        options.accounts === false
          ? []
          : [
              {
                id: "a1",
                provider: options.provider ?? "google",
                displayName: "owner@example.test",
              },
            ],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "documents.kinds": () => {
        reads += 1;
        if (options.failing || reads === options.failingRead) throw new Error("failed");
        return current.kinds;
      },
      "documents.issuers": (input) => {
        asked.push(input);
        return (
          options.issuers ?? {
            years: [
              { year: "2026", count: 3 },
              { year: "2025", count: 1 },
            ],
            year: input.year ?? "2026",
            issuers: [issuer("harbor.example"), issuer("atlas.example", { count: 1, saved: 1 })],
            nextOffset: null,
          }
        );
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
      "documents.files": ({ domain }) => ({
        files: (options.files ?? FILES).filter((file) => file.domain === domain),
        nextOffset: null,
      }),
      "documents.preview": () => ({ status: "ok" as const, base64: "AAAA" }),
      "documents.index": () => {
        indexCalls += 1;
        return options.index?.(indexCalls) ?? { indexed: 0, more: false };
      },
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.map((messageId) => ({
          messageId,
          name: messageId.includes("harbor") ? "Harbor Energy" : "Atlas Water",
        })),
      }),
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
  return { saves, asked, chosen, router, hides, shows, indexCalls: () => indexCalls };
};

const page = () => screen.getByRole("main");

describe("documents screen", () => {
  // Guards: a second Pochi, a line without its number or reason, or a count the worker did not give.
  it("has one Pochi who says how many are only in Gmail and why he would save them", async () => {
    setup();
    expect(
      await screen.findByText("4 documents are only in Gmail. I’d save them where each kind goes."),
    ).toBeTruthy();
    expect(page().querySelectorAll('[data-slot="pochi-presence"]')).toHaveLength(1);
    expect(screen.getByText("9 documents found in your email")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save all 4" })).toBeTruthy();
  });

  // Guards: a card without its numbers or folder, a kind with nothing in it that can be opened, or a pressed state nobody can hear.
  it("shows each kind with its count, saved count and folder, and presses the one shown", async () => {
    setup();
    const invoices = await screen.findByRole("button", { name: /^Invoices \d/u });
    expect(invoices.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("1 of 3 saved")).toBeTruthy();
    expect(screen.getByText("Saving to /finance")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^IDs \d/u }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Change the folder for Tickets" })).toBeTruthy();
    expect(screen.getByText("Showing")).toBeTruthy();
  });

  // Guards: the folder shown as a raw sentence, a Windows path read as one name, or a folder control that changes nothing.
  it("shows where files go as the folder's last two names, and Choose folder… changes the default", async () => {
    const user = userEvent.setup();
    const { chosen } = setup({
      kinds: library([kind("invoice", 3, 1)], { fallback: "C:\\Users\\me\\Documents\\Pochimail" }),
    });
    const trail = (await screen.findByText("Files go to")).nextElementSibling;
    expect(trail?.getAttribute("title")).toBe("C:\\Users\\me\\Documents\\Pochimail");
    expect(trail?.textContent).toBe("DocumentsPochimail");
    await user.click(screen.getByRole("button", { name: "Choose folder…" }));
    expect(chosen).toEqual([{ kind: null }]);
  });

  // Guards: an issuer without its name, a mark without its month in words, letters nobody reads as months, or a stack that hides how much is left.
  it("lists the issuers with their live names, months and what is left to save", async () => {
    setup();
    const harbor = await screen.findByRole("button", {
      name: "Show the details of Harbor Energy",
    });
    expect(within(harbor).getByText("3 documents · 2 only in Gmail")).toBeTruthy();
    const strip = screen.getAllByRole("group", { name: "2026 by month" })[0];
    expect(strip).toBeDefined();
    const marks = within(strip as HTMLElement).getAllByRole("img");
    expect(marks).toHaveLength(12);
    expect(marks[2]?.getAttribute("aria-label")).toBe("March 2026 · 2 documents · 1 only in Gmail");
    expect(marks[2]?.getAttribute("title")).toBe("March 2026 · 2 documents · 1 only in Gmail");
    expect(marks[0]?.getAttribute("aria-label")).toBe("January 2026 · nothing");
    expect(screen.getByRole("button", { name: "Save 2 from Harbor Energy" })).toBeTruthy();
    expect(screen.getByText("All saved")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "By issuer" })).toBeTruthy();
    for (const month of ["Jan", "Apr", "Jul", "Oct"]) expect(screen.getByText(month)).toBeTruthy();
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
    await user.click(await screen.findByRole("button", { name: "Save all 45" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Save 45 documents to this computer?")).toBeTruthy();
    expect(within(dialog).getByText("/finance")).toBeTruthy();
    expect(within(dialog).getByText("Invoices 34")).toBeTruthy();
    expect(within(dialog).getByText("Contracts 2 · Tickets 9")).toBeTruthy();
    expect(within(dialog).getByText(/2026-03-12 Harbor invoice\.pdf/u)).toBeTruthy();
    expect(saves).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Save all 45" }));
    expect(saves).toEqual([{ accountIds: ["a1"] }]);
    expect(
      await screen.findByText("I saved 4 documents. They are copies: nothing changed in Gmail."),
    ).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Guards: pictures hidden before the person confirmed, a type list missing a type, two Hide buttons that do different things, or Show them again undoing another hide.
  it("offers to hide the small pictures of Other, hides them only once confirmed, with a way back", async () => {
    const user = userEvent.setup();
    const { hides, shows } = setup({
      kinds: library([
        kind("invoice", 3, 1, own("/finance")),
        kind("other", 6, 0, shared("/docs")),
      ]),
    });
    await user.click(await screen.findByRole("button", { name: /^Other \d/u }));
    expect(
      await screen.findByText(
        "6 files I couldn’t name. 3 are small pictures, most likely logos and signatures.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Hide them and 3 are left, grouped by type so you can decide in a few clicks.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save all 5" })).toBeNull();
    const types = screen.getByRole("region", { name: "Other, by type" });
    expect(within(types).getByText("Small pictures")).toBeTruthy();
    expect(within(types).getByText("PDFs")).toBeTruthy();
    expect(within(types).getByText("Spreadsheets")).toBeTruthy();
    expect(within(types).queryByText("Archives")).toBeNull();

    await user.click(within(types).getByRole("button", { name: "Hide" }));
    expect(hides).toEqual([]);
    const row = await screen.findByRole("dialog", { name: "Hide 3 small pictures?" });
    expect(within(row).getByText(/Nothing changes in Gmail/u)).toBeTruthy();
    await user.click(within(row).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Hide 3 small pictures" }));
    const confirm = await screen.findByRole("dialog", { name: "Hide 3 small pictures?" });
    await user.click(within(confirm).getByRole("button", { name: "Hide 3 small pictures" }));
    expect(hides).toEqual([{ accountIds: ["a1"] }]);
    const kept = await screen.findByRole("complementary", { name: "Hidden stays findable" });
    expect(await within(kept).findByText("3 small pictures hidden.")).toBeTruthy();

    await user.click(within(kept).getByRole("button", { name: "Show them again" }));
    expect(shows).toEqual([{ accountIds: ["a1"], at: "2026-12-06T10:00:00.000Z" }]);
    await vi.waitFor(() => expect(within(kept).queryByText("3 small pictures hidden.")).toBeNull());
  });

  // Guards: Save all quietly leaving hidden pictures out.
  it("says in the save confirmation how many hidden pictures are left out", async () => {
    const user = userEvent.setup();
    setup({ hidden: 2 });
    await user.click(await screen.findByRole("button", { name: "Save all 4" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("2 hidden small pictures are left out.")).toBeTruthy();
  });

  // Guards: a save of one issuer reaching other kinds, issuers or years.
  it("saves one issuer's documents of the shown kind and year", async () => {
    const user = userEvent.setup();
    const { saves } = setup();
    await user.click(await screen.findByRole("button", { name: "Save 2 from Harbor Energy" }));
    expect(saves).toEqual([
      { accountIds: ["a1"], kind: "invoice", domain: "harbor.example", datePrefix: "2026" },
    ]);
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
    expect(
      await screen.findByText(
        "5 documents are only in Gmail. Choose where they go and I’ll save them.",
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Choose folder" }));
    expect(chosen).toEqual([{ kind: null }]);
    await user.click(screen.getByRole("button", { name: "Change the folder for Tickets" }));
    expect(chosen[1]).toEqual({ kind: "ticket" });
  });

  // Guards: the kind and year living in component state (a reload or a back step would lose them), or a year that does not reach the worker.
  it("keeps the shown kind and year in the address and asks for them", async () => {
    const user = userEvent.setup();
    const { asked, router } = setup();
    await screen.findByRole("button", { name: /^Invoices \d/u });
    await user.click(screen.getByRole("button", { name: /^Tickets \d/u }));
    expect(router.state.location.search).toMatchObject({ kind: "ticket" });
    expect(asked.at(-1)).toMatchObject({ kind: "ticket" });
    await user.click(await screen.findByRole("radio", { name: "2025" }));
    expect(router.state.location.search).toMatchObject({ kind: "ticket", year: "2025" });
    expect(asked.at(-1)).toMatchObject({ kind: "ticket", year: "2025" });
  });

  // Guards: a click on a year dropped on a first visit, when the kind shown is the default one and not in the address.
  it("shows the year clicked before any kind is picked", async () => {
    const user = userEvent.setup();
    const { asked } = setup();
    await user.click(await screen.findByRole("radio", { name: "2025" }));
    await vi.waitFor(() => expect(asked.at(-1)).toMatchObject({ kind: "invoice", year: "2025" }));
    expect((await screen.findByRole("radio", { name: "2025" })).getAttribute("aria-checked")).toBe(
      "true",
    );
  });

  // Guards: Details without each file's kind, month, size, date and saved state, a name or copy count that is not the newest file's, or a PDF drawn as a page.
  it("lists the issuer's newest files in Details, with where they go, their name and copies", async () => {
    const user = userEvent.setup();
    setup();
    const details = await screen.findByRole("complementary", { name: "Harbor Energy" });
    expect(await within(details).findByText("Invoice · November 2026")).toBeTruthy();
    expect(within(details).getByText("84 kB · received Nov 12 · only in Gmail")).toBeTruthy();
    expect(within(details).getByText("Invoice · October 2026")).toBeTruthy();
    expect(within(details).getByText("84 kB · received Oct 11 · saved")).toBeTruthy();
    const fact = (label: string) =>
      within(details).getByText(label).nextElementSibling?.textContent;
    expect(fact("Saved to")).toBe("finance");
    expect(fact("Named")).toBe("2026-11-12 Harbor invoice.pdf");
    expect(fact("Copies")).toBe("Only this one");
    expect(details.querySelector("img")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Show the details of Atlas Water" }));
    const atlas = await screen.findByRole("complementary", { name: "Atlas Water" });
    await vi.waitFor(() => expect(atlas.querySelector("img")).not.toBeNull());
    expect(within(atlas).getByText("84 kB · received Mar 2 · saved")).toBeTruthy();
  });

  // Guards: a saved file with no way to it, an unsaved one offering a folder, or a failure that stays silent.
  it("shows a saved file in its folder, opens a file's message in Gmail, and says when it can't", async () => {
    const user = userEvent.setup();
    const showInFinder = vi.fn(async () => Promise.reject(new Error("moved")));
    const openGmailMessage = vi.fn(async () => undefined);
    const onOpenScreen = () => () => undefined;
    Object.assign(window, { pochimail: { showInFinder, openGmailMessage, onOpenScreen } });
    setup();
    const details = await screen.findByRole("complementary", { name: "Harbor Energy" });
    expect(await within(details).findAllByRole("button", { name: "Open in Gmail" })).toHaveLength(
      2,
    );
    await user.click(within(details).getByRole("button", { name: "Show in folder" }));
    expect(showInFinder).toHaveBeenCalledWith("/finance/harbor.pdf");
    expect(await screen.findByText(/I couldn’t show that file/)).toBeTruthy();
    const [first] = within(details).getAllByRole("button", { name: "Open in Gmail" });
    await user.click(first as HTMLElement);
    expect(openGmailMessage).toHaveBeenCalledWith({
      account: "owner@example.test",
      messageId: "ha11",
    });
  });

  // Guards: a Gmail button on a mailbox that is not Gmail.
  it("offers no Gmail link for another provider", async () => {
    setup({ provider: "microsoft" });
    const details = await screen.findByRole("complementary", { name: "Harbor Energy" });
    await within(details).findByRole("button", { name: "Show in folder" });
    expect(within(details).queryByRole("button", { name: "Open in Gmail" })).toBeNull();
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
    expect(screen.getByText("Can’t reach")).toBeTruthy();
    expect(screen.getByText(/^The folder Backup › Pochimail isn’t there\./u)).toBeTruthy();
    expect(screen.getByText(/1 saved file is safe where it was\./u)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Invoices 3/u })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Save all/u })).toBeNull();
    const held = await screen.findAllByRole("button", { name: "Waiting · 2" });
    for (const button of held) expect((button as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getAllByRole("button", { name: "Choose again…" })[0] as HTMLElement);
    expect(chosen).toEqual([{ kind: "invoice" }]);
    expect(saves).toEqual([]);
  });

  // Guards: a mailbox still being read looking empty, or zero announced as news.
  it("says it is reading while no document is counted yet", async () => {
    setup({ kinds: library([], { unread: 1200 }) });
    expect(
      await screen.findByText(
        "I’m reading 1,200 emails with a document. They show up here as I go.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Save all/u })).toBeNull();
    const next = screen.getByRole("region", { name: "When the read ends" });
    expect(within(next).getByText("1,200 emails with a document left")).toBeTruthy();
    expect(within(next).getByRole("listitem", { current: "step" }).textContent).toContain(
      "I read your email",
    );
  });

  // Guards: a page that ends blank before the first document, or a second way on beside the folder control.
  it("shows what will appear when nothing is found yet", async () => {
    setup({ kinds: library([]) });
    const empty = await screen.findByRole("region", { name: "Issuers appear here, one row each" });
    expect(within(empty).queryByRole("button")).toBeNull();
    expect(page().querySelector('[data-slot="masthead"]')?.getAttribute("data-u")).toBe(
      "documents",
    );
  });

  // Guards: a row that selects only from its name, or a Save that also changes the issuer shown.
  it("selects an issuer from anywhere on its row, and Save keeps the selection", async () => {
    const user = userEvent.setup();
    const { saves } = setup();
    const atlas = await screen.findByRole("button", { name: "Show the details of Atlas Water" });
    const strip = within(atlas.closest("li") as HTMLElement).getByRole("group");
    await user.click(within(strip).getAllByRole("img")[5] as HTMLElement);
    expect(atlas.getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Save 2 from Harbor Energy" }));
    await vi.waitFor(() => expect(saves).toHaveLength(1));
    expect(atlas.getAttribute("aria-pressed")).toBe("true");
  });

  // Guards: a save started while documents are still being read, which would save some twice, or the folder control shown twice.
  it("waits for the read before any save, and shows where files go meanwhile", async () => {
    setup({ kinds: library([kind("invoice", 3, 1, own("/finance"))], { unread: 1200 }) });
    expect(
      await screen.findByText(
        "I’m finding documents as I read: 3 so far. Saving waits until I finish.",
      ),
    ).toBeTruthy();
    const waits = await screen.findAllByRole("button", { name: "Wait" });
    expect(waits.every((wait) => wait.hasAttribute("disabled"))).toBe(true);
    expect(screen.queryByRole("button", { name: /^Save/u })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Details" })).toBeNull();
    expect(screen.getByRole("complementary", { name: "Meanwhile" })).toBeTruthy();
    expect(screen.getAllByText("Files go to")).toHaveLength(1);
    expect(
      screen.getByText("Saving waits until I finish reading, so nothing is saved twice."),
    ).toBeTruthy();
  });

  // Guards: an Outlook account told, in a row or by Pochi, that its documents are only in Gmail.
  it("names the account's own provider for documents not saved yet", async () => {
    setup({ provider: "microsoft" });
    const harbor = await screen.findByRole("button", {
      name: "Show the details of Harbor Energy",
    });
    expect(within(harbor).getByText("3 documents · 2 only in Outlook")).toBeTruthy();
    expect(screen.getByText("Only in Outlook")).toBeTruthy();
    expect(
      screen.getByText("4 documents are only in Outlook. I’d save them where each kind goes."),
    ).toBeTruthy();
  });

  it("sleeps when everything is saved and when there is nothing yet", async () => {
    setup({ kinds: library([kind("invoice", 3, 3, own("/finance"))]) });
    expect(await screen.findByText("All 3 documents are saved. Nothing needs you.")).toBeTruthy();
    expect(page().querySelector('[data-slot="pochi-presence"]')?.getAttribute("data-state")).toBe(
      "sleepy",
    );
    cleanup();
    setup({ kinds: library([]) });
    expect(
      await screen.findByText("No documents yet. When an email carries one, I’ll show it here."),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "By issuer" })).toBeNull();
  });

  // Guards: a failed read shown as an empty library, or a failed save looking like success.
  it("offers a retry when the counts cannot be read", async () => {
    setup({ failing: true });
    expect(
      await screen.findByRole("region", { name: "I could not load your documents." }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  // Guards: a failed refresh hiding the library already on screen, or a Retry that does not bring the counts back.
  it("keeps the library when a refresh fails, and Try again reads the counts again", async () => {
    const user = userEvent.setup();
    setup({
      failingRead: 2,
      save: () => ({ status: "done", saved: 0, alreadySaved: 0, failed: 0, next: null }),
    });
    await user.click(await screen.findByRole("button", { name: "Save 2 from Harbor Energy" }));
    expect(await screen.findByText("I could not load your documents.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "By issuer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Invoices \d/u })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await vi.waitFor(() =>
      expect(screen.queryByText("I could not load your documents.")).toBeNull(),
    );
    expect(screen.getByRole("heading", { name: "By issuer" })).toBeTruthy();
  });

  it("says what went wrong when a save fails or has no folder", async () => {
    const user = userEvent.setup();
    setup({ save: () => ({ status: "failed" }) });
    await user.click(await screen.findByRole("button", { name: "Save all 4" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Save all 4" }),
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
    await user.click(await screen.findByRole("button", { name: "Save all 4" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Save all 4" }),
    );
    expect(await screen.findByText("I could not save these documents.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("I saved 4 documents. They are copies: nothing changed in Gmail."),
    ).toBeTruthy();
    expect(saves.map((save) => save.accountIds)).toEqual([["a1"], ["a1"]]);
  });

  // Guards: the last save's answer staying on screen after the person moved on, hiding the next Save.
  it("lets the last answer go once the shown kind changes", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: "Save 2 from Harbor Energy" }));
    const saved = "I saved 4 documents. They are copies: nothing changed in Gmail.";
    expect(await screen.findByText(saved)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^Tickets \d/u }));
    await vi.waitFor(() => expect(screen.queryByText(saved)).toBeNull());
  });

  // Guards: a folder the worker could not keep looking chosen, or its message outliving a move to another kind.
  it("says so when the chosen folder could not be kept", async () => {
    const user = userEvent.setup();
    setup({ folderFails: true });
    await user.click(await screen.findByRole("button", { name: "Change the folder for Tickets" }));
    expect(await screen.findByText("I could not keep that folder. Choose it again.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose folder" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Choose again…" }).parentElement?.className,
    ).toContain("border-dashed");
    await user.click(screen.getByRole("button", { name: /^Invoices \d/u }));
    await vi.waitFor(() =>
      expect(screen.queryByText("I could not keep that folder. Choose it again.")).toBeNull(),
    );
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
  it("asks Pochi to wait for an account when none is connected", async () => {
    setup({ accounts: false });
    expect(
      await screen.findByText("Connect an account and I’ll find your documents."),
    ).toBeTruthy();
  });
});
