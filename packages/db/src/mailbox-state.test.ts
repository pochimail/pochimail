// Guards: mail archived, trashed or deleted in Gmail itself still offered, or hidden by a half-read listing.
import { Offline } from "@pochimail/kernel/errors";
import { err, unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import {
  ACCOUNT_1,
  makeAccount,
  makeActionLog,
  makeIncomingMessage,
  WS_A,
} from "@pochimail/testing/fixtures";
import { createGmailHarness } from "@pochimail/testing/gmail/gmail-harness";
import { ReadMailboxState } from "@pochimail/workflows/use-cases/read-mailbox-state";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { describe, expect, it } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";

const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };
const never = new AbortController().signal;
const mail = [1, 2, 3, 4].map((n) => makeIncomingMessage(n));
const [kept, archived, trashed, purged] = [1, 2, 3, 4].map((n) => `msg-${n}`) as [
  string,
  string,
  string,
  string,
];
const OPPOSITE = {
  archive: "unarchive",
  unarchive: "archive",
  trash: "untrash",
  untrash: "trash",
} as const;

async function setUp() {
  const storage = open(freshPath(), key(9));
  const { uow } = createSqliteUnitOfWork(storage);
  unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
  const gmail = createGmailHarness();
  gmail.deliver(...mail);
  const sync = () =>
    new RunIncrementalSync({ uow, provider: gmail.provider, clock: createFakeClock() }).execute(
      request,
      never,
    );
  const read = () =>
    new ReadMailboxState({ uow, provider: gmail.provider, pause: async () => {} }).execute(
      request,
      never,
    );
  const places = () =>
    storage.reader
      .prepare(`SELECT id, CASE WHEN trashed = 1 THEN NULL ELSE out_of_inbox END AS out_of_inbox, trashed
         FROM message ORDER BY id`)
      .all();
  const elsewhere = () => {
    gmail.server.relabel(archived, [], ["INBOX"]);
    gmail.server.relabel(trashed, ["TRASH"], ["INBOX"]);
    gmail.server.purge(purged);
  };
  return { uow, gmail, sync, read, places, elsewhere };
}

const AFTER = [
  { id: kept, out_of_inbox: 0, trashed: 0 },
  { id: archived, out_of_inbox: 1, trashed: 0 },
  { id: trashed, out_of_inbox: null, trashed: 1 },
  { id: purged, out_of_inbox: null, trashed: 1 },
];

describe("Gmail mailbox state", () => {
  it("follows archive, trash and delete done in Gmail, at the next sync", async () => {
    const { sync, places, elsewhere } = await setUp();
    unwrap(await sync());
    elsewhere();
    unwrap(await sync());
    expect(places()).toEqual(AFTER);
  });

  it("reads mail stored before once, and writes nothing from a listing that failed", async () => {
    const { uow, gmail, read, places, elsewhere } = await setUp();
    const old = mail.map(({ outOfInbox: _, trashed: __, ...rest }) => rest);
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany(old)));
    elsewhere();
    const unread = places();

    // The last listing fails, after the inbox and trash listings were read.
    gmail.server.failNext(400, { skip: 3 });
    expect((await read()).ok).toBe(false);
    expect(places()).toEqual(unread);

    unwrap(await read());
    expect(places()).toEqual(AFTER);
    const asked = gmail.server.requests().length;
    unwrap(await read());
    expect(gmail.server.requests()).toHaveLength(asked);
  });

  it("marks nothing deleted when the check of an unlisted message fails", async () => {
    const { uow, gmail, read, places, elsewhere } = await setUp();
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany(mail)));
    elsewhere();
    const provider = gmail.provider;
    const missingIds = provider.missingIds;
    provider.missingIds = async () => err(new Offline());
    expect((await read()).ok).toBe(false);
    expect(places()).toContainEqual({ id: purged, out_of_inbox: null, trashed: null });
    provider.missingIds = missingIds;
    unwrap(await read());
    expect(places()).toEqual(AFTER);
  });

  it("reads again after the history expired, which drops what was deleted meanwhile", async () => {
    const { gmail, sync, read, places, elsewhere } = await setUp();
    unwrap(await sync());
    unwrap(await read());
    elsewhere();
    gmail.server.expireHistory();
    unwrap(await sync());
    unwrap(await read());
    expect(places()).toEqual(AFTER);
  });

  it("brings back mail restored from the trash before the one-time read", async () => {
    const { uow, read, places } = await setUp();
    const binned = mail.map((m) => ({ ...m, trashed: true }));
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany(binned)));
    unwrap(await read());
    expect(places()).toEqual(mail.map((m) => ({ id: m.id, out_of_inbox: 0, trashed: 0 })));
  });

  it("keeps a trash stored while the one-time read was listing", async () => {
    const { uow, gmail, read, places } = await setUp();
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany(mail)));
    const provider = gmail.provider;
    const listed = provider.mailboxState;
    let trashedMeanwhile = false;
    provider.mailboxState = async (...args) => {
      const state = await listed(...args);
      if (trashedMeanwhile) return state;
      trashedMeanwhile = true;
      const log = makeActionLog(1, {
        outcome: "applied",
        command: { kind: "trash", messageIds: [kept as never] },
        inverse: { kind: "untrash", messageIds: [kept as never] },
      });
      unwrap(await uow.run((tx) => tx.repositories.actionLog.append(log)));
      return state;
    };
    unwrap(await read());
    expect(places()).toContainEqual({ id: kept, out_of_inbox: null, trashed: 1 });
  });

  it("leaves a Pochimail archive or trash undoable", async () => {
    const { uow, gmail, sync, places } = await setUp();
    unwrap(await sync());
    const apply = async (kind: keyof typeof OPPOSITE, n: number, entry: number) => {
      const messageIds = [mail[n]?.id as never];
      const command = { kind, messageIds };
      unwrap(await gmail.provider.applyCommands([command], never));
      const log = makeActionLog(entry, {
        outcome: "applied",
        command,
        inverse: { kind: OPPOSITE[kind], messageIds },
      });
      unwrap(await uow.run((tx) => tx.repositories.actionLog.append(log)));
    };
    await apply("archive", 0, 1);
    await apply("trash", 1, 2);
    unwrap(await sync());
    await apply("unarchive", 0, 3);
    await apply("untrash", 1, 4);
    unwrap(await sync());
    expect(places()).toEqual(mail.map((m) => ({ id: m.id, out_of_inbox: 0, trashed: 0 })));
    expect(gmail.server.labelsOf(kept)).toContain("INBOX");
    expect(gmail.server.labelsOf(archived)).toContain("INBOX");
  });
});
