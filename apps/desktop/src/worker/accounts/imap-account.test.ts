// Guards: an IMAP account that cannot connect, be read, cleaned up or undone in the app, keeps a refused
// password, puts a password in a log, or cannot take a new one.

import { idIn } from "@pochimail/imap/mapping";
import { AccountId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import {
  FAKE_IMAP_PASSWORD,
  FAKE_IMAP_USER,
  startFakeImapServer,
} from "@pochimail/testing/fake-imap-server";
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

const messages = [1, 2, 3].map((n) => makeIncomingMessage(n, { hasListUnsubscribe: true }));
const idsIn = (accountId: string) =>
  messages.map((m) => idIn(unwrap(AccountId(accountId)), `<${m.id}>`));

const start = async (user = FAKE_IMAP_USER, address = user, keywords = true, mailApp = false) => {
  const server = await startFakeImapServer({
    user,
    keywords,
    folders: { Archive: "\\Archive", Trash: "\\Trash" },
  });
  servers.push(server);
  for (const message of messages) server.add(message, { text: "Hi", fromName: "Shop News" });
  const harness = await startRuntimeHarness({ mailCa: server.endpoint.ca, mailApp });
  const login = (password = FAKE_IMAP_PASSWORD) =>
    harness.client.call("accounts.connect", {
      provider: "imap",
      address,
      password,
      server: { host: "127.0.0.1", port: server.endpoint.port },
    });
  const connect = async () => {
    const outcome = await login();
    if (outcome.status !== "connected") throw new Error(`connect answered ${outcome.status}`);
    await harness.idle();
    return outcome.accountId;
  };
  const held = (folder: string) => server.folder(folder)?.length;
  return { server, harness, client: harness.client, login, connect, held };
};

const secretKey = (harness: RuntimeHarness, accountId: string) => {
  const [row] = harness.sql("SELECT workspace_id AS workspace FROM account") as {
    workspace: string;
  }[];
  return `account/${row?.workspace}/${accountId}`;
};

describe("an IMAP account in the app", () => {
  it("refuses a wrong password and keeps nothing", async () => {
    const { client, harness, login } = await start();
    expect(await login("wrong")).toEqual({ status: "failed", reason: "wrong-password" });
    expect(await client.call("accounts.list")).toEqual([]);
    expect(harness.sql("SELECT * FROM account")).toEqual([]);
  });

  // Guards: an iCloud account refused because its server only takes the name before the `@`.
  it("signs in to iCloud with the short user name, then and later", async () => {
    const { client, harness, connect, held } = await start("owner", "owner@icloud.com");
    const accountId = await connect();
    const ids = idsIn(accountId);
    expect(await client.call("overview.get", { accountId })).toMatchObject({ scanned: 3 });
    await client.call("cleanup.apply", {
      accountId,
      kind: "archive",
      messageIds: ids.slice(0, 1),
      confirmed: true,
    });
    await eventually(() => expect(held("Archive")).toBe(1));
    expect(harness.logs.join()).not.toContain(FAKE_IMAP_PASSWORD);
  });

  // Guards: a second sign-in attempt with someone's password at a provider that never needs one.
  it("tries no short name anywhere else", async () => {
    const { login } = await start("owner", "owner@example.com");
    expect(await login()).toEqual({ status: "failed", reason: "wrong-password" });
  });

  it("names a Yahoo Mail account in the list", async () => {
    const { client, connect } = await start("owner@yahoo.com");
    const accountId = await connect();
    expect(await client.call("accounts.list")).toEqual([
      { id: accountId, provider: "yahoo", displayName: "owner@yahoo.com" },
    ]);
  });

  it("tells a reconnect the server it uses, never the password", async () => {
    const { server, client, connect } = await start();
    const accountId = await connect();
    expect(await client.call("accounts.passwordServer", { accountId })).toEqual({
      provider: null,
      server: { host: "127.0.0.1", port: server.endpoint.port },
    });
  });

  it("knows which provider an address belongs to", async () => {
    const { client } = await start();
    expect(await client.call("accounts.passwordPreset", { address: "a@icloud.com" })).toEqual({
      provider: "icloud",
    });
    expect(await client.call("accounts.passwordPreset", { address: "a@example.com" })).toEqual({
      provider: null,
    });
  });

  // Guards: the app not asking an IMAP server where mail now is.
  it("follows mail deleted in another mail app at the next sync", async () => {
    const { server, client, harness, connect } = await start();
    const accountId = await connect();
    server.file("msg-1", "Trash");
    const trashed = () => harness.sql("SELECT id FROM message WHERE trashed = 1");
    await client.call("sync.now", { accountId });
    await eventually(() => expect(trashed()).toEqual([{ id: idsIn(accountId)[0] }]));
  });

  // Guards: folders made without consent, a refusal asked again, or consent the adapter never hears.
  it("asks once before labels become folders, and does what was answered", async () => {
    const { server, client, connect } = await start(FAKE_IMAP_USER, FAKE_IMAP_USER, false);
    const accountId = await connect();
    const label = () =>
      client.call("cleanup.apply", {
        accountId,
        kind: "label",
        label: "Travel",
        messageIds: idsIn(accountId).slice(0, 1),
        confirmed: true,
      });
    expect(await label()).toMatchObject({ applied: 0, folders: "ask" });
    await client.call("settings.update", { labelFolders: { [accountId]: false } });
    expect(await label()).toMatchObject({ applied: 0, folders: "off" });
    expect(server.folder("Pochimail/Travel")).toBeUndefined();
    await client.call("settings.update", { labelFolders: { [accountId]: true } });
    expect(await label()).toMatchObject({ applied: 1 });
    expect(server.folder("Pochimail/Travel")).toHaveLength(1);
  });

  // Guards: an email row that opens nothing, a button where nothing could open it, or a Message-ID that ends up stored.
  it("opens an email by its Message-ID, else in known webmail, else offers nothing", async () => {
    const opening = async (address: string, mailApp: boolean) => {
      const { client, connect, harness } = await start(address, address, true, mailApp);
      const accountId = await connect();
      const openable = await client.call("accounts.openableEmail");
      const messageId = idsIn(accountId)[0] as string;
      if (openable.length > 0) await client.call("accounts.openEmail", { accountId, messageId });
      expect(JSON.stringify(harness.sql("SELECT * FROM message"))).not.toContain("<msg-1>");
      expect(harness.logs.join()).not.toContain("<msg-1>");
      return { openable: openable.length, emails: harness.emails };
    };
    expect(await opening(FAKE_IMAP_USER, false)).toEqual({ openable: 0, emails: [] });
    expect(await opening(FAKE_IMAP_USER, true)).toEqual({
      openable: 1,
      emails: [{ messageId: "<msg-1>" }],
    });
    expect(await opening("owner@yahoo.com", false)).toEqual({
      openable: 1,
      emails: [{ messageId: "<msg-1>", web: "https://mail.yahoo.com/" }],
    });
    expect(await opening("jane.doe+tag@icloud.com", false)).toEqual({
      openable: 1,
      emails: [{ messageId: "<msg-1>", web: "https://www.icloud.com/mail/" }],
    });
  });

  // Guards: a company's list with mail of another domain, or its subjects kept.
  it("lists a company's mail from the server and stores no subject", async () => {
    const { server, client, connect, harness } = await start();
    server.add(
      makeIncomingMessage(4, { subject: "MARKER_LIST_9c1", from: "news@mail.fernbank.test" }),
    );
    server.add(makeIncomingMessage(5, { from: "a@notfernbank.test" }));
    const accountId = await connect();
    const page = await client.call("mail.fromSender", {
      accountIds: [accountId],
      domain: "fernbank.test",
    });
    expect(page.emails.map((email) => email.subject)).toEqual(["MARKER_LIST_9c1"]);
    expect(page.nextCursor).toBeNull();
    expect(JSON.stringify(harness.sql("SELECT * FROM message"))).not.toContain("MARKER_LIST_9c1");
    expect(harness.logs.join()).not.toContain("MARKER_LIST_9c1");
  });

  it("connects, reads, names senders, then archives, deletes and undoes", async () => {
    const { client, harness, connect, held } = await start();
    const accountId = await connect();
    const ids = idsIn(accountId);
    expect(await client.call("accounts.list")).toEqual([
      { id: accountId, provider: "imap", displayName: FAKE_IMAP_USER },
    ]);
    expect(await client.call("overview.get", { accountId })).toMatchObject({ scanned: 3 });
    expect(await client.call("review.senderNames", { accountId, messageIds: ids })).toMatchObject({
      status: "ok",
      names: expect.arrayContaining([{ messageId: ids[0], name: "Shop News" }]),
    });

    for (const [kind, folder] of [
      ["archive", "Archive"],
      ["trash", "Trash"],
    ] as const) {
      const { batchId } = await client.call("cleanup.apply", {
        accountId,
        kind,
        messageIds: ids.slice(0, 2),
        confirmed: true,
      });
      await eventually(() => expect(held(folder)).toBe(2));
      await client.call("cleanup.undo", { batchId });
      await eventually(() => expect(held("INBOX")).toBe(3));
    }
    expect(harness.logs.join()).not.toContain(FAKE_IMAP_PASSWORD);
  });

  it("keeps what a subject proves and the subject nowhere", async () => {
    const { server, harness, client, connect } = await start();
    server.add(
      makeIncomingMessage(4, {
        subject: "Password reset MARKER_IMAP_4d2a",
        from: "no-reply@fernbank.test",
      }),
      { text: "Hi" },
    );
    const accountId = await connect();
    const ids = idsIn(accountId);
    // A sync, then the search that reads old mail beside it.
    await client.call("sync.now", { accountId });
    await harness.idle();
    expect(server.commands.join()).toMatch(/SEARCH.*SUBJECT/);
    await client.call("review.senderNames", { accountId, messageIds: ids });
    expect(
      harness.sql("SELECT account_event FROM message WHERE account_event IS NOT NULL"),
    ).toEqual([{ account_event: "password-reset" }]);
    const tables = harness.sql("SELECT name FROM sqlite_master WHERE type = 'table'") as {
      name: string;
    }[];
    const rows = tables.map(({ name }) => harness.sql(`SELECT * FROM "${name}"`));
    expect(JSON.stringify(rows) + harness.logs.join()).not.toContain("MARKER_IMAP_4d2a");
  });

  it("asks for the password again once it is gone, and takes it", async () => {
    const { client, harness, connect, login } = await start();
    const accountId = await connect();
    // What a restart without a password manager does: the secret store is memory only.
    await harness.secrets.remove(secretKey(harness, accountId));
    expect(await client.call("accounts.reconnect", { accountId })).toEqual({
      status: "password-needed",
    });
    expect(await login()).toEqual({ status: "already-connected", accountId });
    await eventually(() =>
      expect(harness.events).toContainEqual({ type: "Reconnected", accountId }),
    );
  });

  it("forgets the password on removal without sending it anywhere to revoke", async () => {
    const { client, harness, connect } = await start();
    const accountId = await connect();
    const key = secretKey(harness, accountId);
    // A revocation that was tried would now fail and answer `false`.
    harness.setRevocationOffline(true);
    expect(await client.call("accounts.remove", { accountId })).toEqual({
      status: "removed",
      remoteRevoked: true,
    });
    expect(await harness.secrets.get(key)).toEqual(ok(null));
    expect(harness.rowsOf(accountId)).toBe(0);
  });
});
