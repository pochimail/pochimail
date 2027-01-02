// Guards: a command changing mail without the person's yes, touching kept or protected senders,
// or undoing more than was asked.
import { ok } from "@pochimail/kernel/result";
import { beforeEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { type Handlers, serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { runCli } from "./run.ts";

const AT = "2026-12-30T10:00:00.000Z";

const row = (senderKey: string, extra: Record<string, unknown> = {}) => ({
  accountId: "a",
  senderKey,
  domain: "shop.example.test",
  senders: 1,
  messageId: `m-${senderKey}`,
  emails: 3,
  firstAt: AT,
  lastAt: AT,
  sizeBytes: null,
  protectedMail: false,
  hasProtected: false,
  suspicious: false,
  kept: false,
  canUnsubscribe: true,
  opened: 0,
  confidence: "sure",
  actionableEmails: 3,
  actionableBytes: null,
  archivableEmails: 2,
  archivableBytes: null,
  ...extra,
});

const totals = {
  senders: 2,
  emails: 6,
  sizeBytes: null,
  unsubscribable: 2,
  archivableSenders: 2,
  archivableEmails: 4,
  archivableBytes: null,
};

const entry = (undo: string, extra: Record<string, unknown> = {}) => ({
  actionId: "act",
  batchId: "batch",
  kind: "archive",
  messageCount: 4,
  changedCount: 4,
  unsubscribed: 0,
  accounts: 1,
  restored: 0,
  senders: { total: 2, first: [] },
  automatic: false,
  outcome: "applied",
  undoFailed: false,
  at: AT,
  undo,
  ...extra,
});

const detail = (senderKey: string, domain: string) => ({
  accountId: "a",
  senderKey,
  messageId: `m-${senderKey}`,
  domain,
  emails: 2,
  undone: 0,
  unsubscribed: false,
  undo: "available",
});

const calls: [string, Record<string, unknown>][] = [];
const mutations = () =>
  calls.filter(([name]) => name.startsWith("cleanup.") && name !== "cleanup.followedSenders");
const server = { rows: [row("key-x")], entries: [entry("available")], folders: false };

type Procedure = (input: never) => unknown;
const recorded = (procedures: Record<string, Procedure>): Handlers["procedures"] =>
  Object.fromEntries(
    Object.entries(procedures).map(([name, answer]) => [
      name,
      (input: Record<string, unknown>) => {
        calls.push([name, input]);
        return answer(input as never);
      },
    ]),
  ) as Handlers["procedures"];

const app: Handlers = {
  procedures: recorded({
    "accounts.list": () => [{ id: "a", provider: "gmail", displayName: "one@example.test" }],
    "review.senders": ({ type }: { type: string }) => {
      const items = type === "promotion" || type === "newsletter" ? server.rows : [];
      return { total: items.length, items, nextCursor: null, asOf: AT };
    },
    "review.section": () => ({ sure: totals, call: totals, kept: totals, protected: totals }),
    "review.senderMessages": () => ({ messageIds: ["m1", "m2"], more: false }),
    "review.senderNames": () => ({ status: "ok", names: [] }),
    "mailbox.topics": () => [{ id: "t", name: "Travel", count: 2 }],
    "settings.update": () => undefined,
    "cleanup.apply": ({ kind, messageIds }: { kind: string; messageIds: string[] }) => {
      const base = { batchId: "batch", queued: 0, refused: 0, failed: 0 };
      if (kind === "label" && server.folders) {
        server.folders = false;
        return { ...base, applied: 0, folders: "ask" };
      }
      return { ...base, applied: messageIds.length };
    },
    "cleanup.keep": () => ({ kept: 1 }),
    "cleanup.unkeep": () => undefined,
    "cleanup.retype": ({ messageIds }: { messageIds: string[] }) => ({
      moved: messageIds.length,
      previous: [],
    }),
    "activity.list": () => ({
      entries: server.entries,
      nextCursor: null,
      counts: { archive: 1, trash: 0, unsubscribe: 0 },
    }),
    "activity.detail": () => ({
      senders: [detail("key-x", "shop.example.test"), detail("y", "other.example.test")],
      nextCursor: null,
    }),
    "cleanup.undo": () => ({
      undone: 1,
      alreadyUndone: 0,
      irreversible: 0,
      notApplied: 0,
      failed: 0,
      emailsUndone: 2,
      emailsRemaining: 0,
    }),
    "cleanup.cancel": () => ({ cancelled: 4, kept: 0 }),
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
    "cleanup.stopSender": () => ({ stopped: true }),
    "overview.ask": () => ({
      accountId: "a",
      senderHash: "h",
      domain: "shop.example.test",
      messageId: "m",
      emails: 5,
      canUnsubscribe: true,
    }),
    "cleanup.acceptSender": () => ({ status: "unsubscribed", emails: 5, batchId: "batch" }),
  }),
  subscriptions: {},
};

const run = async (command: string, ...typed: string[]) => {
  const port = new MessageChannel();
  serveRpc(fromDomPort(port.port2), silentLogger, app);
  const out: string[] = [];
  const asked: string[] = [];
  const answers = [...typed];
  const code = await runCli(command.split(" "), {
    connect: async () =>
      ok({ client: createRpcClient(fromDomPort(port.port1)), close: () => port.port1.close() }),
    out: (text) => out.push(text),
    fail: (text) => out.push(text),
    person: {
      ask: async (question) => {
        asked.push(question);
        return answers.shift();
      },
      say: () => undefined,
      onInterrupt: () => () => undefined,
    },
  });
  return { code, out: out.join("\n"), asked: asked.join("\n") };
};

const inputs = (procedure: string) =>
  calls.filter(([name]) => name === procedure).map(([, input]) => input);

beforeEach(() => {
  calls.length = 0;
  Object.assign(server, { rows: [row("key-x")], entries: [entry("available")], folders: false });
});

describe("moves", () => {
  it.each([
    "trash promotion",
    "trash promotion shop.example.test",
    "unsubscribe newsletter",
    "keep promotion shop.example.test",
    "retype promotion shop.example.test newsletter",
    "label promotion shop.example.test travel",
    "following stop shop.example.test",
    "accept",
    "undo 1",
  ])("changes nothing with nobody to answer `%s`", async (command) => {
    expect((await run(command)).code).toBe(4);
    expect(mutations()).toEqual([]);
  });

  it("moves one type over the sure senders after a yes", async () => {
    const result = await run("trash promotion", "y");

    expect(result.asked).toContain("Move to Trash 6 emails from 2 senders?");
    expect(inputs("cleanup.apply")).toMatchObject([
      { accountId: "a", kind: "trash", messageIds: ["m1", "m2"], confirmed: true },
    ]);
    expect(result.out).toContain("Moved to Trash: 2 emails.");
  });

  it("offers a type only the move the app offers, unless a company is named", async () => {
    const result = await run("trash newsletter", "y");

    expect(result.code).toBe(2);
    expect(result.out).toContain("pochi unsubscribe newsletter");
    expect(mutations()).toEqual([]);
  });

  it("wants the word typed before unsubscribing", async () => {
    expect((await run("unsubscribe newsletter shop.example.test", "y")).code).toBe(4);
    expect(mutations()).toEqual([]);

    await run("unsubscribe newsletter shop.example.test", "unsubscribe");

    expect(inputs("cleanup.apply").map((input) => input.kind)).toEqual(["unsubscribe", "archive"]);
  });

  it("leaves a kept sender and protected email alone", async () => {
    server.rows = [row("kept", { kept: true }), row("guarded", { confidence: "protected" })];

    const result = await run("trash promotion shop.example.test", "y");

    expect(result.out).toContain("--include-protected");
    expect(mutations()).toEqual([]);
  });

  it("moves protected email only when asked for it and counted", async () => {
    server.rows = [row("guarded", { confidence: "protected" })];

    await run("trash promotion shop.example.test --include-protected", "3", "y");

    expect(inputs("cleanup.apply")).toMatchObject([{ includeProtected: true }]);
  });

  it("asks before creating a label's folder, then labels", async () => {
    server.folders = true;

    const result = await run("label promotion shop.example.test travel", "y", "y");

    expect(inputs("settings.update")).toEqual([{ labelFolders: { a: true } }]);
    expect(inputs("cleanup.apply")).toHaveLength(2);
    expect(result.out).toContain("Labelled: 2 emails.");
  });
});

describe("marks", () => {
  it("keeps a company, and stops keeping it", async () => {
    await run("keep promotion shop.example.test", "y");
    server.rows = [row("key-x", { kept: true })];
    await run("unkeep promotion shop.example.test", "y");

    expect(inputs("cleanup.keep")).toEqual([{ accountId: "a", messageIds: ["m-key-x"] }]);
    expect(inputs("cleanup.unkeep")).toEqual([{ accountId: "a", senderKey: "key-x" }]);
  });

  it("moves a company to another type", async () => {
    const result = await run("retype promotion shop.example.test transactional", "y");

    expect(inputs("cleanup.retype")).toEqual([
      { accountId: "a", type: "transactional", messageIds: ["m1", "m2"] },
    ]);
    expect(result.out).toContain("pochi retype transactional shop.example.test promotion");
  });

  it("answers Pochi's question and stops following a sender", async () => {
    await run("accept", "unsubscribe");
    await run("following stop shop.example.test", "y");

    expect(inputs("cleanup.acceptSender")).toEqual([{ accountId: "a", senderHash: "h" }]);
    expect(inputs("cleanup.stopSender")).toEqual([{ accountId: "a", senderHash: "h" }]);
  });
});

describe("undo", () => {
  it("puts back the whole line, or one company of it", async () => {
    await run("undo 1", "y");
    await run("undo 1 other.example.test", "y");

    expect(inputs("cleanup.undo")).toEqual([
      { batchId: "batch" },
      { batchId: "batch", senders: [{ accountId: "a", senderKey: "y" }] },
    ]);
  });

  it("cancels a move that has not left", async () => {
    server.entries = [entry("cancellable")];

    await run("undo 1", "y");

    expect(inputs("cleanup.cancel")).toEqual([{ batchId: "batch" }]);
  });

  it("says when a line cannot be undone", async () => {
    server.entries = [entry("irreversible", { kind: "unsubscribe" })];

    const result = await run("undo 1", "y");

    expect(result.code).toBe(1);
    expect(mutations()).toEqual([]);
  });
});
