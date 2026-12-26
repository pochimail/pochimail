// Guards: the demo store accepting a log entry the real store refuses, so the demo shows what cannot happen.
import { actionLogSchema } from "@pochimail/actions/model/action";
import { describe, expect, it } from "vitest";
import { createInMemoryUnitOfWork } from "./in-memory-store.ts";

const reversibleUnsubscribeWithoutInverse = {
  schemaVersion: 1,
  id: "log_1",
  workspaceId: "wsp_1",
  actionId: "act_1",
  idempotencyKey: "key-1",
  outcome: "applied",
  command: { kind: "unsubscribe", messageIds: ["m1"] },
  inverse: null,
  irreversible: false,
  at: "2026-01-02T00:00:00.000Z",
};

describe("in-memory action log", () => {
  it("refuses an entry the action log schema refuses", async () => {
    expect(actionLogSchema.safeParse(reversibleUnsubscribeWithoutInverse).success).toBe(false);
    const { uow } = createInMemoryUnitOfWork();
    const written = await uow.run(
      (tx) => tx.repositories.actionLog.append(reversibleUnsubscribeWithoutInverse as never),
      new AbortController().signal,
    );
    expect(written.ok).toBe(false);
  });
});
