// @vitest-environment jsdom

import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

Element.prototype.setPointerCapture ??= () => undefined;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => undefined;

configure({ asyncUtilTimeout: 5000 });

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
});

type Procedures = Parameters<typeof serveRpc>[1]["procedures"];

type Subscriptions = Parameters<typeof serveRpc>[1]["subscriptions"];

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
  const events: { emit?: (event: EventOf<"app.events">) => void } = {};
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "owner@example.test" },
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
      "review.section": () => ({
        sure: totalsOf(GROUPS.sure),
        call: totalsOf(GROUPS.call),
        kept: totalsOf(GROUPS.kept),
        protected: totalsOf(GROUPS.protected),
      }),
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
      }),
      ...over,
    },
    subscriptions: {
      "app.events": (_input, emit) => {
        events.emit = emit;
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
  /** The account's scan ended well, as the worker says it. */
  const scanCompleted = async () => {
    await waitFor(() => expect(events.emit).toBeDefined());
    events.emit?.({ type: "ScanCompleted", accountId: "a1", processed: 1 });
  };
  return { applied, messaged, listed, router, scanCompleted };
};

/** Opens the plan's act, then confirms with the button that names the same act. */
const confirmPlan = async (user: ReturnType<typeof userEvent.setup>, bar: HTMLElement) => {
  const ask = within(bar).getByRole("button", { name: /…$/u });
  const act = (ask.textContent ?? "").replace(/…$/u, "");
  await user.click(ask);
  await user.click(within(bar).getByRole("button", { name: act }));
};

describe("a cleanup section", () => {
  // Guards: Pochi's pre-picks reaching a sender he is unsure of, or the plan moving a different set than "every sure sender".
  it("pre-picks only the sure senders and confirms them in one inline step, by confidence", async () => {
    const user = userEvent.setup();
    const { applied, messaged } = setup("/type/promotion");
    expect(
      await screen.findByText(/I’d move the mail of the 2 senders you never open/u),
    ).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "List" }));
    const pick = async (name: string) => screen.findByRole("button", { name: `Pick ${name}` });
    expect((await pick("Sender sure1")).getAttribute("aria-pressed")).toBe("true");
    expect((await pick("Sender call")).getAttribute("aria-pressed")).toBe("false");
    const bar = screen.getByRole("region", { name: "Your plan" });
    expect(within(bar).getByText(/2 senders · 20 emails · frees 2 MB/u)).toBeTruthy();

    await user.click(within(bar).getByRole("button", { name: "Move 20 emails to the Trash…" }));
    expect(
      within(bar).getByRole("heading", { name: "Move 20 emails from 2 senders to the Trash" }),
    ).toBeTruthy();
    expect(within(bar).getByText(/20 emails go to the Trash. This frees 2 MB./u)).toBeTruthy();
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
    await user.click(await screen.findByRole("button", { name: "Show" }));
    const protectedPick = await screen.findByRole("button", { name: "Pick Sender prot" });
    await user.click(protectedPick);
    expect(protectedPick.getAttribute("aria-pressed")).toBe("false");
    await user.click(await screen.findByRole("button", { name: "Pick it anyway" }));
    expect(protectedPick.getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Pick none" }));
    const bar = screen.getByRole("region", { name: "Your plan" });
    await confirmPlan(user, bar);
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(messaged[0]).toEqual({
      accountId: "a1",
      type: "promotion",
      senderKeys: ["d:prot.example"],
    });
    expect(applied[0]).toMatchObject({ kind: "trash", includeProtected: true });
  });

  // Guards: e, # or u deciding a protected sender with no confirm line, or a row key acting on a sender out of sight on the map (ADR 0012).
  it("sends e on a protected sender to its confirm line, and row keys do nothing on the map", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await screen.findByText(/I’d move the mail/u);
    await user.keyboard("jx");
    expect(screen.getByText(/2 senders · 20 emails/u)).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "List" }));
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
      await user.click(await screen.findByRole("tab", { name: "List" }));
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
    expect(await screen.findByText(/Done: 2 emails moved\. 18 emails left alone/u)).toBeTruthy();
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

  // Guards: a section header that stays at its first count while the scan adds mail.
  it("reads the section again while the scan brings mail, as the sidebar does", async () => {
    let reads = 0;
    const scans: ((event: EventOf<"scan.progress">) => void)[] = [];
    setup(
      "/type/promotion",
      {
        "review.section": () => {
          reads += 1;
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
      "review.section": () => {
        reads += 1;
        if (reads === 1) throw new Error("storage busy");
        return {
          sure: totalsOf(GROUPS.sure),
          call: totalsOf(GROUPS.call),
          kept: totalsOf(GROUPS.kept),
          protected: totalsOf(GROUPS.protected),
        };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/I’d move the mail/u)).toBeTruthy();
  });

  // Guards: one map box summing a company over two accounts while acting on one of them (shown ≠ acted).
  it("draws one box per account for a company in two accounts, each naming its account", async () => {
    setup("/type/promotion", {
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "one@example.test" },
        { id: "a2", provider: "google" as const, displayName: "two@example.test" },
      ],
      "review.section": () => ({
        sure: { senders: 2, emails: 20, sizeBytes: 2_000_000, unsubscribable: 2 },
        call: totalsOf([]),
        kept: totalsOf([]),
        protected: totalsOf([]),
      }),
      "review.senders": (input) => {
        const items =
          input.confidence === undefined && input.accountIds.length === 1
            ? [row("same", { accountId: input.accountIds[0] ?? "" })]
            : [];
        return { total: 10, items, nextCursor: null, asOf: NOW_ISO };
      },
    });
    const boxes = await screen.findAllByRole("button", { name: /Sender same/u });
    expect(boxes.map((box) => box.textContent)).toEqual([
      expect.stringContaining("one@example.test"),
      expect.stringContaining("two@example.test"),
    ]);
  });
  // Guards: moving a sender's mail to another type lost with the old list (#287), or a move that cannot be taken back.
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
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
  // Guards: a sender moved out of the section still counted in the plan, so the bar says 10 emails while 20 move (shown ≠ acted), or z bringing it back.
  it("forgets a moved sender in the plan and its undo steps, so the bar says what the plan moves", async () => {
    const user = userEvent.setup();
    let movedOut = false;
    const sure = () => (movedOut ? GROUPS.sure.slice(1) : GROUPS.sure);
    const messaged: InputOf<"review.senderMessages">[] = [];
    setup("/type/promotion", {
      "review.section": () => ({
        sure: totalsOf(sure()),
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
    await user.click(await screen.findByRole("button", { name: "Pick Sender sure1" }));
    const bar = screen.getByRole("region", { name: "Your plan" });
    expect(within(bar).getByText(/^1 sender · 10 emails/u)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Sender sure1" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Pick Sender sure1" })).toBeNull(),
    );
    expect(within(bar).getByText(/^1 sender · 10 emails/u)).toBeTruthy();
    await user.keyboard("z");
    expect(within(bar).getByText(/^1 sender · 10 emails/u)).toBeTruthy();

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
    await user.click(await screen.findByRole("tab", { name: "List" }));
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
    const pick = await screen.findByRole("button", { name: "Pick Sender sure1" });
    await user.click(pick);
    expect(pick.getAttribute("aria-pressed")).toBe("false");
    await user.click(screen.getByRole("button", { name: "Sender sure1" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    expect(await screen.findByText(/Moved 1 email.*I couldn’t do that/u)).toBeTruthy();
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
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
    expect(
      await screen.findByText("I’m still sorting your senders by company. One moment."),
    ).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "List" }));
    const before = await screen.findByRole("button", { name: "Pick Sender sure1" });
    expect(before.closest("fieldset")?.disabled).toBe(true);
    await user.keyboard("jx");
    calls[0]?.();
    expect(await screen.findByText(/I’d move the mail of the 2 senders/u)).toBeTruthy();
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
    // The event has landed once the counts it makes stale are read again.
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
    await user.click(await screen.findByRole("tab", { name: "List" }));
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.click(await screen.findByRole("button", { name: "Move to…" }));
    await user.click(await screen.findByRole("menuitem", { name: "Personal" }));
    await waitFor(() => expect(finish).toBeDefined());
    await router.navigate({ to: "/type/$typeId", params: { typeId: "personal" } });
    // The event has landed once the counts it makes stale are read again.
    const counted = typesCalls;
    await scanCompleted();
    await waitFor(() => expect(typesCalls).toBeGreaterThan(counted));
    expect(indexCalls).toBe(0);
    finish?.();
    await waitFor(() => expect(indexCalls).toBe(1));
  });

  // Guards: a fill batch that fails leaving the section locked for good.
  it("unlocks when the batch in flight fails", async () => {
    const user = userEvent.setup();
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
    expect(
      await screen.findByText("I’m still sorting your senders by company. One moment."),
    ).toBeTruthy();
    fail?.();
    expect(await screen.findByText(/I’d move the mail of the 2 senders/u)).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "List" }));
    const pick = await screen.findByRole("button", { name: "Pick Sender sure1" });
    expect(pick.closest("fieldset")?.disabled).toBe(false);
  });

  // Guards: Map or List forgotten when another section opens or the app restarts.
  it("keeps the Map or List choice for every section and the next launch", async () => {
    const user = userEvent.setup();
    const { router } = setup("/type/promotion");
    const selected = async (name: string) =>
      (await screen.findByRole("tab", { name })).getAttribute("aria-selected");
    expect(await selected("Map")).toBe("true");
    await user.click(screen.getByRole("tab", { name: "List" }));
    await router.navigate({ to: "/type/$typeId", params: { typeId: "newsletter" } });
    await waitFor(async () => expect(await selected("List")).toBe("true"));
    cleanup();

    setup("/type/notification");
    expect(await selected("List")).toBe("true");
  });

  // Guards: a map box and a list name opening different things, or a panel left open for a sender the new view does not show.
  it("opens the same panel from a map box or a list name, and switching the view closes it with focus on the switch", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    const panel = () => screen.queryByRole("button", { name: "Close" });
    const [box] = await screen.findAllByRole("button", { name: /^Sender sure1/u });
    await user.click(box as HTMLElement);
    expect(await screen.findByRole("region", { name: "Sender sure1" })).toBeTruthy();
    const list = screen.getByRole("tab", { name: "List" });
    await user.click(list);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(list);
    const name = await screen.findByRole("button", { name: "Sender sure1" });
    await user.click(name);
    expect(await screen.findByRole("region", { name: "Sender sure1" })).toBeTruthy();
    expect(name.getAttribute("aria-current")).toBe("true");
    await user.click(screen.getByRole("tab", { name: "Map" }));
    expect(panel()).toBeNull();
  });

  // Guards: the map's tail box switching to the List view as if it were a sender.
  it("says the smaller senders are in the List view, and their box is not a button", async () => {
    const user = userEvent.setup();
    setup("/type/promotion", {
      "review.section": () => ({
        sure: { senders: 30, emails: 400, sizeBytes: 2_000_000, unsubscribable: 30 },
        call: totalsOf(GROUPS.call),
        kept: totalsOf([]),
        protected: totalsOf(GROUPS.protected),
      }),
    });
    await user.click(await screen.findByRole("tab", { name: "Map" }));
    await screen.findAllByRole("button", { name: /^Sender sure1/u });
    const tail = document.querySelector('[data-slot="sender-smaller"]');
    expect(tail?.textContent).toMatch(/28 smaller senders.*In the List view/u);
    expect(screen.queryByRole("button", { name: /smaller senders/u })).toBeNull();
  });

  // Guards: a sender still open after the person moved to another section.
  it("closes the open sender when another section opens", async () => {
    const user = userEvent.setup();
    const { router } = setup("/type/promotion");
    const [box] = await screen.findAllByRole("button", { name: /^Sender sure1/u });
    await user.click(box as HTMLElement);
    expect(await screen.findByRole("region", { name: "Sender sure1" })).toBeTruthy();
    await router.navigate({ to: "/type/$typeId", params: { typeId: "newsletter" } });
    await screen.findAllByRole("button", { name: /^Sender sure1/u });
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });

  // Guards: e pressed after opening a sender from the list doing nothing, or deciding another sender than the one in the panel.
  it("moves the keys to a sender opened from the list, so e archives the sender in the panel", async () => {
    const user = userEvent.setup();
    setup("/type/promotion");
    await user.click(await screen.findByRole("tab", { name: "List" }));
    await user.click(await screen.findByRole("button", { name: "Sender call" }));
    await user.keyboard("e");
    const panel = await screen.findByRole("region", { name: "Sender call" });
    expect(
      within(panel).getByRole("button", { name: "Archive" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  // Guards: a line that leaves the person guessing why nothing is picked, or a confirmation that says neither how many nor where.
  it("says plainly why nothing is picked, and the confirmation names the act, where the mail goes and the undo", async () => {
    const user = userEvent.setup();
    setup("/type/notification", {
      "review.section": () => ({
        sure: totalsOf([]),
        call: totalsOf(GROUPS.call),
        kept: totalsOf([]),
        protected: totalsOf([]),
      }),
    });
    expect(
      await screen.findByText(
        "No sender here is an easy yes for me: you open their mail now and then, or I’m not sure what it is. Decide what happens to this 1 sender. Nothing moves until you confirm.",
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "List" }));
    await user.click(await screen.findByRole("button", { name: "Pick Sender call" }));
    const bar = screen.getByRole("region", { name: "Your plan" });
    await user.click(within(bar).getByRole("button", { name: "Archive 6 emails…" }));
    expect(
      within(bar).getByRole("heading", { name: "Archive 6 emails from 1 sender" }),
    ).toBeTruthy();
    expect(
      within(bar).getByText("6 emails leave your inbox and go to the Archive. Nothing is deleted."),
    ).toBeTruthy();
    expect(
      within(bar).getByText("Changed your mind? Undo here, or later from Activity."),
    ).toBeTruthy();
    expect(within(bar).getByRole("button", { name: "Archive 6 emails" })).toBeTruthy();
  });

  // Guards: an unsubscribe confirmed without being told it is final, or a sender count on the button that is not the one unsubscribed.
  it("names unsubscribing on the button and says that part can't be undone, then unsubscribes the senders it counted", async () => {
    const user = userEvent.setup();
    const { applied } = setup("/type/newsletter");
    const bar = await screen.findByRole("region", { name: "Your plan" });
    await user.click(
      await within(bar).findByRole("button", { name: "Unsubscribe and archive 20 emails…" }),
    );
    expect(
      within(bar).getByRole("heading", {
        name: "Unsubscribe and archive 20 emails from 2 senders",
      }),
    ).toBeTruthy();
    expect(
      within(bar).getByText("I unsubscribe you from 2 senders. This part can’t be undone."),
    ).toBeTruthy();
    await user.click(
      within(bar).getByRole("button", { name: "Unsubscribe and archive 20 emails" }),
    );
    expect(await screen.findByText(/Done: 2 emails moved, 2 senders unsubscribed/u)).toBeTruthy();
    expect(applied.map((each) => [each.kind, each.messageIds.length])).toEqual([
      ["unsubscribe", 2],
      ["archive", 2],
    ]);
  });
});
