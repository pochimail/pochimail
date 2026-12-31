import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeActionLog, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put } from "../test-support/harness.ts";

describe("a move waiting for the connection", () => {
  // Guards: mail already approved for a move offered again, or hidden for good once that move is closed.
  it("is not offered while it waits, and is offered again once it is closed", async () => {
    const h = harness();
    const messages = [mail(1), mail(2)];
    await put(h, messages);
    h.storage.writer
      .prepare(
        `INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at)
         SELECT workspace_id, id, account_id, 'newsletter', '', 0.9, 'test', received_at FROM message`,
      )
      .run();
    h.storage.writer.prepare("UPDATE message SET category = 'newsletter'").run();
    const emails = async () =>
      unwrap(
        await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
          category: "newsletter",
          protectingSignals: [],
          sort: "name",
          limit: 10,
          offset: 0,
        }),
      ).reduce((total, group) => total + group.count, 0);
    const id = messages[0]?.id as (typeof messages)[number]["id"];
    const log = async (n: number, over: Parameters<typeof makeActionLog>[1]) =>
      unwrap(
        await h.uow.run(async (tx) => {
          unwrap(
            await tx.repositories.actionLog.append(
              makeActionLog(n, {
                idempotencyKey: "waiting",
                command: { kind: "trash", messageIds: [id] },
                inverse: { kind: "untrash", messageIds: [id] },
                ...over,
              }),
            ),
          );
          return ok(undefined);
        }),
      );

    await log(1, { outcome: "pending" });
    expect(await emails()).toBe(1);
    await log(2, { outcome: "failed", inverse: null, errorCode: "operation.cancelled" });
    expect(await emails()).toBe(2);
  });
});
