// Guards: Outlook mail archived, trashed or deleted outside Pochimail still offered, or hidden by a half-read listing.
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
import { createGraphHarness } from "@pochimail/testing/graph/graph-harness";
import { ReadMailboxState } from "@pochimail/workflows/use-cases/read-mailbox-state";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { describe, expect, it } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";

const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };
const never = new AbortController().signal;
const mail = [1, 2, 3, 4, 5].map((n) => makeIncomingMessage(n));
const [kept, archived, trashed, purged, foldered] = [1, 2, 3, 4, 5].map((n) => `msg-${n}`) as [
  string,
  string,
  string,
  string,
  string,
];

async function setUp() {
  const storage = open(freshPath(), key(9));
  const { uow } = createSqliteUnitOfWork(storage);
  unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
  const graph = createGraphHarness();
  graph.server.addFolder("old-project", "deleteditems");
  graph.deliver(...mail);
  const clock = createFakeClock();
  const sync = () =>
    new RunIncrementalSync({ uow, provider: graph.provider, clock }).execute(request, never);
  const read = () =>
    new ReadMailboxState({ uow, provider: graph.provider, pause: async () => {} }).execute(
      request,
      never,
    );
  const places = () =>
    storage.reader
      .prepare(`SELECT id, CASE WHEN trashed = 1 THEN NULL ELSE out_of_inbox END AS out_of_inbox, trashed
         FROM message ORDER BY id`)
      .all();
  const elsewhere = () => {
    graph.server.move(archived, "archive");
    graph.server.move(trashed, "deleteditems");
    graph.server.delete(purged);
    graph.server.move(foldered, "old-project");
  };
  const storeAsBefore = async () => {
    const old = mail.map(({ outOfInbox: _, trashed: __, ...rest }) => rest);
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany(old)));
  };
  return { uow, graph, sync, read, places, elsewhere, storeAsBefore };
}

const AFTER = [
  { id: kept, out_of_inbox: 0, trashed: 0 },
  { id: archived, out_of_inbox: 1, trashed: 0 },
  { id: trashed, out_of_inbox: null, trashed: 1 },
  { id: purged, out_of_inbox: null, trashed: 1 },
  { id: foldered, out_of_inbox: null, trashed: 1 },
];
const INBOX = mail.map((m) => ({ id: m.id, out_of_inbox: 0, trashed: 0 }));

describe("Outlook mailbox state", () => {
  it("follows archive, trash and delete done in Outlook, and a restore, at the next sync", async () => {
    const { graph, sync, places, elsewhere } = await setUp();
    unwrap(await sync());
    expect(places()).toEqual(INBOX);
    elsewhere();
    unwrap(await sync());
    expect(places()).toEqual(AFTER);
    graph.server.move(trashed, "inbox");
    unwrap(await sync());
    expect(places()).toContainEqual({ id: trashed, out_of_inbox: 0, trashed: 0 });
  });

  it("reads the places again after a folder was deleted in Outlook", async () => {
    const { graph, sync, read, places } = await setUp();
    graph.server.addFolder("projects");
    graph.server.add(makeIncomingMessage(6), "projects");
    unwrap(await sync());
    unwrap(await read());
    graph.server.move("msg-6", "old-project");
    graph.server.removeFolder("projects");
    unwrap(await sync());
    unwrap(await read());
    expect(places()).toContainEqual({ id: "msg-6", out_of_inbox: null, trashed: 1 });
  });

  it("reads the places again when a folder is deleted while a round is under way", async () => {
    const { graph, sync, read, places } = await setUp();
    graph.server.addFolder("projects");
    graph.server.add(makeIncomingMessage(6), "projects");
    unwrap(await sync());
    unwrap(await read());
    const listed = graph.provider.sync;
    // After the first batch the folders are listed, and this one's delta is not read yet.
    graph.provider.sync = async (cursor, signal) => {
      const batch = await listed(cursor, signal);
      graph.provider.sync = listed;
      graph.server.move("msg-6", "old-project");
      graph.server.removeFolder("projects");
      return batch;
    };
    expect(unwrap(await sync())).toMatchObject({ restarted: true });
    unwrap(await read());
    expect(places()).toContainEqual({ id: "msg-6", out_of_inbox: null, trashed: 1 });
    expect(unwrap(await sync())).toMatchObject({ restarted: false });
  });

  it("reads mail stored before once, and writes nothing from a listing that failed", async () => {
    const { graph, read, places, elsewhere, storeAsBefore } = await setUp();
    await storeAsBefore();
    elsewhere();
    const unread = places();

    // The folder lookups and the first listings succeed; a later listing fails.
    graph.server.failNext(400, { skip: 9 });
    expect((await read()).ok).toBe(false);
    expect(places()).toEqual(unread);

    unwrap(await read());
    expect(places()).toEqual(AFTER);
    const asked = graph.server.requests().length;
    unwrap(await read());
    expect(graph.server.requests()).toHaveLength(asked);
  });

  it("marks nothing deleted when the check of an unlisted message fails", async () => {
    const { graph, read, places, elsewhere, storeAsBefore } = await setUp();
    await storeAsBefore();
    elsewhere();
    const { missingIds } = graph.provider;
    graph.provider.missingIds = async () => err(new Offline());
    expect((await read()).ok).toBe(false);
    expect(places()).toContainEqual({ id: purged, out_of_inbox: null, trashed: null });
    graph.provider.missingIds = missingIds;
    unwrap(await read());
    expect(places()).toEqual(AFTER);
  });

  it("leaves a Pochimail archive or trash undoable", async () => {
    const { uow, graph, sync, places } = await setUp();
    unwrap(await sync());
    const OPPOSITE = {
      archive: "unarchive",
      unarchive: "archive",
      trash: "untrash",
      untrash: "trash",
    } as const;
    const apply = async (kind: keyof typeof OPPOSITE, n: number, entry: number) => {
      const messageIds = [mail[n]?.id as never];
      const command = { kind, messageIds };
      unwrap(await graph.provider.applyCommands([command], never));
      const inverse = { kind: OPPOSITE[kind], messageIds };
      const log = makeActionLog(entry, { outcome: "applied", command, inverse });
      unwrap(await uow.run((tx) => tx.repositories.actionLog.append(log)));
    };
    await apply("archive", 0, 1);
    await apply("trash", 1, 2);
    unwrap(await sync());
    await apply("unarchive", 0, 3);
    await apply("untrash", 1, 4);
    unwrap(await sync());
    expect(places()).toEqual(INBOX);
    expect([graph.server.folderOf(kept), graph.server.folderOf(archived)]).toEqual([
      "inbox",
      "inbox",
    ]);
  });
});
