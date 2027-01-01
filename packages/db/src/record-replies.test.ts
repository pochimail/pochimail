// Guards: a sender you answered still cleaned up, in mail synced before replies were counted or after.
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "@pochimail/testing/fixtures";
import { ClassifyPending } from "@pochimail/workflows/use-cases/classify-pending";
import { RecordReplies } from "@pochimail/workflows/use-cases/record-replies";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { describe, expect, it } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";

const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };
const never = new AbortController().signal;
const owner = makeAccount().address;
const mail = (n: number, from: string, thread: number) =>
  makeIncomingMessage(n, {
    from,
    threadId: makeIncomingMessage(thread).threadId,
    receivedAt: `2026-01-0${n}T00:00:00.000Z`,
  });

async function setUp() {
  const storage = open(freshPath(), key(9));
  const { uow } = createSqliteUnitOfWork(storage);
  unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
  const clock = createFakeClock();
  const provider = createFakeMailProvider();
  const sync = async () =>
    unwrap(await new RunIncrementalSync({ uow, provider, clock }).execute(request, never));
  const sort = async () =>
    unwrap(
      await new ClassifyPending({
        uow,
        provider,
        classifier: createFakeClassifier(),
        clock,
        ...request,
      }).execute(never),
    );
  const important = () =>
    storage.reader
      .prepare("SELECT message_id FROM signal WHERE kind = 'important-sender' ORDER BY 1")
      .all()
      .map((r) => (r as { message_id: string }).message_id);
  return { uow, provider, sync, sort, important };
}

describe("replies", () => {
  it("protects all of a sender's sorted mail as soon as a sync brings your first reply", async () => {
    const { provider, sync, sort, important } = await setUp();
    provider.deliver(mail(1, "boss@example.com", 1), mail(2, "boss@example.com", 2));
    await sync();
    await sort();
    expect(important()).toEqual([]);

    provider.deliver(mail(3, owner, 1));
    await sync();
    expect(important()).toEqual(["msg-1", "msg-2"]);
  });

  it("counts replies already stored, from the mail alone", async () => {
    const { uow } = await setUp();
    unwrap(
      await uow.run((tx) =>
        tx.repositories.messages.upsertMany([
          mail(1, "boss@example.com", 1),
          mail(2, owner, 1),
          mail(3, "shop@example.com", 3),
        ]),
      ),
    );
    const record = new RecordReplies({ uow });
    expect(unwrap(await record.execute(request))).toBe(1);
    expect(unwrap(await record.execute(request))).toBe(0);
    const answered = unwrap(await uow.reads.senders.get(WS_A, ACCOUNT_1, "boss@example.com"));
    expect(answered.repliedCount).toBe(1);
  });
});
