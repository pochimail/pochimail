import { Offline } from "@pochimail/kernel/errors";
import { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { PartiallyApplied } from "../ports/mail-commands.ts";
import { ApplyAction, type ApplyActionItem } from "../use-cases/apply-action.ts";
import { type ActionHarness, ALL_ENTRIES, item, signal, ws } from "./contract-support.ts";

const messages = (...ids: string[]) => ids.map((id) => unwrap(MessageId(id)));

const unsubscribeFrom = (...ids: string[]): ApplyActionItem => {
  const { action, authorization } = item(1, "unsubscribe");
  return {
    action: { ...action, command: { kind: "unsubscribe", messageIds: messages(...ids) } },
    authorization,
  };
};

export function describeUnsubscribeActions(name: string, create: () => ActionHarness): void {
  describe(`unsubscribe actions: ${name}`, () => {
    const logged = async (h: ActionHarness) =>
      unwrap(await h.uow.reads.actionLog.listForKey(ws, "key-1"));
    const pending = async (h: ActionHarness) =>
      unwrap(await h.uow.reads.actionLog.listPending(ws, ALL_ENTRIES));

    // Guards: requests that were sent but left unrecorded because the store refused the entry.
    it("a partly failed unsubscribe records what was really sent", async () => {
      const h = create();
      const sent = { kind: "unsubscribe" as const, messageIds: messages("m1") };
      h.failNext(new PartiallyApplied(new Offline(), [{ command: sent, inverse: null }]));
      await new ApplyAction(h).execute({ items: [unsubscribeFrom("m1", "m2")] }, signal);
      const entries = await logged(h);
      expect(entries.map((e) => e.outcome)).toEqual(["pending", "applied", "failed"]);
      expect(entries[1]).toMatchObject({ command: sent, irreversible: true, inverse: null });
      expect(await pending(h)).toEqual([]);
    });

    // Guards: a press while offline that waits as if it will be sent, then is silently dropped.
    it("an unsubscribe pressed offline fails at once and is never queued", async () => {
      const h = create();
      h.failNext(new Offline());
      const report = await new ApplyAction(h).execute({ items: [unsubscribeFrom("m1")] }, signal);
      expect(report.outcomes[0]?.status).toBe("failed");
      expect((await logged(h)).map((e) => [e.outcome, e.errorCode])).toEqual([
        ["pending", undefined],
        ["failed", "provider.offline"],
      ]);
      expect(await pending(h)).toEqual([]);
    });
  });
}
