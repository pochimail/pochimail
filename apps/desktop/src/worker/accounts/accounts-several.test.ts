// Guards: a second or third account of one provider that replaces the first, or whose sync, clean up,
// documents, reconnect or removal reaches another one.

import { idIn } from "@pochimail/imap/mapping";
import { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { createFakeGraphServer } from "@pochimail/testing/fake-graph-server";
import { FAKE_IMAP_PASSWORD, startFakeImapServer } from "@pochimail/testing/fake-imap-server";
import { makeIncomingMessage } from "@pochimail/testing/fixtures";
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  type RuntimeHarness,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";

const servers: Awaited<ReturnType<typeof startFakeImapServer>>[] = [];
afterEach(async () => {
  await closeHarnesses();
  for (const server of servers.splice(0)) server.close();
});

const PDF = { name: "made-up.pdf", mimeType: "application/pdf", bytes: new Uint8Array(2000) };
const NUMBERS = [1, 2, 3];
/** As many Gmail accounts as one person asked to add. */
const GMAIL_NUMBERS = [1, 2, 3, 4, 5];

/** One account: connects it, and says where its mail is. */
interface Box {
  readonly address: string;
  connect(): Promise<{ status: string; accountId?: string }>;
  archived(): number;
  /** Its messages, by the ids the app knows them by. */
  ids(accountId: string): string[];
  /** What the person does when the app asks them to sign in again. */
  reconnect(accountId: string): Promise<void>;
}

type Start = () => Promise<{ harness: RuntimeHarness; boxes: Box[] }>;

const fake = (id: string, to: string) => ({
  id,
  threadId: `t-${id}`,
  receivedAt: new Date(Date.UTC(2026, 0, 2)).toISOString(),
  from: "news@shop.example.test",
  to: [to],
  subject: "",
  snippet: "",
  hasListUnsubscribe: true,
  opened: false,
});

const secretKey = (harness: RuntimeHarness, accountId: string) => {
  const [row] = harness.sql("SELECT workspace_id AS workspace FROM account") as {
    workspace: string;
  }[];
  return `account/${row?.workspace}/${accountId}`;
};

const secretOf = async (harness: RuntimeHarness, accountId: string) =>
  unwrap(await harness.secrets.get(secretKey(harness, accountId)));

/** Signs in again in the browser, as the account's own address. */
const signInAgain = (harness: RuntimeHarness, address: string) => async (accountId: string) => {
  harness.oauth.signInAs(address);
  expect(await harness.client.call("accounts.reconnect", { accountId })).toEqual({
    status: "reconnected",
  });
};

const gmail: Start = async () => {
  const harness = await startRuntimeHarness();
  const boxes = GMAIL_NUMBERS.map((n) => {
    const address = `owner${n}@gmail.com`;
    // The server gives each mailbox ids of its own.
    const ids = NUMBERS.map((m) => `a${n}-m${m}`);
    const server = harness.mailbox(address);
    for (const id of ids) server.add(fake(id, address));
    server.attach(ids[0] ?? "", PDF);
    return {
      address,
      ids: () => ids,
      reconnect: signInAgain(harness, address),
      connect: () => {
        harness.oauth.signInAs(address);
        return harness.client.call("accounts.connect", { provider: "gmail" });
      },
      archived: () => ids.filter((id) => !server.labelsOf(id).includes("INBOX")).length,
    };
  });
  return { harness, boxes };
};

const outlook: Start = async () => {
  const harness = await startRuntimeHarness({ outlook: createFakeGraphServer() });
  const boxes = NUMBERS.map((n) => {
    const address = `owner${n}@outlook.com`;
    const ids = NUMBERS.map((m) => `a${n}-m${m}`);
    const server = createFakeGraphServer({ owner: address });
    harness.outlookMailbox(address, server);
    for (const id of ids) server.add(fake(id, address));
    server.attach(ids[0] ?? "", PDF);
    return {
      address,
      ids: () => ids,
      reconnect: signInAgain(harness, address),
      connect: () => {
        harness.oauth.signInAs(address);
        return harness.client.call("accounts.connect", { provider: "graph" });
      },
      archived: () => ids.filter((id) => server.folderOf(id) === "archive").length,
    };
  });
  return { harness, boxes };
};

const imap =
  (domain: string): Start =>
  async () => {
    const messages = NUMBERS.map((n) => makeIncomingMessage(n, { hasListUnsubscribe: true }));
    const fakes = [];
    for (const n of NUMBERS) {
      const address = `owner${n}@${domain}`;
      const server = await startFakeImapServer({
        user: address,
        folders: { Archive: "\\Archive", Trash: "\\Trash" },
      });
      servers.push(server);
      // The same mail in every mailbox, as a list that writes to all three would send it.
      for (const message of messages) server.add(message, { text: "Hi" });
      server.attach(messages[0]?.id ?? "", PDF);
      fakes.push({ address, server });
    }
    // Every fake server presents the same certificate.
    const harness = await startRuntimeHarness({ mailCa: fakes[0]?.server.endpoint.ca ?? "" });
    const boxes = fakes.map(({ address, server }) => {
      const connect = () =>
        harness.client.call("accounts.connect", {
          provider: "imap",
          address,
          password: FAKE_IMAP_PASSWORD,
          server: { host: "127.0.0.1", port: server.endpoint.port },
        });
      return {
        address,
        connect,
        reconnect: async () => {
          expect(await connect()).toMatchObject({ status: "already-connected" });
        },
        archived: () => server.folder("Archive")?.length ?? 0,
        ids: (accountId: string) =>
          messages.map((m) => idIn(unwrap(AccountId(accountId)), `<${m.id}>`)),
      };
    });
    return { harness, boxes };
  };

describe.each([
  ["Gmail", gmail],
  ["Outlook", outlook],
  ["Yahoo", imap("yahoo.com")],
  ["iCloud", imap("icloud.com")],
  ["IMAP", imap("example.test")],
])("several %s accounts", (_, start) => {
  it("keeps each one its own", async () => {
    const { harness, boxes } = await start();
    const { client } = harness;
    const accountIds: string[] = [];
    for (const box of boxes) {
      const outcome = await box.connect();
      expect(outcome.status).toBe("connected");
      accountIds.push(outcome.accountId ?? "");
      await harness.idle();
    }
    const [, second = ""] = accountIds;
    expect((await client.call("accounts.list")).map((a) => a.displayName).sort()).toEqual(
      boxes.map((box) => box.address),
    );
    const scanned = async (accountId: string) =>
      (await client.call("overview.get", { accountId })).scanned;
    for (const accountId of accountIds) {
      await eventually(() =>
        expect(harness.events).toContainEqual(
          expect.objectContaining({ type: "ScanCompleted", accountId }),
        ),
      );
      expect(await scanned(accountId)).toBe(3);
      while ((await client.call("documents.index", { accountId })).more);
      expect(
        (await client.call("documents.files", { accountIds: [accountId] })).files,
      ).toHaveLength(1);
    }

    await client.call("cleanup.apply", {
      accountId: second,
      kind: "archive",
      messageIds: boxes[1]?.ids(second).slice(1, 3) ?? [],
      confirmed: true,
    });
    await eventually(() => expect(boxes[1]?.archived()).toBe(2));
    expect(boxes.map((box) => box.archived())).toEqual(boxes.map((_box, i) => (i === 1 ? 2 : 0)));

    // The same address again says so and adds nothing.
    expect(await boxes[1]?.connect()).toMatchObject({
      status: "already-connected",
      accountId: second,
    });
    await harness.idle();
    expect(await client.call("accounts.list")).toHaveLength(boxes.length);

    // One that lost its password or token signs in again, without touching the others.
    for (const [index, accountId] of accountIds.entries()) {
      const others = accountIds.filter((other) => other !== accountId);
      const kept = await Promise.all(others.map((other) => secretOf(harness, other)));
      await harness.secrets.remove(secretKey(harness, accountId));
      const box = boxes[index] as Box;
      await box.reconnect(accountId);
      await harness.idle();
      expect(await secretOf(harness, accountId)).toEqual(expect.any(String));
      expect(await Promise.all(others.map((other) => secretOf(harness, other)))).toEqual(kept);
    }
    expect(await client.call("accounts.list")).toHaveLength(boxes.length);

    for (const [index, accountId] of accountIds.entries()) {
      expect(await client.call("accounts.remove", { accountId })).toMatchObject({
        status: "removed",
      });
      expect(harness.rowsOf(accountId)).toBe(0);
      for (const other of accountIds.slice(index + 1)) {
        await client.call("sync.now", { accountId: other });
        await harness.idle();
        const { files } = await client.call("documents.files", { accountIds: [other] });
        expect(files).toHaveLength(1);
        expect(await secretOf(harness, other)).toEqual(expect.any(String));
      }
    }
    expect(boxes.map((box) => box.archived())).toEqual(boxes.map((_box, i) => (i === 1 ? 2 : 0)));
  });
});
