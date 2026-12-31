import type { Command } from "@pochimail/actions/model/action";
import { type MailProviderError, PartiallyApplied } from "@pochimail/actions/ports/mail-commands";
import { describeActionUseCases } from "@pochimail/actions/testing/action-contract";
import { createInMemoryActions } from "@pochimail/actions/testing/in-memory-actions";
import { ApplyAction } from "@pochimail/actions/use-cases/apply-action";
import { UndoAction } from "@pochimail/actions/use-cases/undo-action";
import { ProviderFailed, RateLimited } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createGraphHarness } from "./graph-harness.ts";

const live = () => new AbortController().signal;
const message = (id: string) => ({
  id,
  threadId: `thread-${id}`,
  receivedAt: "2026-01-02T03:04:05Z",
  from: "news@example.com",
  to: ["owner@example.com"],
  subject: "",
  snippet: "",
  hasListUnsubscribe: true,
  opened: false,
});

function mailbox(count: number) {
  const h = createGraphHarness();
  const ids = Array.from({ length: count }, (_, i) => `m${i + 1}` as MessageId);
  h.deliver(...ids.map(message));
  const apply = (command: Omit<Command, "messageIds">, on: MessageId[] = ids) =>
    h.provider.applyCommands([{ ...command, messageIds: on }], live());
  return { ...h, ids, apply };
}

// Guards: a Graph action applied, logged or undone differently from what the use cases expect.
describeActionUseCases("graph", () => {
  const h = mailbox(3);
  let fault: MailProviderError | null = null;
  // Marking mail handled never reaches Graph, so the harness has to fail it itself.
  let failing: readonly string[] = [];
  let n = 0;
  return {
    uow: createInMemoryActions().uow,
    provider: {
      applyCommands: async (commands, signal) => {
        const unsent = commands.some(
          (c) => c.kind === "mark-handled" && c.messageIds.some((id) => failing.includes(id)),
        );
        const failure = unsent ? new ProviderFailed("provider is down") : fault;
        fault = null;
        return failure === null ? h.provider.applyCommands(commands, signal) : err(failure);
      },
    },
    clock: h.clock,
    ids: { next: (prefix) => `${prefix}_${++n}` },
    isArchived: async (id) => h.server.folderOf(id) !== "inbox",
    mutations: () => h.server.changes() + h.unsubscribed.length,
    failFor: (ids) => {
      failing = ids;
      h.server.failItems(ids);
    },
    failNext: (error) => {
      fault = error;
    },
  };
});

