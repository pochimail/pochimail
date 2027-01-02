// Guards: a read command asking for the wrong account or page, an email forging terminal output,
// or `watch` never ending.
import { ok } from "@pochimail/kernel/result";
import { describe, expect, it, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { type Handlers, serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { runCli } from "./run.ts";

const ESC = "\u001b";
const CSI = "\u009b";
const HOSTILE = `Hi${ESC}[2J${CSI}31m\u202e\nfake line`;
const AT = "2026-12-30T10:00:00.000Z";

const calls: [string, unknown][] = [];
type Procedure = (input: never) => unknown;
const recorded = (procedures: Record<string, Procedure>): Handlers["procedures"] =>
  Object.fromEntries(
    Object.entries(procedures).map(([name, answer]) => [
      name,
      (input: unknown) => {
        calls.push([name, input]);
        return answer(input as never);
      },
    ]),
  ) as Handlers["procedures"];

const row = (senderKey: string, emails: number, firstAt: string) => ({
  accountId: "a",
  senderKey,
  domain: "shop.example.test",
  senders: 1,
  messageId: `m-${senderKey}`,
  emails,
  firstAt,
  lastAt: AT,
  sizeBytes: 2_000_000,
  protectedMail: false,
  hasProtected: false,
  suspicious: false,
  kept: false,
  canUnsubscribe: true,
  opened: 0,
  confidence: "sure",
  actionableEmails: emails,
  actionableBytes: null,
  archivableEmails: emails,
  archivableBytes: null,
});

const page = (items: unknown[], nextCursor: string | null = null) => ({
  total: 3,
  items,
  nextCursor,
  asOf: AT,
});

const entry = (batchId: string) => ({
  actionId: `act-${batchId}`,
  batchId,
  kind: "archive",
  messageCount: 2,
  changedCount: 2,
  unsubscribed: 0,
  accounts: 1,
  restored: 0,
  senders: { total: 1, first: [{ accountId: "a", messageId: "m", domain: "shop.example.test" }] },
  automatic: false,
  outcome: "applied",
  undoFailed: false,
  at: AT,
  undo: "available",
});

const kinds = {
  kinds: [
    {
      kind: "invoice",
      count: 2,
      saved: 1,
      destination: { folder: "/Documents/Invoices", own: false },
    },
  ],
  fallback: null,
  folders: { default: null, kinds: {} },
  unread: 0,
  unreachable: null,
};

const file = (id: string) => ({
  id,
  accountId: "a",
  domain: "shop.example.test",
  kind: "invoice",
  receivedAt: AT,
  saved: false,
  path: null,
});

const app: Handlers = {
  procedures: recorded({
    "accounts.list": () => [
      { id: "a", provider: "gmail", displayName: "one@example.test" },
      { id: "b", provider: "gmail", displayName: "two@example.test" },
    ],
    "review.senders": (input: { type: string; cursor?: string; accountIds: string[] }) => {
      if (input.accountIds[0] !== "a") return page([]);
      if (input.type === "personal") return page([row("x", 2, "2026-12-02T00:00:00.000Z")]);
      if (input.type !== "newsletter") return page([]);
      return input.cursor === undefined
        ? page([row("y", 1, "2026-12-01T00:00:00.000Z")], "next")
        : page([row("x", 3, "2026-12-03T00:00:00.000Z")]);
    },
    "review.senderNames": ({ messageIds }: { messageIds: string[] }) => ({
      status: "ok",
      names: messageIds.map((messageId) => ({
        messageId,
        name: messageId === "m-x" ? "Ex" : "Why",
      })),
    }),
    "mail.fromSender": ({ cursor }: { cursor?: string }) => ({
      emails: [{ accountId: "b", messageId: cursor ?? "m1", subject: HOSTILE, receivedAt: AT }],
      nextCursor: cursor === undefined ? "m2" : null,
    }),
    "activity.list": () => ({
      entries: [entry("one"), entry("two")],
      nextCursor: null,
      counts: { archive: 2, trash: 0, unsubscribe: 0 },
    }),
    "activity.detail": () => ({
      senders: [
        {
          accountId: "a",
          senderKey: "x",
          messageId: "m-x",
          domain: "shop.example.test",
          emails: 2,
          undone: 0,
          unsubscribed: false,
          undo: "available",
        },
      ],
      nextCursor: null,
    }),
    "accounts.openEmail": ({ messageId }: { messageId: string }) => ({
      opened: messageId !== "gone",
    }),
    "overview.get": () => ({
      scanned: 40,
      toReview: 4,
      waiting: 2,
      deadlines: 1,
      important: 0,
      oldestWaitingDays: 9,
      figures: {
        archived: 3,
        savedCount: 1,
        savedSize: 2_000,
        deletableSize: 0,
        unsubscribed: 5,
        totalSize: 0,
        mailboxSize: 3_000_000,
      },
    }),
    "overview.week": () => ({
      received: 7,
      archived: 1,
      autoArchived: 1,
      trashed: 0,
      unsubscribed: 2,
    }),
    "overview.mailbox": () => ({
      months: [],
      types: [{ type: "newsletter", emails: 12, handled: 3, monthly: [] }],
      accounts: [],
    }),
    "overview.ask": () => null,
    "mailbox.types": () => ({
      personal: 1,
      transactional: 0,
      notification: 0,
      newsletter: 2,
      promotion: 0,
    }),
    "mailbox.unclassified": () => 3,
    "mailbox.topics": () => [{ id: "t", name: "Travel", count: 2 }],
    "cleanup.followedSenders": () => ({
      senders: [
        {
          accountId: "a",
          senderHash: "h",
          domain: "shop.example.test",
          reason: "stillWrites",
          justStarted: false,
        },
      ],
    }),
    "connections.history": () => ({
      proofs: [{ kind: "plan-started", accountId: "a", messageId: "m", receivedAt: AT }],
      summary: {
        emails: 4,
        opened: 1,
        lastReceivedAt: AT,
        documents: 0,
        unopenedNewsletters: 2,
      },
    }),
    "documents.kinds": () => kinds,
    "documents.otherTypes": () => ({
      counts: {
        "small-picture": 1,
        pdf: 2,
        image: 0,
        spreadsheet: 0,
        archive: 0,
        other: 0,
      },
      hidden: 0,
      lastHide: null,
    }),
    "documents.files": ({ offset }: { offset: number }) => ({
      files: [file(offset === 0 ? "f1" : "f2")],
      nextOffset: offset === 0 ? 1 : null,
    }),
    "connections.list": ({ offset }: { offset: number }) => ({
      counts: { accounts: 0, subscriptions: 2, orders: 0 },
      closed: 1,
      more: offset === 0,
      marked: { change: 0, close: 0 },
      connections: [
        {
          domain: offset === 0 ? "one.example.test" : "two.example.test",
          closed: offset > 0,
          shelf: "recent",
          mark: null,
          proof: { kind: "plan-started", accountId: "a", messageId: "m", receivedAt: AT },
        },
      ],
    }),
  }),
  subscriptions: {
    "app.events": (_input, emit) => {
      emit({ type: "NeedsReauth", accountId: "a", provider: "gmail", reason: "auth-expired" });
      return undefined;
    },
    "scan.progress": () => undefined,
  },
};

const run = async (command: string, interrupt?: Promise<void>) => {
  calls.length = 0;
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, app);
  const out = vi.fn();
  const fail = vi.fn();
  const code = await runCli(command.split(" "), {
    connect: async () =>
      ok({ client: createRpcClient(fromDomPort(port1)), close: () => port1.close() }),
    out,
    fail,
    person: {
      ask: async () => undefined,
      say: () => undefined,
      onInterrupt: (stop) => {
        void interrupt?.then(stop);
        return () => undefined;
      },
    },
  });
  return { code, out, text: out.mock.calls.map(([text]) => String(text)).join("\n") };
};

describe("reading from the terminal", () => {
  it("lists one row per waiting sender, oldest first, across types and pages", async () => {
    const { text } = await run("waiting --account 1");
    expect(text).toBe(
      "2026-12-01  Why <shop.example.test>: 1 email\n2026-12-02  Ex <shop.example.test>: 5 emails",
    );
    for (const [name, input] of calls)
      if (name === "review.senders")
        expect(input).toMatchObject({ accountIds: ["a"], review: "waiting" });
  });

  it("stops at the first page and says so, unless --all", async () => {
    const first = await run("senders newsletter");
    expect(first.text).toContain("3 in all: add --all.");
    expect((await run("senders newsletter --all")).text).toContain("3 emails");
  });

  it("lets no subject write to the terminal or add a line", async () => {
    const { text } = await run("mail shop.example.test");
    for (const char of [ESC, CSI, "\u202e"]) expect(text).not.toContain(char);
    expect(text).toContain("Hi [2J 31m fake line · two@example.test\n");
    expect(text).toContain("pochi open 2 m1");
  });

  it("keeps a subject whole in JSON, its control characters escaped", async () => {
    const { text } = await run("mail shop.example.test --all --json");
    for (const char of [ESC, CSI, "\u202e"]) expect(text).not.toContain(char);
    expect(JSON.parse(text).map((each: { subject: string }) => each.subject)).toEqual([
      HOSTILE,
      HOSTILE,
    ]);
  });

  it("numbers the account of an email as the account list does, when one is read", async () => {
    expect((await run("mail shop.example.test --account 2")).text).toContain("pochi open 2 m1");
  });

  it.each([
    [
      "overview",
      [
        "40 emails read, 4 to review",
        "Waiting on you: 2 (oldest 9 days)",
        "This week: 7 received",
        "Mailbox: 3.0 MB",
        "newsletter: 12 emails, 3 handled",
      ],
    ],
    ["counts", ["personal: 1 email", "newsletter: 2 emails", "not sorted yet: 3 emails"]],
    ["topics", ["Travel: 2 emails"]],
    ["following", ["shop.example.test: still writes · one@example.test"]],
    [
      "connection shop.example.test",
      ["4 emails, 1 opened, 0 documents, 2 newsletters never opened", "2026-12-30  plan-started"],
    ],
    ["documents", ["invoice: 2, 1 saved → /Documents/Invoices", "pdf 2"]],
    ["documents invoice", ["id f1", "There is more: add --all."]],
    ["documents invoice --all", ["id f1", "id f2"]],
  ])("%s says what the app answers", async (command, said) => {
    const { code, text } = await run(command);
    expect(code).toBe(0);
    for (const each of said) expect(text).toContain(each);
  });

  it("fails when the email cannot be opened", async () => {
    expect((await run("open 1 gone")).code).toBe(1);
  });

  it("opens the email of the numbered account", async () => {
    expect((await run("open 2 m1")).code).toBe(0);
    expect(calls.at(-1)).toEqual(["accounts.openEmail", { accountId: "b", messageId: "m1" }]);
  });

  it("shows the senders behind the line activity numbered", async () => {
    expect((await run("activity")).text).toContain("2. 2026-12-30  archive 2 emails");
    const { text } = await run("activity show 2");
    expect(text).toContain("Ex <shop.example.test>: 2 emails, 0 undone");
    expect(calls.find(([name]) => name === "activity.detail")?.[1]).toMatchObject({
      batchId: "two",
    });
  });

  it("lists each company once, closed ones included, page after page", async () => {
    const { text } = await run("connections subscriptions");
    expect(text).toBe(
      "one.example.test: plan-started, 2026-12-30\ntwo.example.test: plan-started, 2026-12-30 (closed)",
    );
  });

  it.each([
    "senders nothing",
    "activity show 9",
    "counts --all",
    "status --account 1",
    "waiting --account 9",
  ])("refuses %s", async (command) => {
    expect((await run(command)).code).toBe(2);
  });

  it.each([
    ["watch", "needs reauth (auth-expired)"],
    ["watch --json", '"type":"NeedsReauth"'],
  ])("%s prints events until Ctrl-C", async (command, printed) => {
    let stop: () => void = () => undefined;
    const interrupted = new Promise<void>((resolve) => {
      stop = resolve;
    });
    const running = run(command, interrupted);
    await new Promise((resolve) => setTimeout(resolve, 100));
    stop();
    const { code, text } = await running;
    expect(code).toBe(0);
    expect(text).toContain(printed);
    if (command.endsWith("--json"))
      for (const line of text.split("\n")) expect(JSON.parse(line)).toHaveProperty("type");
  });

  it("stops listening altogether when one subscription is refused", async () => {
    const stopped = vi.fn();
    const interrupts = vi.fn();
    app.subscriptions["app.events"] = () => stopped;
    app.subscriptions["scan.progress"] = () => {
      throw new Error("refused");
    };
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    serveRpc(fromDomPort(port2), silentLogger, app);
    const code = await runCli(["watch"], {
      connect: async () =>
        ok({ client: createRpcClient(fromDomPort(port1)), close: () => undefined }),
      out: () => undefined,
      fail: () => undefined,
      person: {
        ask: async () => undefined,
        say: () => undefined,
        onInterrupt: () => interrupts,
      },
    });
    expect(code).toBe(1);
    await vi.waitFor(() => expect(stopped).toHaveBeenCalled());
    expect(interrupts).toHaveBeenCalled();
    port1.close();
  });
});
