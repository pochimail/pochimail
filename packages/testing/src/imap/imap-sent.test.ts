// Guards: replies never seen, and your own mail moved out of Sent or lost by an undo.
import type { Command } from "@pochimail/actions/model/action";
import { idIn } from "@pochimail/imap/mapping";
import type { ImapProvider } from "@pochimail/imap/provider";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { describe, expect, it } from "vitest";
import { createFakeClock } from "../fake-clock.ts";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "../fixtures.ts";
import { createInMemoryUnitOfWork } from "../in-memory-store.ts";
import { FAKE_IMAP_USER, type FakeImapOptions } from "./fake-imap-server.ts";
import { connectImap, createImapHarness, live } from "./imap-harness.ts";

const folders = { Sent: "\\Sent", Trash: "\\Trash" };
const id = (n: number) => idIn(ACCOUNT_1, `<msg-${n}>`) as MessageId;
const command = (kind: Command["kind"], numbers: number[], label?: string): Command => ({
  kind,
  messageIds: numbers.map(id),
  ...(label === undefined ? {} : { label }),
});
const mine = (n: number) => makeIncomingMessage(n, { from: FAKE_IMAP_USER, opened: true });
const inSent = { text: "Hello" };

async function filled(options: FakeImapOptions & { allowFolders?: boolean } = {}) {
  const harness = await createImapHarness({ folders, pageSize: 2, ...options });
  harness.server.add(makeIncomingMessage(1));
  harness.server.add(mine(2), inSent, "Sent");
  return { ...harness, provider: await connectImap(harness.deps) };
}

async function walk(provider: ImapProvider, from: SyncCursor | null = null) {
  const found: string[] = [];
  let cursor = from;
  for (;;) {
    const batch = unwrap(await provider.sync(cursor, live()));
    found.push(...batch.messages.map((m) => m.id));
    cursor = batch.nextCursor;
    if (!batch.hasMore) return { found: found.sort(), cursor };
  }
}

const held = (folder: { id: string }[] | undefined) => folder?.map((m) => m.id).sort();

describe("IMAP sent mail", () => {
  it("is read with the inbox, page by page, then only what is new", async () => {
    const { server, provider } = await filled();
    for (const n of [3, 4, 5]) server.add(mine(n), inSent, "Sent");
    const first = await walk(provider);
    expect(first.found).toEqual([1, 2, 3, 4, 5].map(id).sort());
    server.add(mine(6), inSent, "Sent");
    expect((await walk(provider, first.cursor)).found).toEqual([id(6)]);
  });

  it("is stored in the inbox when sent to oneself", async () => {
    // Guards: mail sent to oneself shown as archived because its Sent copy was stored last.
    const { server, provider } = await filled();
    server.add(mine(3));
    server.add(mine(3), inSent, "Sent");
    const { uow } = createInMemoryUnitOfWork();
    unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
    const sync = new RunIncrementalSync({ uow, provider, clock: createFakeClock() });
    const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };
    unwrap(await sync.execute(request, live()));
    const stored = unwrap(await uow.reads.messages.query(WS_A, { ...request, limit: 100 }));
    expect(stored.items.find((m) => m.id === id(3))).toMatchObject({ outOfInbox: false });
  });

  it("is read in full for an account synced before it was", async () => {
    const { provider } = await filled();
    const before = await walk(provider);
    const token = JSON.parse(before.cursor?.token ?? "");
    const { read, queue, folders: counts, ...inbox } = token;
    const old = (position: object) => ({ scope: "inbox", token: JSON.stringify(position) });
    expect((await walk(provider, old(inbox))).found).toEqual([id(2)]);
    // Guards: Sent read again after an update, for a position that held it apart.
    const [sent] = Object.values(read);
    expect((await walk(provider, old({ ...inbox, sent }))).found).toEqual([]);
  });

  it("leaves an account with no Sent folder reading its inbox", async () => {
    const harness = await createImapHarness();
    harness.server.add(makeIncomingMessage(1));
    expect((await walk(await connectImap(harness.deps))).found).toEqual([id(1)]);
  });

  it.each([
    ["archive", undefined, {}],
    ["apply-label", "Later", {}],
    ["apply-label", "Later", { keywords: false, allowFolders: true }],
  ] as const)("stays in Sent through %s %s and its undo", async (kind, label, options) => {
    const { server, provider } = await filled(options);
    const applied = unwrap(await provider.applyCommands([command(kind, [1, 2], label)], live()));
    expect(held(server.folder("Sent"))).toEqual(["msg-2"]);
    unwrap(
      await provider.applyCommands(
        applied.flatMap((a) => (a.inverse ? [a.inverse] : [])),
        live(),
      ),
    );
    expect(held(server.folder("Sent"))).toEqual(["msg-2"]);
    expect(held(server.folder("INBOX"))).toEqual(["msg-1"]);
  });

  it("goes to Trash and comes back to Sent", async () => {
    const { server, provider } = await filled();
    const applied = unwrap(await provider.applyCommands([command("trash", [2])], live()));
    expect(held(server.folder("Trash"))).toEqual(["msg-2"]);
    unwrap(
      await provider.applyCommands(
        applied.flatMap((a) => (a.inverse ? [a.inverse] : [])),
        live(),
      ),
    );
    expect(held(server.folder("Sent"))).toEqual(["msg-2"]);
  });
});