describe("Graph actions", () => {
  // Guards: a deletion or archive that cannot be brought back to the Inbox.
  it.each([
    ["archive", "archive"],
    ["trash", "deleteditems"],
  ] as const)("%s moves to %s and its inverse moves back", async (kind, folder) => {
    const h = mailbox(1);
    const [applied] = unwrap(await h.apply({ kind }));
    expect(h.server.folderOf("m1")).toBe(folder);
    unwrap(await h.provider.applyCommands([applied?.inverse as Command], live()));
    expect(h.server.folderOf("m1")).toBe("inbox");
  });

  // Guards: undo dropping mail from the person's own folder into the Inbox.
  it.each(["archive", "trash"] as const)(
    "undoing %s returns each message to its folder",
    async (kind) => {
      const h = mailbox(2);
      h.server.addFolder("receipts");
      h.server.move("m2", "receipts");
      const [applied] = unwrap(await h.apply({ kind }));
      unwrap(await h.provider.applyCommands([applied?.inverse as Command], live()));
      expect(h.ids.map((id) => h.server.folderOf(id))).toEqual(["inbox", "receipts"]);
    },
  );

  // Guards: a replay after a lost reply recording Trash as the place to go back to.
  it("keeps the origin of trashed mail through a replay", async () => {
    const h = mailbox(1);
    h.server.addFolder("receipts");
    h.server.move("m1", "receipts");
    unwrap(await h.apply({ kind: "trash" }));
    const [replayed] = unwrap(await h.apply({ kind: "trash" }));
    unwrap(await h.provider.applyCommands([replayed?.inverse as Command], live()));
    expect(h.server.folderOf("m1")).toBe("receipts");
  });

  // Guards: an origin kept after undo being recorded for mail something else deleted later.
  it("forgets where mail came from once it is put back", async () => {
    const h = mailbox(1);
    const [applied] = unwrap(await h.apply({ kind: "trash" }));
    unwrap(await h.provider.applyCommands([applied?.inverse as Command], live()));
    h.server.move("m1", "deleteditems");
    expect((await h.apply({ kind: "trash" })).ok).toBe(false);
  });

  // Guards: a made-up origin for mail something else had already put in Deleted Items.
  it("refuses to record mail already in Deleted Items, and still moves the rest", async () => {
    const h = mailbox(2);
    h.server.move("m1", "deleteditems");
    const result = await h.apply({ kind: "trash" });
    const error = result.ok ? null : result.error;
    expect((error as PartiallyApplied).applied[0]?.command.messageIds).toEqual(["m2"]);
    expect(h.server.folderOf("m2")).toBe("deleteditems");
  });

  // Guards: an undo reported done while the mail stayed behind, its folder being gone.
  it("fails the undo when the folder mail came from no longer exists", async () => {
    const h = mailbox(1);
    h.server.addFolder("receipts");
    h.server.move("m1", "receipts");
    const [applied] = unwrap(await h.apply({ kind: "trash" }));
    h.server.removeFolder("receipts");
    const undone = await h.provider.applyCommands([applied?.inverse as Command], live());
    expect(undone.ok).toBe(false);
    expect(h.server.folderOf("m1")).toBe("deleteditems");
  });

  // Guards: undo removing a category the person had set, or dropping their other categories.
  it.each([
    ["one message", ["Work"], "undone"],
    ["every message", ["Work", "News"], "already-undone"],
  ])("restores the previous categories on undo when %s had it", async (_, before, status) => {
    const h = mailbox(2);
    h.server.setCategories("m1", before);
    h.server.setCategories("m2", ["News"]);
    let n = 0;
    const deps = {
      uow: createInMemoryActions().uow,
      provider: h.provider,
      clock: h.clock,
      ids: { next: (prefix: string) => `${prefix}_${++n}` },
    };
    const action = {
      schemaVersion: 1 as const,
      id: "act_1" as never,
      workspaceId: "wsp_1" as WorkspaceId,
      idempotencyKey: "key-1",
      command: { kind: "apply-label" as const, messageIds: h.ids, label: "News" },
      createdAt: "2026-01-02T03:04:05.000Z",
    };
    const authorization = {
      categories: [],
      protectedCategories: [],
      confidence: 1,
      userConfirmed: true,
    };
    await new ApplyAction(deps).execute({ items: [{ action, authorization }] }, live());
    expect(h.server.categoriesOf("m1")).toEqual(["Work", "News"]);
    const report = unwrap(
      await new UndoAction(deps).execute(
        { workspaceId: action.workspaceId, actionId: action.id },
        live(),
      ),
    );
    expect(report.outcomes.map((o) => o.status)).toEqual([status]);
    expect(h.server.categoriesOf("m1")).toEqual(before);
    expect(h.server.categoriesOf("m2")).toEqual(["News"]);
  });

  // Guards: a batch over Graph's limit of 20, refused as a whole.
  it("splits a large command into batches of 20", async () => {
    const h = mailbox(45);
    unwrap(await h.apply({ kind: "archive" }));
    // One round reads each message's folder, the next moves them.
    expect(h.server.batches().map((b) => b.length)).toEqual([20, 20, 5, 20, 20, 5]);
    expect(h.ids.map((id) => h.server.folderOf(id))).toEqual(h.ids.map(() => "archive"));
  });

  // Guards: one throttled message failing the batch, or the others sent again with it.
  it("retries only the throttled request, after the advised wait", async () => {
    const h = mailbox(3);
    h.server.throttle("m2", 1, "7");
    unwrap(await h.apply({ kind: "trash" }));
    expect(h.server.batches().map((b) => b.length)).toEqual([3, 1, 3]);
    expect(h.waits).toEqual([7000]);
    expect(h.server.folderOf("m2")).toBe("deleteditems");
  });

  // Guards: a persistent throttle reported as success, or the moved messages left out of the log.
  it("surfaces RateLimited with what was applied when a request stays throttled", async () => {
    const h = mailbox(3);
    h.server.throttle("m2", 10);
    const result = await h.apply({ kind: "archive" });
    const error = result.ok ? null : result.error;
    expect(error).toBeInstanceOf(PartiallyApplied);
    expect((error as PartiallyApplied).failure).toBeInstanceOf(RateLimited);
    expect((error as PartiallyApplied).applied[0]?.command.messageIds).toEqual(["m1", "m3"]);
    expect(h.waits).toEqual([1000, 2000]);
  });

  // Guards: mail deleted for good, or Deleted Items emptied (ADR 0012).
  it("never sends a delete, and only moves mail to the Inbox, Archive or Deleted Items", async () => {
    const h = mailbox(1);
    const kinds = ["archive", "unarchive", "trash", "untrash", "unsubscribe"] as const;
    for (const kind of kinds) unwrap(await h.apply({ kind }));
    unwrap(await h.apply({ kind: "apply-label", label: "News" }));
    unwrap(await h.apply({ kind: "remove-label", label: "News" }));
    const sent = h.server.batches().flat();
    expect(h.server.requests().map((r) => r.method)).not.toContain("DELETE");
    expect(sent.map((r) => r.method)).not.toContain("DELETE");
    expect(sent.filter((r) => /delete(?!ditems)/i.test(r.url))).toEqual([]);
    expect(sent.flatMap((r) => r.body?.destinationId ?? [])).toEqual([
      "archive",
      "inbox",
      "deleteditems",
      "inbox",
    ]);
  });
});
