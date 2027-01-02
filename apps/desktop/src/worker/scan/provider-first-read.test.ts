// Guards: a first read that a quit, a passing server error or a second account leaves unfinished or
// short, on any provider.

import type { createFakeGmailServer } from "@pochimail/testing/fake-gmail-server";
import { createFakeGraphServer } from "@pochimail/testing/fake-graph-server";
import { FAKE_IMAP_PASSWORD, startFakeImapServer } from "@pochimail/testing/fake-imap-server";
import { makeIncomingMessage } from "@pochimail/testing/fixtures";
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  type RuntimeHarness,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";
import { createHold } from "#test-support/hold.ts";
import { createSyncKit, mail } from "#worker/sync/test-support/sync-kit.ts";

const imapServers: Awaited<ReturnType<typeof startFakeImapServer>>[] = [];
afterEach(async () => {
  await closeHarnesses();
  for (const server of imapServers.splice(0)) server.close();
});

const done = { timeout: 30_000 };
const TIMEOUT_MS = 60_000;
/** More than two pages each; Gmail's and Outlook's stay within what the app lets a minute spend. */
const COUNT = { gmail: 150, graph: 250, imap: 1_200 };

const messages = (count: number) =>
  Array.from({ length: count }, (_, i) => makeIncomingMessage(i + 1));

const scanned = async (harness: RuntimeHarness, accountId: string) =>
  ((await harness.client.call("overview.get", { accountId })) as { scanned: number }).scanned;

const connected = (outcome: { status: string; accountId?: string }): string => {
  if (outcome.accountId === undefined) throw new Error(`connect answered ${outcome.status}`);
  return outcome.accountId;
};

const signIn = async (harness: RuntimeHarness, provider: "gmail" | "graph", address: string) => {
  harness.oauth.signInAs(address);
  return connected(await harness.client.call("accounts.connect", { provider }));
};

const imapServer = async (user: string, count: number) => {
  const server = await startFakeImapServer({ user });
  imapServers.push(server);
  for (const message of messages(count)) server.add(message);
  return server;
};

const signInImap = async (
  harness: RuntimeHarness,
  user: string,
  server: Awaited<ReturnType<typeof imapServer>>,
) =>
  connected(
    await harness.client.call("accounts.connect", {
      provider: "imap",
      address: user,
      password: FAKE_IMAP_PASSWORD,
      server: { host: "127.0.0.1", port: server.endpoint.port },
    }),
  );

/** Each starts an app with one account whose read stops answering after some pages. */
const STOPPED_MID_READ = {
  gmail: async () => {
    const harness = await startRuntimeHarness();
    const address = "owner@gmail.com";
    for (const message of messages(COUNT.gmail)) harness.mailbox(address).add(message);
    const hold = harness.holdGmail(address, (url) => url.includes("pageToken="));
    const accountId = await signIn(harness, "gmail", address);
    return { harness, accountId, stopped: () => hold.reached, release: () => hold.release() };
  },
  graph: async () => {
    const server = createFakeGraphServer();
    for (const message of messages(COUNT.graph)) server.add(message);
    const hold = createHold();
    let holding = true;
    const harness = await startRuntimeHarness({
      outlook: {
        ...server,
        fetch: async (url, init) => {
          if (holding && url.includes("skiptoken")) await hold.wait(init.signal);
          return server.fetch(url, init);
        },
      },
    });
    const accountId = await signIn(harness, "graph", "owner@outlook.com");
    const release = () => {
      holding = false;
      hold.release();
    };
    return { harness, accountId, stopped: () => hold.reached, release };
  },
  imap: async () => {
    const user = "owner@example.com";
    const server = await imapServer(user, COUNT.imap);
    // The first page's FETCH goes through; the second one is never answered.
    server.failNext("FETCH", "hang", 1);
    const harness = await startRuntimeHarness({ mailCa: server.endpoint.ca });
    const accountId = await signInImap(harness, user, server);
    const fetches = () => server.commands.filter((c) => c.startsWith("UID FETCH")).length;
    return { harness, accountId, stopped: () => fetches() >= 2, release: () => {} };
  },
};

it.each(Object.entries(STOPPED_MID_READ))(
  "reads all of a %s mailbox after a quit in the middle of the first read",
  async (name, arrange) => {
    const count = COUNT[name as keyof typeof COUNT];
    const { harness, accountId, stopped, release } = await arrange();
    await expect.poll(stopped, done).toBe(true);
    await expect.poll(() => scanned(harness, accountId), done).toBeGreaterThan(0);
    expect(await scanned(harness, accountId)).toBeLessThan(count);

    const restarting = harness.restart();
    release();
    await restarting;
    // What the window asks for at launch.
    await harness.client.call("sync.now", {});

    await expect.poll(() => scanned(harness, accountId), done).toBe(count);
  },
  TIMEOUT_MS,
);

it(
  "reads two accounts of each provider at once, each one whole",
  async () => {
    const outlook = createFakeGraphServer();
    const imapUsers = ["first@example.com", "second@example.com"];
    const imaps = await Promise.all(imapUsers.map((user, i) => imapServer(user, 60 + i)));
    // The fake servers share one certificate.
    const harness = await startRuntimeHarness({ outlook, mailCa: imaps[0]?.endpoint.ca ?? "" });
    const accounts: { accountId: string; count: number }[] = [];
    for (const [i, address] of ["one@gmail.com", "two@gmail.com"].entries()) {
      const server: ReturnType<typeof createFakeGmailServer> = harness.mailbox(address);
      for (const message of messages(70 + i)) server.add({ ...message, id: `g${i}-${message.id}` });
      accounts.push({ accountId: await signIn(harness, "gmail", address), count: 70 + i });
    }
    for (const [i, address] of ["one@outlook.com", "two@outlook.com"].entries()) {
      // Outlook says whose mailbox it is; the address typed at sign-in is not used.
      const server = createFakeGraphServer({ owner: address });
      for (const message of messages(80 + i)) server.add({ ...message, id: `o${i}-${message.id}` });
      harness.outlookMailbox(address, server);
      accounts.push({ accountId: await signIn(harness, "graph", address), count: 80 + i });
    }
    for (const [i, server] of imaps.entries()) {
      const user = imapUsers[i] as string;
      accounts.push({ accountId: await signInImap(harness, user, server), count: 60 + i });
    }

    for (const { accountId, count } of accounts)
      await expect.poll(() => scanned(harness, accountId), done).toBe(count);
  },
  TIMEOUT_MS,
);

describe("a server error in the middle of the first read", () => {
  it(
    "holds the read without skipping, and finishes it in the background once the server answers",
    async () => {
      const kit = await createSyncKit();
      try {
        const server = kit.gmails[0] as ReturnType<typeof createFakeGmailServer>;
        for (let n = 1; n <= 120; n += 1) server.add(mail(n));
        server.refuseWhen(({ path }) => (path === "messages/a-m10" ? { status: 500 } : undefined));
        await kit.connect("person@example.test", { waitForScan: false });
        await kit.idle();
        expect(await kit.scanned()).toBeLessThan(120);
        expect(kit.events.some((e) => e.type === "ScanCompleted")).toBe(false);

        server.refuseWhen(undefined);
        await kit.advance(120_000);
        await expect.poll(() => kit.scanned(), done).toBe(120);
      } finally {
        await kit.cleanup();
      }
    },
    TIMEOUT_MS,
  );
});
