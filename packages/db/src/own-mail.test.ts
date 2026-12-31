// Guards: your own sent mail offered for clean-up, or a mail you answered still waiting for a reply.
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "@pochimail/testing/fixtures";
import { createInMemoryJobQueue } from "@pochimail/testing/in-memory-job-queue";
import { createScanPipeline } from "@pochimail/workflows/jobs/scan-pipeline";
import { describe, expect, it } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";

const never = new AbortController().signal;
const owner = makeAccount().address;

describe("your own mail", () => {
  it("is personal whatever the model says, and answers the mail before it from the first scan", async () => {
    const storage = open(freshPath(), key(9));
    const { uow } = createSqliteUnitOfWork(storage);
    unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
    const clock = createFakeClock();
    const provider = createFakeMailProvider();
    const reply = makeIncomingMessage(2, {
      from: owner,
      threadId: makeIncomingMessage(1).threadId,
      receivedAt: "2026-01-02T00:00:00.000Z",
      hasListUnsubscribe: true,
    });
    provider.deliver(makeIncomingMessage(1, { receivedAt: "2026-01-01T00:00:00.000Z" }), reply);

    unwrap(
      await createScanPipeline({
        uow,
        provider,
        clock,
        classifier: createFakeClassifier(),
        queue: createInMemoryJobQueue(clock),
        random: () => 0,
        workspaceId: WS_A,
        accountId: ACCOUNT_1,
      }).run(never),
    );

    const rows = (sql: string) => storage.reader.prepare(sql).all();
    expect(rows("SELECT id, category FROM message ORDER BY id")).toEqual([
      { id: "msg-1", category: "personal" },
      { id: "msg-2", category: "personal" },
    ]);
    expect(rows("SELECT message_id FROM signal WHERE kind = 'needs-reply'")).toEqual([]);
  });
});
