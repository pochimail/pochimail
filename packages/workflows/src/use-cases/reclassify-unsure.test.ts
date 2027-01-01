// Guards: ReclassifyUnsure swallowing StorageError returned by signals.process.
import { RULES_UNSURE_REASON } from "@pochimail/classification/rules/rules-classifier";
import { StorageError } from "@pochimail/kernel/errors";
import { AccountId, MessageId, ThreadId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { ReclassifyUnsure } from "./reclassify-unsure.ts";

const signal = { aborted: false, addEventListener() {}, removeEventListener() {} };

it("propagates StorageError when persisting recomputed signals fails", async () => {
  const ws = unwrap(WorkspaceId("wsp_1"));
  const acc = unwrap(AccountId("acc_1"));
  const msg = unwrap(MessageId("msg_1"));
  const thread = unwrap(ThreadId("thr_1"));
  const failure = new StorageError("signals write failed");

  let runs = 0;
  const reclassify = new ReclassifyUnsure({
    workspaceId: ws,
    accountId: acc,
    provider: {} as never,
    clock: { now: () => new Date("2026-12-27T00:00:00.000Z") },
    classifier: {
      classify: async () =>
        ok([
          {
            messageId: msg,
            category: "newsletter",
            confidence: 0.9,
            reasons: ["rules.newsletter"],
          },
        ]),
    },
    uow: {
      reads: {
        derived: {
          list: async () =>
            ok({
              items: [
                {
                  schemaVersion: 1,
                  workspaceId: ws,
                  accountId: acc,
                  messageId: msg,
                  category: "newsletter",
                  reason: RULES_UNSURE_REASON,
                  confidence: 0.4,
                  modelVersion: "rules-1",
                  snippet: "",
                  derivedAt: "2026-12-27T00:00:00.000Z",
                },
              ],
              nextCursor: null,
            }),
        },
        messages: {
          readContent: async () =>
            ok([
              {
                id: msg,
                accountId: acc,
                threadId: thread,
                from: "news@example.com",
                to: ["owner@example.com"],
                subject: "",
                snippet: "",
                receivedAt: "2026-12-27T00:00:00.000Z",
                hasListUnsubscribe: true,
                opened: false,
              },
            ]),
          list: async () => ok({ items: [], nextCursor: null }),
        },
        senderStats: { get: async () => ok(null), list: async () => ok([]) },
        signalFacts: { forMessages: async () => err(failure) },
        signals: { listForMessages: async () => ok([]) },
      },
      run: async () => {
        runs += 1;
        return runs === 1 ? ok(undefined) : err(failure);
      },
    } as never,
  });

  const result = await reclassify.execute(signal);
  expect(result).toEqual(err(failure));
});
