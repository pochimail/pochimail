// Guards: a correction that only lasts until the app restarts, and a rule that decides another sender's mail.
import { createLearnedClassifier } from "@pochimail/classification/rules/learned-layer";
import { RecordCorrection } from "@pochimail/classification/use-cases/record-correction";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { expect, it } from "vitest";
import { createSqliteUnitOfWork } from "../sqlite-unit-of-work.ts";
import { mail, sender } from "../test-support/harness.ts";
import { freshPath, key, open } from "../test-support/storage.ts";
import { createSqliteLearnedRules } from "./sqlite-learned-rules.ts";

const live = () => new AbortController().signal;
const id = (n: number) => `msg-${n}` as MessageId;

/** The app's wiring over one open database: the stored sender hash is the key (ADR 0014). */
const wire = (path: string) => {
  const storage = open(path, key(3));
  const { uow } = createSqliteUnitOfWork(storage);
  const rules = createSqliteLearnedRules(storage);
  const senders = {
    senderOf: async (ws: typeof WS_A, messageId: MessageId) => {
      const message = await uow.reads.messages.get(ws, messageId);
      return message.ok
        ? ok({ accountId: message.value.accountId, senderHash: message.value.senderHash })
        : message;
    },
  };
  return { storage, uow, rules, senders };
};

it("after a correction the same sender's next message is decided by the rule across a restart, and another sender's is not", async () => {
  const path = freshPath();
  const first = wire(path);
  await first.uow.run(async (tx) => {
    unwrap(await tx.repositories.accounts.save(makeAccount()));
    return ok(undefined);
  });
  const store = (n: number, from: string) =>
    first.uow.run(async (tx) => {
      unwrap(await tx.repositories.messages.upsertMany([mail(n, { from })]));
      return ok(undefined);
    });
  await store(1, sender(1));
  unwrap(
    await new RecordCorrection({
      rules: first.rules,
      senders: first.senders,
      clock: { now: () => new Date("2026-11-29T10:00:00.000Z") },
    }).execute(WS_A, id(1), "promotion"),
  );
  first.storage.close();

  const second = wire(path);
  await second.uow.run(async (tx) => {
    unwrap(
      await tx.repositories.messages.upsertMany([
        mail(2, { from: sender(1) }),
        mail(3, { from: sender(2) }),
      ]),
    );
    return ok(undefined);
  });
  const layer = createLearnedClassifier({
    workspaceId: WS_A,
    rules: second.rules,
    senders: second.senders,
  });
  const batch = [
    unwrap(await second.uow.reads.messages.get(WS_A, id(2))),
    unwrap(await second.uow.reads.messages.get(WS_A, id(3))),
  ];
  const answers = unwrap(await layer.classify(batch, live()));
  expect(answers.map((a) => [a.messageId, a.category, a.reasons])).toEqual([
    [id(2), "promotion", ["learned"]],
  ]);
});
