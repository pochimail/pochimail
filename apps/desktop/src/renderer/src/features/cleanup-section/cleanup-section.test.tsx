// @vitest-environment jsdom

import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

Element.prototype.setPointerCapture ??= () => undefined;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => undefined;

const NOW_ISO = new Date().toISOString();

afterEach(() => {
  toast.dismiss();
  cleanup();
  window.localStorage.clear();
});

type Row = OutputOf<"review.senders">["items"][number];
const row = (key: string, over: Partial<Row> = {}): Row => ({
  accountId: "a1",
  senderKey: `d:${key}.example`,
  domain: `${key}.example`,
  senders: 1,
  messageId: `msg-${key}`,
  emails: 10,
  firstAt: "2026-01-05T10:00:00.000Z",
  lastAt: "2026-03-05T10:00:00.000Z",
  sizeBytes: 1_000_000,
  protectedMail: false,
  hasProtected: false,
  canUnsubscribe: true,
  suspicious: false,
  kept: false,
  opened: 0,
  confidence: "sure",
  actionableEmails: 10,
  actionableBytes: 1_000_000,
  archivableEmails: over.actionableEmails ?? over.emails ?? 10,
  archivableBytes: 1_000_000,
  ...over,
});

const GROUPS: Record<Row["confidence"], Row[]> = {
  sure: [row("sure1"), row("sure2")],
  call: [row("call", { confidence: "call", opened: 3, actionableEmails: 6 })],
  kept: [],
  protected: [row("prot", { confidence: "protected", hasProtected: true, emails: 8 })],
};
const totalsOf = (rows: Row[]) => ({
  senders: rows.length,
  emails: rows.reduce((sum, r) => sum + r.emails, 0),
  sizeBytes: rows.length === 0 ? null : rows.reduce((sum, r) => sum + (r.sizeBytes ?? 0), 0),
  unsubscribable: rows.filter((r) => r.canUnsubscribe && !r.kept).length,
  archivableSenders: rows.length,
  archivableEmails: rows.reduce((sum, r) => sum + r.emails, 0),
  archivableBytes: rows.length === 0 ? null : rows.reduce((sum, r) => sum + (r.sizeBytes ?? 0), 0),
});

type Procedures = Parameters<typeof serveRpc>[2]["procedures"];

type Subscriptions = Parameters<typeof serveRpc>[2]["subscriptions"];

const setup = (
  path: string,
  over: Partial<Procedures> = {},
  overSubscriptions: Partial<Subscriptions> = {},
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const applied: InputOf<"cleanup.apply">[] = [];
  const messaged: InputOf<"review.senderMessages">[] = [];
  const listed: InputOf<"review.senders">[] = [];
  const listeners: ((event: EventOf<"app.events">) => void)[] = [];
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "accounts.list": () => [
        { id: "a1", provider: "gmail" as const, displayName: "owner@example.test" },
      ],
      "mailbox.types": () => ({
        personal: 4,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 38,
      }),
      "mailbox.topics": () => [],
      "mailbox.unclassified": () => 0,
      "scan.status": () => [],
      "digest.get": () => ({
        ready: true,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        generatedAt: NOW_ISO,
      }),
      "review.section": ({ except = [] }) => {
        const outside = (rows: Row[]) =>
          totalsOf(rows.filter((r) => !except.some((out) => out.senderKey === r.senderKey)));
        return {
          sure: outside(GROUPS.sure),
          call: outside(GROUPS.call),
          kept: outside(GROUPS.kept),
          protected: outside(GROUPS.protected),
        };
      },
      "review.senders": (input) => {
        listed.push(input);
        const items =
          input.confidence === undefined ? Object.values(GROUPS).flat() : GROUPS[input.confidence];
        return {
          total: items.reduce((sum, r) => sum + r.emails, 0),
          items,
          nextCursor: null,
          asOf: NOW_ISO,
        };
      },
      "review.senderMessages": (input) => {
        messaged.push(input);
        return { messageIds: messaged.length === 1 ? ["m1", "m2"] : [], more: false };
      },
      "review.senderVolume": () => ({ weeks: Array.from({ length: 26 }, (_, i) => i % 3) }),
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.map((messageId) => ({ messageId, name: `Sender ${messageId.slice(4)}` })),
      }),
      "cleanup.apply": (input) => {
        applied.push(input);
        return {
          batchId: `b${applied.length}`,
          applied: input.messageIds.length,
          queued: 0,
          refused: 0,
          failed: 0,
        };
      },
      "cleanup.undo": () => ({
        undone: 1,
        alreadyUndone: 0,
        irreversible: 0,
        notApplied: 0,
        failed: 0,
        emailsUndone: 1,
        emailsRemaining: 0,
      }),
      ...over,
    },
    subscriptions: {
      "app.events": (_input, emit) => {
        listeners.push(emit);
        return undefined;
      },
      "scan.progress": () => undefined,
      ...overSubscriptions,
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  const scanCompleted = async () => {
    await waitFor(() => expect(listeners.length).toBeGreaterThan(0));
    for (const emit of listeners) emit({ type: "ScanCompleted", accountId: "a1", processed: 1 });
  };
  return { applied, messaged, listed, router, scanCompleted };
};

const actOf = (bar: HTMLElement) =>
  within(bar).getAllByRole<HTMLButtonElement>("button").at(-1) as HTMLButtonElement;

const confirmPlan = async (user: ReturnType<typeof userEvent.setup>, bar: HTMLElement) => {
  await user.click(actOf(bar));
};

const readyButton = async (name: string) => {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name });
  await waitFor(() => expect(button.disabled).toBe(false));
  return button;
};

const confirmUnsubscribe = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await readyButton("Unsubscribe and archive 20 emails…"));
  const asked = await screen.findByRole("alert");
  await user.click(within(asked).getByRole("button", { name: /^Unsubscribe and archive/u }));
};

const confirmSeenWorking = async (user: ReturnType<typeof userEvent.setup>) => {
  let end = () => {};
  const running = new Promise<void>((resolve) => {
    end = resolve;
  });
  setup("/type/promotion", {
    "cleanup.apply": async () => {
      await running;
      return { batchId: "b1", applied: 2, queued: 0, refused: 0, failed: 0 };
    },
  });
  (await readyButton("Move 20 emails to the Trash")).focus();
  await user.keyboard("{Enter}");
  await screen.findByText(/Moving your email/u);
  end();
  await waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Done:/u));
};

