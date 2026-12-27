import { Offline, ProviderFailed } from "@pochimail/kernel/errors";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { ActionId } from "../ids.ts";
import { ApplyAction } from "../use-cases/apply-action.ts";
import { CancelPendingActions } from "../use-cases/cancel-pending-actions.ts";
import { ResolvePendingActions } from "../use-cases/resolve-pending-actions.ts";
import { UndoAction } from "../use-cases/undo-action.ts";
import { type ActionHarness, ALL_ENTRIES, item, signal, ws } from "./contract-support.ts";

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

    const cancel = async (h: ActionHarness) =>
      unwrap(await new CancelPendingActions(h).execute({ workspaceId: ws, batchId: "b1" }));
    const outcomes = async (h: ActionHarness) =>
      unwrap(await h.uow.reads.actionLog.listForKey(ws, "key-1")).map((e) => e.outcome);
    const queueFailing = async (h: ActionHarness, failure: Offline) => {
      h.failNext(failure);
      await new ApplyAction(h).execute({ batchId: "b1", items: [item(1, "archive")] }, signal);
    };

    // Guards: a cancelled move still applied when the connection comes back.
    it("cancels a move that never left, and never sends it afterwards", async () => {
      const h = create();
      await queueFailing(h, new Offline(true));
      expect(await cancel(h)).toEqual({ cancelled: 1, kept: 0 });
      expect(unwrap(await replay(h))).toEqual({ settled: 0, deferred: 0 });
      expect(h.mutations()).toBe(0);
      expect(await outcomes(h)).toEqual(["pending", "failed"]);
    });

    // Guards: dropping a move the provider may already have, when only its answer was lost.
    it("keeps a move whose first attempt may have arrived, even after one that did not", async () => {
      const h = create();
      await queueFailing(h, new Offline());
      h.failNext(new Offline(true));
      await replay(h);
      expect(await cancel(h)).toEqual({ cancelled: 0, kept: 1 });
      expect(await outcomes(h)).toEqual(["pending"]);
    });

    // Guards: dropping a move that a later replay sent without hearing back.
    it("keeps a move once a replay may have sent it", async () => {
      const h = create();
      await queueFailing(h, new Offline(true));
      h.failNext(new Offline(true));
      await replay(h);
      h.failNext(new Offline());
      await replay(h);
      expect(await cancel(h)).toEqual({ cancelled: 0, kept: 1 });
      expect(unwrap(await replay(h))).toEqual({ settled: 1, deferred: 0 });
    });

    // Guards: a Cancel pressed while the request is on its way dropping it from the log.
    it("keeps a move that is being sent right now", async () => {
      const h = create();
      await queueFailing(h, new Offline(true));
      let during: unknown;
      await new ResolvePendingActions({
        ...h,
        providerFor: async () =>
          ok({
            capabilities: h.provider.capabilities,
            applyCommands: async (commands, sending) => {
              during = await cancel(h);
              return h.provider.applyCommands(commands, sending);
            },
          }),
      }).execute(ws, ALL_ENTRIES, signal);
      expect(during).toEqual({ cancelled: 0, kept: 1 });
      expect(await outcomes(h)).toEqual(["pending", "applied"]);
    });

    // Guards: an earlier cancellable attempt making a new request cancellable while it is on its way.
    it("forgets what an earlier attempt knew when the same move is sent again", async () => {
      const h = create();
      await queueFailing(h, new Offline(true));
      h.failNext(new ProviderFailed("refused"));
      await replay(h);
      await queueFailing(h, new Offline());
      expect(await cancel(h)).toEqual({ cancelled: 0, kept: 1 });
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
