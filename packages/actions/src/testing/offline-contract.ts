import { Offline } from "@pochimail/kernel/errors";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { ActionId } from "../ids.ts";
import { ApplyAction } from "../use-cases/apply-action.ts";
import { ResolvePendingActions } from "../use-cases/resolve-pending-actions.ts";
import { UndoAction } from "../use-cases/undo-action.ts";
import { type ActionHarness, ALL_ENTRIES, item, signal, ws } from "./contract-support.ts";

/** What an approved action does while the provider cannot be reached: it waits, then applies once. */
export function describeOfflineActions(name: string, create: () => ActionHarness): void {
  describe(`offline actions: ${name}`, () => {
    const replay = (h: ActionHarness) =>
      new ResolvePendingActions({ ...h, providerFor: async () => ok(h.provider) }).execute(
        ws,
        ALL_ENTRIES,
        signal,
      );
    const queue = async (h: ActionHarness, n: number, kind: "archive" | "trash" = "archive") => {
      h.failNext(new Offline());
      const report = await new ApplyAction(h).execute(
        { batchId: "b1", items: [item(n, kind)] },
        signal,
      );
      expect(report.outcomes[0]?.status).toBe("queued");
    };

    // Guards: an action approved offline lost, shown as failed, or applied before the connection is back.
    it("an action approved offline waits as pending, changes nothing, and is not a failure", async () => {
      const h = create();
      await queue(h, 1);
      expect(h.mutations()).toBe(0);
      const logged = unwrap(await h.uow.reads.actionLog.listForKey(ws, "key-1"));
      expect(logged.map((e) => e.outcome)).toEqual(["pending"]);
    });

    // Guards: a deletion queued offline skipping its approval, or leaving the Trash.
    it("a deletion queued offline still needs the person's approval and goes to the Trash when it applies", async () => {
      const h = create();
      h.failNext(new Offline());
      const unapproved = await new ApplyAction(h).execute(
        { items: [item(1, "trash", { ...item(1, "trash").authorization, userConfirmed: false })] },
        signal,
      );
      expect(unapproved.outcomes[0]?.status).toBe("refused");
      await queue(h, 2, "trash");
      expect(unwrap(await replay(h))).toEqual({ settled: 1, deferred: 0 });
      const logged = unwrap(await h.uow.reads.actionLog.listForKey(ws, "key-2"));
      expect(logged.at(-1)).toMatchObject({ outcome: "applied", command: { kind: "trash" } });
    });

    // Guards: a flapping connection applying the action twice, or asking again doubling the queue.
    it("applies once after reconnecting, however often the connection flaps or the person asks again", async () => {
      const h = create();
      await queue(h, 1);
      const again = await new ApplyAction(h).execute({ items: [item(1, "archive")] }, signal);
      expect(again.outcomes[0]?.status).toBe("queued");
      h.failNext(new Offline());
      expect(unwrap(await replay(h))).toEqual({ settled: 0, deferred: 1 });
      expect(h.mutations()).toBe(0);
      expect(unwrap(await replay(h))).toEqual({ settled: 1, deferred: 0 });
      expect(unwrap(await replay(h))).toEqual({ settled: 0, deferred: 0 });
      expect(h.mutations()).toBe(1);
      expect(await h.isArchived("m1")).toBe(true);
      const logged = unwrap(await h.uow.reads.actionLog.listForKey(ws, "key-1"));
      expect(logged.map((e) => e.outcome)).toEqual(["pending", "applied"]);
    });

    // Guards: queued actions replayed out of the order they were approved in.
    it("replays queued actions in the order they were approved", async () => {
      const h = create();
      await queue(h, 1);
      await queue(h, 2);
      await replay(h);
      const applied = unwrap(await h.uow.reads.actionLog.listForBatch(ws, "b1")).filter(
        (e) => e.outcome === "applied",
      );
      expect(applied.map((e) => e.idempotencyKey)).toEqual(["key-1", "key-2"]);
    });

    // Guards: a replayed action that cannot be undone, or an undo that does not survive a restart.
    it("a replayed action is undoable from a fresh instance", async () => {
      const h = create();
      await queue(h, 1);
      await replay(h);
      const report = unwrap(
        await new UndoAction(h).execute(
          { workspaceId: ws, actionId: unwrap(ActionId("act_1")) },
          signal,
        ),
      );
      expect(report.outcomes[0]?.status).toBe("undone");
      expect(await h.isArchived("m1")).toBe(false);
    });
  });
}