describe("a cleanup section", () => {
  // Guards: Pochi's pre-picks reaching a sender he is unsure of, or the plan moving a different set than "every sure sender".
  it("pre-picks only the sure senders and confirms them in one inline step, by confidence", async () => {
    const user = userEvent.setup();
    const { applied, messaged } = setup("/type/promotion");
    const pick = async (name: string) => screen.findByRole("button", { name: `Pick ${name}` });
    expect((await pick("Sender sure1")).getAttribute("aria-pressed")).toBe("true");
    expect((await pick("Sender call")).getAttribute("aria-pressed")).toBe("false");
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await user.click(within(bar).getByRole("button", { name: "Move 20 emails to the Trash" }));
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(messaged[0]).toEqual({
      accountId: "a1",
      type: "promotion",
      confidence: "sure",
      except: [],
    });
    expect(applied[0]).toMatchObject({ kind: "trash", messageIds: ["m1", "m2"], confirmed: true });
    expect(await screen.findByText(/Done: 2 emails moved/u)).toBeTruthy();
  });

  // Guards: a protected sender picked without its explicit confirm line, or acted on without its protected emails (ADR 0012).
  it("picks a protected sender only after its confirm line, then acts on all its mail", async () => {
    const user = userEvent.setup();
    const { applied, messaged } = setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Show" }));
    const protectedPick = await screen.findByRole("button", { name: "Pick Sender prot" });
    await user.click(protectedPick);
    expect(protectedPick.getAttribute("aria-pressed")).toBe("false");
    await user.click(await screen.findByRole("button", { name: "Pick it anyway" }));
    expect(protectedPick.getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Pick none" }));
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await confirmPlan(user, bar);
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(messaged[0]).toEqual({
      accountId: "a1",
      type: "promotion",
      senderKeys: ["d:prot.example"],
    });
    expect(applied[0]).toMatchObject({ kind: "trash", includeProtected: true });
  });

  // Guards: e, # or u deciding a protected sender with no confirm line (ADR 0012).
  it("sends e on a protected sender to its confirm line", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Show" }));
    await user.keyboard("jjjje");
    expect(await screen.findByRole("button", { name: "Pick it anyway" })).toBeTruthy();
    expect(
      (await screen.findByRole("button", { name: "Pick Sender prot" })).getAttribute(
        "aria-pressed",
      ),
    ).toBe("false");
  });

  // Guards: j/k moving the focus to a row the person cannot see.
  it("scrolls the focused sender into view as j moves", async () => {
    const user = userEvent.setup();
    const scrolled: Element[] = [];
    const before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    try {
      setup("/type/promotion");
      await screen.findByRole("button", { name: "Pick Sender sure2" });
      await user.keyboard("jj");
      await waitFor(() =>
        expect(scrolled.at(-1)?.getAttribute("data-row")).toBe("a1|d:sure2.example"),
      );
    } finally {
      Element.prototype.scrollIntoView = before;
    }
  });

  // Guards: an offline plan over 20,000 emails that never ends: queued mail is not handled yet and comes back in every batch.
  it("stops at the first queued batch and counts the rest as left", async () => {
    const user = userEvent.setup();
    let asked = 0;
    setup("/type/promotion", {
      "review.senderMessages": () => {
        asked += 1;
        return { messageIds: ["m1", "m2"], more: true };
      },
      "cleanup.apply": (input) => ({
        batchId: "b1",
        applied: 0,
        queued: input.messageIds.length,
        refused: 0,
        failed: 0,
      }),
    });
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await confirmPlan(user, bar);
    expect(
      await screen.findByText(/^2 emails are waiting to move\..*18 emails left alone/u),
    ).toBeTruthy();
    expect(screen.queryByText(/Done/u)).toBeNull();
    expect(asked).toBe(1);
  });

  // Guards: a failure part way that hides the Undo of what was already moved.
  it("keeps the Undo of what moved when a later call fails", async () => {
    const user = userEvent.setup();
    let asked = 0;
    setup("/type/promotion", {
      "review.senderMessages": () => {
        asked += 1;
        if (asked > 1) throw new Error("worker gone");
        return { messageIds: ["m1", "m2"], more: true };
      },
    });
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await confirmPlan(user, bar);
    expect(await screen.findByText(/Done: 2 emails moved/u)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  });

  // Guards: the second plan of a visit offering no Undo because the first one was undone.
  it("offers Undo again for a second plan after the first was undone", async () => {
    const user = userEvent.setup();
    setup("/type/promotion", {
      "review.senderMessages": (input) => ({
        messageIds: "except" in input ? [`m-${Math.random()}`] : [],
        more: false,
      }),
    });
    const confirm = async () => {
      const bar = await screen.findByRole("region", { name: "Your plan" });
      await confirmPlan(user, bar);
      return screen.findByRole("button", { name: "Undo" });
    };
    await user.click(await confirm());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).toBeNull());
    expect(await confirm()).toBeTruthy();
  });

  // Guards: a second Undo, or a second plan, started while a slow move is still running at Gmail.
  it("offers no second move while one is running, also after leaving the section", async () => {
    const user = userEvent.setup();
    let asked = 0;
    const { router } = setup("/type/promotion", {
      "cleanup.undo": () => {
        asked += 1;
        return new Promise(() => {});
      },
    });
    await confirmPlan(user, await screen.findByRole("region", { name: "Your plan" }));
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    await screen.findByText(/Moving your email/u);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    await router.navigate({ to: "/overview" });
    await router.navigate({ to: "/type/$typeId", params: { typeId: "promotion" } });
    await screen.findByText(/Moving your email/u);
    const bar = await screen.findByRole("region", { name: "Your plan" });
    expect(actOf(bar).closest("fieldset:disabled")).not.toBeNull();
    expect(asked).toBe(1);
  });

  // Guards: a section header that stays at its first count while the scan adds mail.
  it("reads the section again while the scan brings mail, as the sidebar does", async () => {
    let reads = 0;
    const scans: ((event: EventOf<"scan.progress">) => void)[] = [];
    setup(
      "/type/promotion",
      {
        "review.section": ({ type }) => {
          if (type === "promotion") reads += 1;
          const sure = { ...totalsOf(GROUPS.sure), emails: 100 * reads };
          return { sure, call: sure, kept: sure, protected: sure };
        },
      },
      {
        "scan.progress": (_input, emit) => {
          scans.push(emit);
          return undefined;
        },
      },
    );
    await waitFor(() => expect([reads, scans.length > 0]).toEqual([1, true]));
    for (const emit of scans)
      emit({ accountId: "a1", phase: "classifying", processed: 4, total: 100 });
    await waitFor(() => expect(reads).toBe(2));
  });

  // Guards: names blanking out and asked again from the provider when the scan adds a sender to the list.
  it("keeps the names it has and asks only for a sender the scan added", async () => {
    const asked: string[][] = [];
    const scans: ((event: EventOf<"scan.progress">) => void)[] = [];
    let sure = [row("sure1"), row("sure2")];
    setup(
      "/type/promotion",
      {
        "review.senders": (input) => {
          const items = input.confidence === "sure" ? sure : [];
          return { total: 0, items, nextCursor: null, asOf: NOW_ISO };
        },
        "review.senderNames": ({ messageIds }) => {
          asked.push(messageIds);
          return {
            status: "ok" as const,
            names: messageIds.map((messageId) => ({
              messageId,
              name: `Sender ${messageId.slice(4)}`,
            })),
          };
        },
      },
      {
        "scan.progress": (_input, emit) => {
          scans.push(emit);
          return undefined;
        },
      },
    );
    expect(await screen.findByText("Sender sure1")).toBeTruthy();
    sure = [row("sure3"), ...sure];
    for (const emit of scans)
      emit({ accountId: "a1", phase: "classifying", processed: 4, total: 100 });
    expect(await screen.findByText("Sender sure3")).toBeTruthy();
    expect(screen.getByText("Sender sure1")).toBeTruthy();
    expect(asked).toEqual([["msg-sure1", "msg-sure2"], ["msg-sure3"]]);
  });

  // Guards: a section whose read failed waiting on a skeleton forever.
  it("says when the section could not be read, and Retry reads it again", async () => {
    const user = userEvent.setup();
    let reads = 0;
    setup("/type/promotion", {
      "review.section": ({ type }) => {
        if (type === "promotion") reads += 1;
        if (reads === 1) throw new Error("storage busy");
        return {
          sure: totalsOf(GROUPS.sure),
          call: totalsOf(GROUPS.call),
          kept: totalsOf(GROUPS.kept),
          protected: totalsOf(GROUPS.protected),
        };
      },
    });
    await user.click(
      await within(await screen.findByRole("dialog")).findByRole("button", { name: "Try again" }),
    );
    expect(await screen.findByRole("region", { name: "Your plan" })).toBeTruthy();
  });

  // Guards: one row summing a company over two accounts while acting on one of them (shown ≠ acted).
  it("lists a company in two accounts as one row per account, each naming its account", async () => {
    setup("/type/promotion", {
      "accounts.list": () => [
        { id: "a1", provider: "gmail" as const, displayName: "one@example.test" },
        { id: "a2", provider: "gmail" as const, displayName: "two@example.test" },
      ],
      "review.section": () => ({
        sure: {
          senders: 2,
          emails: 20,
          sizeBytes: 2_000_000,
          unsubscribable: 2,
          archivableSenders: 2,
          archivableEmails: 20,
          archivableBytes: 2_000_000,
        },
        call: totalsOf([]),
        kept: totalsOf([]),
        protected: totalsOf([]),
      }),
      "review.senders": (input) => {
        const items =
          input.confidence === "sure"
            ? input.accountIds.map((accountId) => row("same", { accountId }))
            : [];
        return { total: 10, items, nextCursor: null, asOf: NOW_ISO };
      },
    });
    const names = await screen.findAllByRole("button", { name: "Sender same" });
    expect(names.map((name) => name.closest("li")?.textContent)).toEqual([
      expect.stringContaining("one@example.test"),
      expect.stringContaining("two@example.test"),
    ]);
  });
  // Guards: moving a sender's mail to another type lost with the old list, or a move that cannot be taken back.
  it("moves an open sender's mail to another type at once, and Undo moves it back", async () => {
    const user = userEvent.setup();
    const retyped: InputOf<"cleanup.retype">[] = [];
    setup("/type/promotion", {
      "review.senderMessages": () => ({ messageIds: ["m1", "m2"], more: false }),
      "cleanup.retype": (input) => {
        retyped.push(input);
        return {
          moved: input.messageIds.length,
          previous: [{ type: "promotion" as const, messageIds: input.messageIds }],
        };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    expect(await screen.findByText(/Moved 2 emails/u)).toBeTruthy();
    expect(retyped[0]).toEqual({ accountId: "a1", type: "personal", messageIds: ["m1", "m2"] });
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(retyped[1]).toMatchObject({ type: "promotion" }));
  });

  // Guards: adding a sender's mail to a topic lost with the old list.
  it("adds an open sender's mail to a topic at once", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/promotion", {
      "mailbox.topics": () => [{ id: "t1", name: "Travel", count: 2 }],
      "review.senderMessages": () => ({ messageIds: ["m1", "m2"], more: false }),
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Add to a topic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Travel" }));
    await waitFor(() =>
      expect(applied[0]).toMatchObject({
        kind: "label",
        label: "Travel",
        messageIds: ["m1", "m2"],
      }),
    );
    expect(await screen.findByText(/Added 2 emails to the topic/u)).toBeTruthy();
  });
  // Guards: folders made without the question, or the label lost once it is answered.
  it.each([
    ["Use folders", true, 2],
    ["No folders", false, 1],
  ])("asks before labels become folders: %s", async (button, allowed, calls) => {
    const user = userEvent.setup();
    const saved: unknown[] = [];
    const sent: unknown[] = [];
    setup("/type/promotion", {
      "mailbox.topics": () => [{ id: "t1", name: "Travel", count: 2 }],
      "review.senderMessages": () => ({ messageIds: ["m1"], more: false }),
      "cleanup.apply": (input) => {
        sent.push(input);
        const done = { batchId: "b1", applied: 1, queued: 0, refused: 0, failed: 0 };
        return saved.length > 0 ? done : { ...done, applied: 0, folders: "ask" as const };
      },
      "settings.update": (patch) => {
        saved.push(patch);
      },
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Add to a topic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Travel" }));
    await user.click(await screen.findByRole("button", { name: button }));
    await waitFor(() => expect(sent).toHaveLength(calls));
    expect(saved).toEqual([{ labelFolders: { a1: allowed } }]);
    await waitFor(() => expect(screen.queryByText("Use folders for labels?")).toBeNull());
  });

  // Guards: the same sender's mail sent twice because the page was left and opened again while it was still moving.
  it.each([
    ["a move to another type", "move"],
    ["adding to a topic", "label"],
    ["the Undo of a move", "moveBack"],
    ["the Undo of a topic", "unlabel"],
  ])("offers no second move during %s", async (_name, slow) => {
    const user = userEvent.setup();
    const never = () => new Promise<never>(() => {});
    let retypes = 0;
    const { router } = setup("/type/promotion", {
      "mailbox.topics": () => [{ id: "t1", name: "Travel", count: 2 }],
      "review.senderMessages": () => ({ messageIds: ["m1", "m2"], more: false }),
      "cleanup.retype": ({ messageIds }) => {
        retypes += 1;
        if (slow === "move" || retypes > 1) return never();
        return { moved: 2, previous: [{ type: "promotion" as const, messageIds }] };
      },
      "cleanup.apply": ({ messageIds }) =>
        slow === "label"
          ? never()
          : { batchId: "b1", applied: messageIds.length, queued: 0, refused: 0, failed: 0 },
      "cleanup.undo": never,
    });
    const open = async (menu: string, item: string) => {
      await user.click(await screen.findByRole("button", { name: "Sender call" }));
      await user.click(await screen.findByRole("button", { name: menu }));
      await user.click(await screen.findByRole("menuitem", { name: item }));
    };
    if (slow === "label" || slow === "unlabel") await open("Add to a topic", "Travel");
    else await open("Move to…", "Personal");
    if (slow === "moveBack" || slow === "unlabel")
      await user.click(await screen.findByRole("button", { name: "Undo" }));
    await router.navigate({ to: "/overview" });
    await router.navigate({ to: "/type/$typeId", params: { typeId: "promotion" } });
    expect(await screen.findByText(/Moving your email/u)).toBeTruthy();
  });

  // Guards: a sender moved out of the section still counted in the plan, so the bar says 10 emails while 20 move (shown ≠ acted), or z bringing it back.
  it("forgets a moved sender in the plan and its undo steps, so the bar says what the plan moves", async () => {
    const user = userEvent.setup();
    let movedOut = false;
    const sure = () => (movedOut ? GROUPS.sure.slice(1) : GROUPS.sure);
    const messaged: InputOf<"review.senderMessages">[] = [];
    setup("/type/promotion", {
      "review.section": ({ except = [] }) => ({
        sure: totalsOf(sure().filter((r) => !except.some((out) => out.senderKey === r.senderKey))),
        call: totalsOf(GROUPS.call),
        kept: totalsOf(GROUPS.kept),
        protected: totalsOf(GROUPS.protected),
      }),
      "review.senders": (input) => {
        const of = (confidence: Row["confidence"]) =>
          confidence === "sure" ? sure() : GROUPS[confidence];
        const items =
          input.confidence === undefined
            ? [...sure(), ...GROUPS.call, ...GROUPS.protected]
            : of(input.confidence);
        return { total: 0, items, nextCursor: null, asOf: NOW_ISO };
      },
      "review.senderMessages": (input) => {
        messaged.push(input);
        return { messageIds: "senderKeys" in input ? ["a1", "a2"] : ["b1"], more: false };
      },
      "cleanup.retype": (input) => {
        movedOut = true;
        return {
          moved: input.messageIds.length,
          previous: [{ type: "promotion" as const, messageIds: input.messageIds }],
        };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Pick Sender sure1" }));
    const bar = await screen.findByRole("region", { name: "Your plan" });
    expect(
      await within(bar).findByRole("button", { name: "Move 10 emails to the Trash" }),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Sender sure1" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Pick Sender sure1" })).toBeNull(),
    );
    expect(
      await within(bar).findByRole("button", { name: "Move 10 emails to the Trash" }),
    ).toBeTruthy();
    await user.keyboard("z");
    expect(
      await within(bar).findByRole("button", { name: "Move 10 emails to the Trash" }),
    ).toBeTruthy();

    await confirmPlan(user, bar);
    await waitFor(() =>
      expect(messaged.at(-1)).toEqual({
        accountId: "a1",
        type: "promotion",
        confidence: "sure",
        except: [],
      }),
    );
  });

  // Guards: an offline label reported as "protected" while it applies later, with no word of it.
  it("says a label waits for the connection when it is queued", async () => {
    const user = userEvent.setup();
    setup("/type/promotion", {
      "mailbox.topics": () => [{ id: "t1", name: "Travel", count: 2 }],
      "review.senderMessages": () => ({ messageIds: ["m1", "m2"], more: false }),
      "cleanup.apply": () => ({ batchId: "b1", applied: 0, queued: 2, refused: 0, failed: 0 }),
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Add to a topic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Travel" }));
    expect(
      await screen.findByText("I’ll add 2 emails to the topic when the connection is back."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  // Guards: a move that fails part way losing the Undo of the mail it already moved.
  it("keeps the Undo of a move that failed part way", async () => {
    const user = userEvent.setup();
    let calls = 0;
    const retyped: InputOf<"cleanup.retype">[] = [];
    setup("/type/promotion", {
      "review.senderMessages": () => ({ messageIds: [`m${calls}`], more: true }),
      "cleanup.retype": (input) => {
        calls += 1;
        if (calls > 1 && input.type === "personal") throw new Error("worker gone");
        retyped.push(input);
        return {
          moved: 1,
          previous: [{ type: "promotion" as const, messageIds: input.messageIds }],
        };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    expect(await screen.findByText(/Moved 1 email.*I couldn’t do that/u)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(retyped.at(-1)).toMatchObject({ type: "promotion", messageIds: ["m0"] }),
    );
  });
  // Guards: a move that fails part way making the plan forget the sender, so a sure sender the person unticked is pre-picked again.
  it("keeps an unticked sure sender unticked after a move that failed part way", async () => {
    const user = userEvent.setup();
    let calls = 0;
    setup("/type/promotion", {
      "review.senderMessages": () => ({ messageIds: [`m${calls}`], more: true }),
      "cleanup.retype": (input) => {
        calls += 1;
        if (calls > 1) throw new Error("worker gone");
        return {
          moved: 1,
          previous: [{ type: "promotion" as const, messageIds: input.messageIds }],
        };
      },
    });
    const pick = await screen.findByRole("button", { name: "Pick Sender sure1" });
    await user.click(pick);
    expect(pick.getAttribute("aria-pressed")).toBe("false");
    await user.click(screen.getByRole("button", { name: "Sender sure1" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    expect(await screen.findByText(/Moved 1 email.*I couldn’t do that/u)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Promotions" }));
    expect(
      (await screen.findByRole("button", { name: "Pick Sender sure1" })).getAttribute(
        "aria-pressed",
      ),
    ).toBe("false");
  });
  // Guards: a sender that turns protected while its panel is open keeping its decision buttons, so the run moves all its mail with no confirm line (ADR 0012).
  it("asks for the confirm line again when an open sender turns protected", async () => {
    const user = userEvent.setup();
    let nowProtected = false;
    const asCall = row("call", { confidence: "call", opened: 3, actionableEmails: 6 });
    const asProtected = { ...asCall, confidence: "protected" as const };
    const group = (confidence: Row["confidence"] | undefined): Row[] => {
      if (confidence === undefined) return [...GROUPS.sure, nowProtected ? asProtected : asCall];
      if (confidence === "call") return nowProtected ? [] : [asCall];
      if (confidence === "protected") return nowProtected ? [asProtected] : [];
      return GROUPS[confidence];
    };
    setup("/type/promotion", {
      "mailbox.topics": () => [{ id: "t1", name: "Travel", count: 2 }],
      "review.senderMessages": () => ({ messageIds: ["m1"], more: false }),
      "review.senders": (input) => ({
        total: 0,
        items: group(input.confidence),
        nextCursor: null,
        asOf: NOW_ISO,
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    const panel = await screen.findByRole("region", { name: "Sender call" });
    expect(within(panel).getByRole("button", { name: "Archive" })).toBeTruthy();
    nowProtected = true;
    await user.click(within(panel).getByRole("button", { name: "Add to a topic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Travel" }));
    expect(await within(panel).findByRole("button", { name: "Pick it anyway" })).toBeTruthy();
    expect(within(panel).queryByRole("button", { name: "Archive" })).toBeNull();
  });
  // Guards: a background fill re-keying rows under an open plan (an unticked s:<hash> sender bulked as d:<domain>), or locking the section batch after batch.
  it("holds the background fill while open: locked only until the batch in flight lands, then picks on the new keys", async () => {
    const user = userEvent.setup();
    const calls: (() => void)[] = [];
    let indexed = false;
    const keyed = (each: Row): Row =>
      indexed ? each : { ...each, senderKey: `s:${each.senderKey.slice(2)}`, domain: null };
    const { router, scanCompleted } = setup("/type/personal", {
      "review.indexSenders": () =>
        new Promise<{ indexed: number }>((resolve) => {
          calls.push(() => {
            indexed = true;
            resolve({ indexed: 3 });
          });
        }),
      "review.senders": (input) => {
        const items =
          input.confidence === undefined ? Object.values(GROUPS).flat() : GROUPS[input.confidence];
        return { total: 0, items: items.map(keyed), nextCursor: null, asOf: NOW_ISO };
      },
    });
    await scanCompleted();
    await waitFor(() => expect(calls).toHaveLength(1));
    await router.navigate({ to: "/type/$typeId", params: { typeId: "promotion" } });
    expect(await screen.findByText("Sorting senders")).toBeTruthy();
    const before = await screen.findByRole("button", { name: "Pick Sender sure1" });
    expect(before.closest("fieldset")?.disabled).toBe(true);
    await user.keyboard("jx");
    calls[0]?.();
    await waitFor(() => expect(screen.queryByText("Sorting senders")).toBeNull());
    const after = await screen.findByRole("button", { name: "Pick Sender sure1" });
    expect(after.closest("fieldset")?.disabled).toBe(false);
    expect(after.getAttribute("aria-pressed")).toBe("true");
    await scanCompleted();
    await user.click(after);
    expect(after.getAttribute("aria-pressed")).toBe("false");
    expect(calls).toHaveLength(1);
    await router.navigate({ to: "/type/$typeId", params: { typeId: "personal" } });
    await waitFor(() => expect(calls).toHaveLength(2));
  });

  // Guards: a confirmed plan still running after the section closes while a fill re-keys its senders, so the bulk unsubscribes a sender the person unticked.
  it("holds the fill until a confirmed plan ends, even once the section is closed", async () => {
    const user = userEvent.setup();
    let indexCalls = 0;
    let typesCalls = 0;
    let finish: (() => void) | undefined;
    const { router, scanCompleted } = setup("/type/promotion", {
      "mailbox.types": () => {
        typesCalls += 1;
        return { personal: 4, transactional: 0, notification: 0, newsletter: 0, promotion: 38 };
      },
      "review.indexSenders": () => {
        indexCalls += 1;
        return { indexed: 0 };
      },
      "cleanup.apply": (input) =>
        new Promise((resolve) => {
          finish = () =>
            resolve({
              batchId: "b1",
              applied: input.messageIds.length,
              queued: 0,
              refused: 0,
              failed: 0,
            });
        }),
    });
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await confirmPlan(user, bar);
    await waitFor(() => expect(finish).toBeDefined());
    await router.navigate({ to: "/type/$typeId", params: { typeId: "personal" } });
    const counted = typesCalls;
    await scanCompleted();
    await waitFor(() => expect(typesCalls).toBeGreaterThan(counted));
    expect(indexCalls).toBe(0);
    finish?.();
    await waitFor(() => expect(indexCalls).toBe(1));
  });

  // Guards: a fill re-keying a sender while a Move to… still walks it by key, once the section closed.
  it("holds the fill until a Move to… ends, even once the section is closed", async () => {
    const user = userEvent.setup();
    let indexCalls = 0;
    let typesCalls = 0;
    let finish: (() => void) | undefined;
    const { router, scanCompleted } = setup("/type/promotion", {
      "mailbox.types": () => {
        typesCalls += 1;
        return { personal: 4, transactional: 0, notification: 0, newsletter: 0, promotion: 38 };
      },
      "review.indexSenders": () => {
        indexCalls += 1;
        return { indexed: 0 };
      },
      "review.senderMessages": () => ({ messageIds: ["m1", "m2"], more: false }),
      "cleanup.retype": (input) =>
        new Promise((resolve) => {
          finish = () =>
            resolve({
              moved: input.messageIds.length,
              previous: [{ type: "promotion" as const, messageIds: input.messageIds }],
            });
        }),
    });
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    await waitFor(() => expect(finish).toBeDefined());
    await router.navigate({ to: "/type/$typeId", params: { typeId: "personal" } });
    const counted = typesCalls;
    await scanCompleted();
    await waitFor(() => expect(typesCalls).toBeGreaterThan(counted));
    expect(indexCalls).toBe(0);
    finish?.();
    await waitFor(() => expect(indexCalls).toBe(1));
  });

  // Guards: a fill batch that fails leaving the section locked for good.
  it("unlocks when the batch in flight fails", async () => {
    let fail: (() => void) | undefined;
    const { router, scanCompleted } = setup("/type/personal", {
      "review.indexSenders": () =>
        new Promise<{ indexed: number }>((_resolve, reject) => {
          fail = () => reject(new Error("provider offline"));
        }),
    });
    await scanCompleted();
    await waitFor(() => expect(fail).toBeDefined());
    await router.navigate({ to: "/type/$typeId", params: { typeId: "promotion" } });
    expect(await screen.findByText("Sorting senders")).toBeTruthy();
    fail?.();
    await waitFor(() => expect(screen.queryByText("Sorting senders")).toBeNull());
    const pick = await screen.findByRole("button", { name: "Pick Sender sure1" });
    expect(pick.closest("fieldset")?.disabled).toBe(false);
  });

  // Guards: a list name that opens no panel, or a panel the list does not mark as open.
  it("opens a sender's panel from its name and marks the name as open", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    const name = await screen.findByRole("button", { name: "Sender sure1" });
    await user.click(name);
    expect(await screen.findByRole("region", { name: "Sender sure1" })).toBeTruthy();
    expect(name.getAttribute("aria-current")).toBe("true");
  });

  // Guards: a Keep the person cannot take back, or a button that offers it for a sender that is not kept.
  it("removes Keep from an open kept sender, and offers it on no other", async () => {
    const user = userEvent.setup();
    const unkept: InputOf<"cleanup.unkeep">[] = [];
    setup("/type/promotion", {
      "review.senders": ({ confidence }) => {
        const items = confidence === "call" ? [row("call", { kept: true })] : GROUPS.sure;
        return { total: 10, items, nextCursor: null, asOf: NOW_ISO };
      },
      "cleanup.unkeep": (input) => {
        unkept.push(input);
        return undefined;
      },
    });
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    expect(screen.queryByRole("button", { name: "Stop keeping" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Promotions" }));
    await user.click(screen.getByRole("button", { name: "Sender call" }));

    await user.click(await screen.findByRole("button", { name: "Stop keeping" }));

    expect(await screen.findByText("Sender call is no longer kept.")).toBeTruthy();
    expect(unkept).toEqual([{ accountId: "a1", senderKey: "d:call.example" }]);
  });

  // Guards: a sender still open after the person moved to another section.
  it("closes the open sender when another section opens", async () => {
    const user = userEvent.setup();
    const { router } = setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    expect(await screen.findByRole("region", { name: "Sender sure1" })).toBeTruthy();
    await router.navigate({ to: "/type/$typeId", params: { typeId: "newsletter" } });
    expect(await screen.findByRole("dialog", { name: "Newsletters" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Sender sure1" })).toBeNull();
  });

  // Guards: e pressed after opening a sender from the list doing nothing, or deciding another sender than the one in the panel.
  it("moves the keys to a sender opened from the list, so e archives the sender in the panel", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.keyboard("e");
    const panel = await screen.findByRole("region", { name: "Sender call" });
    expect(
      within(panel).getByRole("button", { name: "Archive" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  // Guards: a move with nothing picked that cannot be run, or a button that says neither how many nor where.
  it("offers no plan while nothing is picked, then names the act, the count and the undo", async () => {
    const user = userEvent.setup();
    setup("/type/notification", {
      "review.section": () => ({
        sure: totalsOf([]),
        call: totalsOf(GROUPS.call),
        kept: totalsOf([]),
        protected: totalsOf([]),
      }),
    });
    const pick = await screen.findByRole("button", { name: "Pick Sender call" });
    expect(screen.queryByRole("region", { name: "Your plan" })).toBeNull();
    await user.click(pick);
    const bar = await screen.findByRole("region", { name: "Your plan" });
    expect(within(bar).getByText("30 days")).toBeTruthy();
    expect(within(bar).getByRole("button", { name: "Archive 6 emails" })).toBeTruthy();
  });

  // Guards: an unsubscribe confirmed without being told it is final, or a sender count in the question that is not the one unsubscribed.
  it("names unsubscribing on the button and says that part can't be undone, then unsubscribes the senders it counted", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/newsletter");
    await user.click(await readyButton("Unsubscribe and archive 20 emails…"));
    const asked = await screen.findByRole("alert");
    expect(asked.textContent).toContain("Unsubscribe and archive 20 emails from 2 senders");
    expect(asked.textContent).toContain(
      "I unsubscribe you from 2 senders. This part can’t be undone.",
    );
    await user.click(within(asked).getByRole("button", { name: "Cancel" }));
    expect(applied).toEqual([]);
    await confirmUnsubscribe(user);
    expect(await screen.findByText(/Done: 2 emails moved, 2 senders unsubscribed/u)).toBeTruthy();
    expect(applied.map((each) => [each.kind, each.messageIds.length])).toEqual([
      ["unsubscribe", 1],
      ["unsubscribe", 1],
      ["archive", 2],
    ]);
  });

  // Guards: a Cancel that does nothing, or that leaves the page under the panel.
  it("closes the panel on Cancel and stays on the page", async () => {
    const user = userEvent.setup();
    const { router, applied } = setup("/type/promotion");
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await user.click(within(bar).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.state.location.href).toBe("/cleanup");
    expect(applied).toEqual([]);
  });

  // Guards: an unsubscribe, which cannot be undone, run by Enter on arrival or without being confirmed.
  it("runs an unsubscribe only once confirmed, and once", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/newsletter");
    const button = await readyButton("Unsubscribe and archive 20 emails…");
    expect(document.activeElement).not.toBe(button);
    await user.click(button);
    await screen.findByRole("alert");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(applied).toEqual([]);

    await confirmUnsubscribe(user);
    expect(await screen.findByText(/Done: 2 emails moved, 2 senders unsubscribed/u)).toBeTruthy();
    // Once for each of the two senders.
    expect(applied.filter((each) => each.kind === "unsubscribe")).toHaveLength(2);
  });

  // Guards: a run that picks again the senders the person took out, so the next click acts on them.
  it("keeps a sender taken out still out after a run", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    const pick = async () => screen.findByRole("button", { name: "Pick Sender sure1" });
    await user.click(await pick());
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await user.click(
      await within(bar).findByRole("button", { name: "Move 10 emails to the Trash" }),
    );
    expect(await screen.findByText(/Done: 2 emails moved/u)).toBeTruthy();
    expect((await pick()).getAttribute("aria-pressed")).toBe("false");
  });

  // Guards: the question saying every sender is unsubscribed when only some have a link.
  it("counts only the senders it can unsubscribe", async () => {
    const user = userEvent.setup();
    setup("/type/newsletter", {
      "review.section": () => ({
        sure: { ...totalsOf(GROUPS.sure), unsubscribable: 1 },
        call: totalsOf(GROUPS.call),
        kept: totalsOf([]),
        protected: totalsOf(GROUPS.protected),
      }),
    });
    await user.click(await readyButton("Unsubscribe and archive 20 emails…"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "I unsubscribe you from 1 sender. This part can’t be undone.",
    );
  });

  // Guards: a run that throws clearing the person's Keep and Archive choices, so the card offers the section's Trash for them.
  it("keeps every choice after a run that fails", async () => {
    const user = userEvent.setup();
    setup("/type/promotion", {
      "cleanup.apply": () => {
        throw new Error("worker gone");
      },
    });
    const choose = async (name: string, act: string) => {
      await user.click(await screen.findByRole("button", { name }));
      const panel = await screen.findByRole("region", { name });
      await user.click(within(panel).getByRole("button", { name: act }));
      await user.click(screen.getByRole("button", { name: "Promotions" }));
    };
    await choose("Sender sure1", "Archive");
    await choose("Sender sure2", "Keep");
    const bar = await screen.findByRole("region", { name: "Your plan" });
    const act = (await within(bar).findByRole("button", { name: "Archive 10 emails" })).textContent;
    await confirmPlan(user, bar);
    await waitFor(() => expect(actOf(bar).textContent).toBe(act));
    expect(act).toBe("Archive 10 emails");
    await user.click(screen.getByRole("button", { name: "Sender sure2" }));
    const panel = await screen.findByRole("region", { name: "Sender sure2" });
    expect(within(panel).getByRole("button", { name: "Keep" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  // Guards: a sure sender set to Archive that stays in the list after a partly failed run, then picked again for the Trash.
  it("never offers the Trash for a sender set to Archive after a partly failed run", async () => {
    const user = userEvent.setup();
    setup("/type/promotion", {
      "cleanup.apply": (input) => ({
        batchId: "b1",
        applied: 0,
        queued: 0,
        refused: input.messageIds.length,
        failed: 0,
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    const panel = await screen.findByRole("region", { name: "Sender sure1" });
    await user.click(within(panel).getByRole("button", { name: "Archive" }));
    await user.click(screen.getByRole("button", { name: "Promotions" }));
    await user.click(screen.getByRole("button", { name: "Pick Sender sure2" }));
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await user.click(await within(bar).findByRole("button", { name: "Archive 10 emails" }));
    expect(await screen.findByText(/left alone/u)).toBeTruthy();
    const pick = await screen.findByRole("button", { name: "Pick Sender sure1" });
    expect(pick.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("button", { name: /to the Trash$/u })).toBeNull();
  });

  // Guards: a decision that ran before a later step failed, still counted in the card and run a second time.
  it("takes a decision that ran out of the card when a later step fails", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/promotion", {
      "review.senderMessages": (input) => ({
        messageIds: "senderKeys" in input ? input.senderKeys.map((key) => `m-${key}`) : [],
        more: false,
      }),
      "cleanup.apply": (input) => {
        if (input.messageIds.includes("m-d:call.example")) throw new Error("offline");
        applied.push(input);
        return {
          batchId: "b1",
          applied: input.messageIds.length,
          queued: 0,
          refused: 0,
          failed: 0,
        };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Pick none" }));
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    const panel = await screen.findByRole("region", { name: "Sender sure1" });
    await user.click(within(panel).getByRole("button", { name: "Archive" }));
    await user.click(screen.getByRole("button", { name: "Promotions" }));
    await user.click(screen.getByRole("button", { name: "Pick Sender call" }));
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await confirmPlan(user, bar);
    await waitFor(() => expect(applied.map((each) => each.kind)).toEqual(["archive"]));
    await waitFor(() =>
      expect(within(bar).getByRole("button", { name: "Move 6 emails to the Trash" })).toBeTruthy(),
    );
    expect(
      screen.getByRole("button", { name: "Pick Sender sure1" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  // Guards: Undo after a failed run bringing back a plan whose sender already moved, picked again for a stronger act.
  it("offers no Undo of the plan after a run that failed part way", async () => {
    const user = userEvent.setup();
    setup("/type/promotion", {
      "review.senderMessages": (input) => ({
        messageIds: "senderKeys" in input ? input.senderKeys.map((key) => `m-${key}`) : [],
        more: false,
      }),
      "cleanup.apply": (input) => {
        if (input.messageIds.includes("m-d:call.example")) throw new Error("offline");
        return { batchId: "b1", applied: 1, queued: 0, refused: 0, failed: 0 };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Pick none" }));
    await user.click(await screen.findByRole("button", { name: "Pick all" }));
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    const panel = await screen.findByRole("region", { name: "Sender sure1" });
    await user.click(within(panel).getByRole("button", { name: "Archive" }));
    await user.click(screen.getByRole("button", { name: "Promotions" }));
    await user.click(screen.getByRole("button", { name: "Pick Sender call" }));
    await confirmPlan(user, await screen.findByRole("region", { name: "Your plan" }));
    await screen.findByText(/^Done:/u);
    await user.keyboard("zzzz");
    expect(
      screen.getByRole("button", { name: "Pick Sender sure1" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  // Guards: a failed read of the plan's figures falling back to the whole section, so the card offers senders the person took out.
  it("offers nothing to run while the plan's figures cannot be read, and Try again reads them", async () => {
    const user = userEvent.setup();
    let failing = true;
    setup("/type/promotion", {
      "review.section": ({ except = [] }) => {
        if (except.length > 0 && failing) throw new Error("worker gone");
        const outside = (rows: Row[]) =>
          totalsOf(rows.filter((r) => !except.some((out) => out.senderKey === r.senderKey)));
        return {
          sure: outside(GROUPS.sure),
          call: outside(GROUPS.call),
          kept: outside(GROUPS.kept),
          protected: outside(GROUPS.protected),
        };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Pick Sender sure1" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "I couldn’t count this plan, so nothing runs yet.",
    );
    expect(screen.queryByRole("button", { name: /to the Trash$/u })).toBeNull();
    failing = false;
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Try again" }));
    const bar = await screen.findByRole("region", { name: "Your plan" });
    expect(
      await within(bar).findByRole("button", { name: "Move 10 emails to the Trash" }),
    ).toBeTruthy();
  });

  // Guards: the card vanishing and the page jumping while the first count without a changed sender is read.
  it("keeps the card in place, unable to run, until the first count without a changed sender returns", async () => {
    const user = userEvent.setup();
    let release: (() => void) | undefined;
    const outsideOf = (except: readonly { senderKey: string }[]) => {
      const left = (rows: Row[]) =>
        totalsOf(rows.filter((r) => !except.some((out) => out.senderKey === r.senderKey)));
      return {
        sure: left(GROUPS.sure),
        call: left(GROUPS.call),
        kept: left(GROUPS.kept),
        protected: left(GROUPS.protected),
      };
    };
    setup("/type/promotion", {
      "review.section": ({ except = [] }) =>
        except.length === 0
          ? outsideOf(except)
          : new Promise((resolve) => {
              release = () => resolve(outsideOf(except));
            }),
    });
    await user.click(await screen.findByRole("button", { name: "Pick Sender sure1" }));
    await waitFor(() => expect(release).toBeDefined());
    const bar = screen.getByRole("region", { name: "Your plan" });
    expect(
      within(bar)
        .getByRole("button", { name: /to the Trash$/u })
        .hasAttribute("disabled"),
    ).toBe(true);
    release?.();
    expect(
      await within(bar).findByRole("button", { name: "Move 10 emails to the Trash" }),
    ).toHaveProperty("disabled", false);
  });

  // Guards: a row's act changed in the menu but not in the card.
  it("recounts the card when a row's act changes in its menu", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Act for Sender sure1: Trash" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Keep" }));
    const bar = screen.getByRole("region", { name: "Your plan" });
    await waitFor(() =>
      expect(within(bar).getByRole("button", { name: "Move 10 emails to the Trash" })).toBeTruthy(),
    );
    expect(screen.getByRole("button", { name: "Act for Sender sure1: Keep" })).toBeTruthy();
    await confirmPlan(user, bar);
    await waitFor(() => expect(applied.map((each) => each.kind)).toEqual(["trash"]));
  });

  // Guards: a protected sender confirmed after a gentler act was chosen, then run with the move's stronger act.
  it("runs the act chosen for a protected sender, not the move's", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Show" }));
    await user.click(await screen.findByRole("button", { name: "Act for Sender prot: Choose" }));
    expect((await screen.findAllByRole("menuitemradio")).map((each) => each.textContent)).toEqual([
      "Trash",
      "Archive",
      "Keep",
    ]);
    await user.click(screen.getByRole("menuitemradio", { name: "Archive" }));
    await user.click(await screen.findByRole("button", { name: "Pick it anyway" }));
    await user.click(screen.getByRole("button", { name: "Pick none" }));
    await confirmPlan(user, screen.getByRole("region", { name: "Your plan" }));
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(applied[0]).toMatchObject({ kind: "archive", includeProtected: true });
  });

  // Guards: a protected sender's pending confirm outliving a later choice, so Pick it anyway trashes a sender set to Keep.
  it("drops a protected sender's pending confirm once another act is chosen", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Show" }));
    await user.click(await screen.findByRole("button", { name: "Act for Sender prot: Choose" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Trash" }));
    await screen.findByRole("button", { name: "Pick it anyway" });
    await user.click(screen.getByRole("button", { name: "Act for Sender prot: Choose" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Keep" }));
    expect(await screen.findByRole("button", { name: "Act for Sender prot: Keep" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pick it anyway" })).toBeNull();
  });

  // Guards: a protected sender set to Keep then to Trash without the confirm, as if Keep had picked it.
  it("asks again before a protected sender set to Keep gets a stronger act", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Show" }));
    await user.click(await screen.findByRole("button", { name: "Act for Sender prot: Choose" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Keep" }));
    await user.click(await screen.findByRole("button", { name: "Act for Sender prot: Keep" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Trash" }));
    expect(await screen.findByRole("button", { name: "Pick it anyway" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Act for Sender prot: Keep" })).toBeTruthy();
  });

  // Guards: an act menu offering what the move cannot do here, or A doing nothing.
  it("offers the move's act, Archive and Keep, and A opens the focused row's menu", async () => {
    const user = userEvent.setup();
    setup("/type/notification");
    await screen.findByRole("button", { name: "Act for Sender sure1: Archive" });
    await user.keyboard("ja");
    expect((await screen.findAllByRole("menuitemradio")).map((each) => each.textContent)).toEqual([
      "Archive",
      "Keep",
    ]);
  });

  // Guards: Start on Your call landing on a list where the person has to look for their senders.
  it("lands from Your call with its first sender focused, in a panel that closes to Clean up", async () => {
    const user = userEvent.setup();
    const { router } = setup("/type/promotion#your-call");
    await waitFor(() =>
      expect(document.querySelector("[data-focused=true]")?.getAttribute("data-row")).toBe(
        "a1|d:call.example",
      ),
    );
    expect(screen.getByRole("dialog", { name: "Promotions" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(router.state.location.href).toBe("/cleanup"));
  });

  // Guards: the "can go" figure opening a list of moves that leads nowhere, or with no way back to it.
  it("opens a move from the list of moves, and goes back to the list", async () => {
    const user = userEvent.setup();
    setup("/overview?move=all", {
      "documents.kinds": () => ({
        kinds: [],
        fallback: null,
        folders: { default: null, kinds: {} },
        unread: 0,
        unreachable: null,
      }),
    });
    const list = await screen.findByRole("dialog", { name: "Moves" });
    await user.click(await within(list).findByRole("button", { name: "Promotions" }));
    expect(await screen.findByRole("button", { name: "Pick Sender sure1" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Moves" }));
    expect(await within(list).findByRole("button", { name: "Promotions" })).toBeTruthy();
  });

  // Guards: Next after a run sending the person to a kind with nothing to clear.
  it("offers the next move after a run, biggest first", async () => {
    const user = userEvent.setup();
    const empty = {
      senders: 0,
      emails: 0,
      sizeBytes: null,
      unsubscribable: 0,
      archivableSenders: 0,
      archivableEmails: 0,
      archivableBytes: null,
    };
    const some = {
      senders: 1,
      emails: 5,
      sizeBytes: 10,
      unsubscribable: 1,
      archivableSenders: 1,
      archivableEmails: 5,
      archivableBytes: 10,
    };
    setup("/type/promotion", {
      "review.section": ({ type }) =>
        type === "promotion"
          ? {
              sure: totalsOf(GROUPS.sure),
              call: totalsOf(GROUPS.call),
              kept: totalsOf(GROUPS.kept),
              protected: totalsOf(GROUPS.protected),
            }
          : {
              sure: type === "newsletter" ? some : empty,
              call: empty,
              kept: empty,
              protected: empty,
            },
      "documents.kinds": () => ({
        kinds: [],
        fallback: null,
        folders: { default: null, kinds: {} },
        unread: 0,
        unreachable: null,
      }),
    });
    await confirmPlan(user, await screen.findByRole("region", { name: "Your plan" }));
    expect(await screen.findByRole("link", { name: "Next: Newsletters" })).toBeTruthy();
  });

  // Guards: a kind with nothing in it after a finished read, shown as a list, a plan or a read still running.
  it("says there is nothing to clean in a kind left empty after a finished read", async () => {
    const none = {
      senders: 0,
      emails: 0,
      sizeBytes: null,
      unsubscribable: 0,
      archivableSenders: 0,
      archivableEmails: 0,
      archivableBytes: null,
    };
    setup("/type/newsletter", {
      "review.section": () => ({ sure: none, call: none, kept: none, protected: none }),
    });
    expect(await screen.findByText("Nothing to clean here")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Your plan" })).toBeNull();
    expect(screen.queryByText(/read so far/)).toBeNull();
  });

  // Guards: a sender opening somewhere else than the panel, or a way back that loses the person's place.
  it("opens a sender one level down in the panel, and back returns to its name", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    const name = await screen.findByRole("button", { name: "Sender call" });
    await user.click(name);
    const sheet = await screen.findByRole("dialog", { name: "Sender call" });
    expect(within(sheet).getByRole("button", { name: "Archive" })).toBeTruthy();
    await user.click(within(sheet).getByRole("button", { name: "Promotions" }));
    await waitFor(() => expect(document.activeElement).toBe(name));
  });

  // Guards: j moving behind an open sender, so e then decides a sender the person cannot see.
  it("keeps the keys on the open sender", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    const panel = await screen.findByRole("region", { name: "Sender sure1" });
    await user.keyboard("je");
    expect(
      within(panel).getByRole("button", { name: "Archive" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  // Guards: "Done" still claiming the move after Undo, or an undo that hides that the unsubscribe stands (AGENTS.md rule 15).
  it("says what Undo restored and that the unsubscribe stands", async () => {
    const user = userEvent.setup();
    setup("/type/newsletter", {
      "cleanup.undo": () => ({
        undone: 1,
        alreadyUndone: 0,
        irreversible: 1,
        notApplied: 0,
        failed: 0,
        emailsUndone: 1,
        emailsRemaining: 0,
      }),
    });
    await confirmUnsubscribe(user);
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(
      await screen.findByText(
        /Undone: 2 emails are back where they were\. You stay unsubscribed from 2 senders\./u,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Done:/u)).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  // Guards: an Undo that left mail where it went reported as restored, or leaving no way to try again.
  it.each(["failed", "irreversible", "notApplied"] as const)(
    "says Undo did not restore everything when one action comes back %s, and keeps Undo",
    async (left) => {
      const user = userEvent.setup();
      setup("/type/promotion", {
        "cleanup.undo": () => ({
          undone: 1,
          alreadyUndone: 0,
          irreversible: 0,
          notApplied: 0,
          failed: 0,
          emailsUndone: 1,
          emailsRemaining: 0,
          [left]: 1,
        }),
      });
      await user.click(await readyButton("Move 20 emails to the Trash"));
      await user.click(await screen.findByRole("button", { name: "Undo" }));
      expect(await screen.findByText(/I couldn’t undo all of it/u)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    },
  );

  // Guards: a failed unsubscribe on the screen covering a move that Undo could not put back.
  it("keeps Undo when a move was not put back beside a failed unsubscribe", async () => {
    const user = userEvent.setup();
    setup("/type/newsletter", {
      "cleanup.apply": ({ kind, messageIds = [] }) =>
        kind === "unsubscribe"
          ? { batchId: "b1", applied: 0, queued: 0, refused: 0, failed: messageIds.length }
          : { batchId: "b1", applied: messageIds.length, queued: 0, refused: 0, failed: 0 },
      "cleanup.undo": () => ({
        undone: 1,
        alreadyUndone: 0,
        irreversible: 0,
        notApplied: 1,
        failed: 0,
        emailsUndone: 20,
        emailsRemaining: 0,
      }),
    });
    await confirmUnsubscribe(user);
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(await screen.findByText(/^I couldn’t undo all of it/u)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  });

  // Guards: a failed unsubscribe reported as a count, leaving no way to know which list still writes.
  it("names the sender it could not unsubscribe", async () => {
    const user = userEvent.setup();
    let asked = 0;
    setup("/type/newsletter", {
      "cleanup.apply": ({ kind, messageIds = [] }) => {
        const failed = kind === "unsubscribe" && asked++ === 0 ? messageIds.length : 0;
        return {
          batchId: "b1",
          applied: messageIds.length - failed,
          queued: 0,
          refused: 0,
          failed,
        };
      },
    });
    await confirmUnsubscribe(user);
    expect(await screen.findByText(/Not unsubscribed from: Sender sure1\./u)).toBeTruthy();
  });

  // Guards: a run cut short by an error, leaving the senders it never reached unmentioned.
  it("ends as failed and names the sender it never reached", async () => {
    const user = userEvent.setup();
    let asked = 0;
    setup("/type/newsletter", {
      "cleanup.apply": ({ kind, messageIds = [] }) => {
        if (kind === "unsubscribe" && asked++ === 1) throw new Error("worker gone");
        return { batchId: "b1", applied: messageIds.length, queued: 0, refused: 0, failed: 0 };
      },
    });
    await confirmUnsubscribe(user);
    expect(await screen.findByText("I couldn’t do that. Nothing was lost.")).toBeTruthy();
    expect(
      await screen.findByText(/1 sender unsubscribed\. Not unsubscribed from: Sender sure2\./u),
    ).toBeTruthy();
  });

  // Guards: a panel closed mid-move, taking the progress, the result and its Undo with it.
  it("stays open while a move is applying, then shows its result and Undo", async () => {
    const user = userEvent.setup();
    let end = () => {};
    const running = new Promise<void>((resolve) => {
      end = resolve;
    });
    setup("/type/promotion", {
      "cleanup.apply": async () => {
        await running;
        return { batchId: "b1", applied: 2, queued: 0, refused: 0, failed: 0 };
      },
    });
    await user.click(await readyButton("Move 20 emails to the Trash"));
    await screen.findByText(/Moving your email/u);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Close" })).toHaveProperty("disabled", true);
    end();
    expect(await screen.findByText(/^Done:/u)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  // Guards: focus falling to the page body after a confirmed move or its Undo, so a keyboard user starts over.
  it("moves the focus to the result line after a move and after its Undo", async () => {
    const user = userEvent.setup();
    await confirmSeenWorking(user);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Undo" }));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Undone:/u));
  });

  // Guards: a menu that only says there is no topic, while topics cannot be made.
  it("offers no topic menu while there is no topic", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("button", { name: "Sender sure1" }));
    const panel = await screen.findByRole("region", { name: "Sender sure1" });
    expect(within(panel).getByRole("button", { name: "Move to…" })).toBeTruthy();
    expect(within(panel).queryByRole("button", { name: "Add to a topic" })).toBeNull();
  });

  // Guards: the result line grabbing the focus again on a later render, after the person left it.
  it("takes the focus once per result, not on a later render", async () => {
    const user = userEvent.setup();
    await confirmSeenWorking(user);
    (document.activeElement as HTMLElement).blur();
    fireEvent.click(screen.getByRole("button", { name: "Pick Sender call" }));
    await screen.findByRole("button", { name: "Pick Sender call", pressed: true });
    expect(document.activeElement).toBe(document.body);
  });
});
