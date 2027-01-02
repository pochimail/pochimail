import type { Classifier } from "@pochimail/classification/ports/classifier";
import {
  createFakeClassifier,
  createFakeTopicDiscoverer,
} from "@pochimail/classification/testing/fake-ai";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { DiscoverTopics } from "@pochimail/classification/use-cases/discover-topics";
import { AuthExpired } from "@pochimail/kernel/errors";
import { AccountId, MessageId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { createLogger } from "@pochimail/logger/logger";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import { generateMailbox, MAILBOX_SCALES } from "@pochimail/testing/fixture-mailbox/generator";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "@pochimail/testing/fixtures";
import { createInMemoryJobQueue } from "@pochimail/testing/in-memory-job-queue";
import { createInMemoryUnitOfWork } from "@pochimail/testing/in-memory-store";
import { describe, expect, it, vi } from "vitest";
import { DEMO_SEED } from "#shared/demo.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createWorkerApp, type WorkerAdapters } from "./app.ts";
import { ALWAYS_VISIBLE } from "./environment/static-environment.ts";
import { createFixtureAdapters } from "./fixture-adapters.ts";
import { createInMemorySettingsStore } from "./settings/in-memory-settings-store.ts";

const live = () => new AbortController().signal;
const silent = createLogger({ sink: { write: () => {} } });
const mailbox = generateMailbox({ seed: DEMO_SEED, scale: "small" });
const labels = new Map(mailbox.labels.messages.map((l) => [l.messageId, l.category] as const));
const groundTruth = () => createGroundTruthClassifier(labels);

const connect = async (options: { classifier?: Classifier; adapters?: WorkerAdapters } = {}) => {
  let jobs = 0;
  const adapters =
    options.adapters ??
    (await createFixtureAdapters({
      scale: "small",
      timer: createFakeTimer(),
      logger: silent,
      classifier: options.classifier ?? groundTruth(),
      newJobId: () => `job-${++jobs}`,
    }));
  const app = createWorkerApp(adapters);
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, app.handlers);
  const client = createRpcClient(fromDomPort(port1));
  const appEvents: EventOf<"app.events">[] = [];
  client.subscribe("app.events", undefined, (event) => appEvents.push(event));
  return {
    app,
    client,
    appEvents,
    adapters,
    close: () => {
      port1.close();
      port2.close();
    },
  };
};

const FIRST_ACCOUNT = mailbox.accounts[0]?.id ?? "";
const accountSize = (id: string) =>
  mailbox.labels.messages.filter((l) => l.accountId === id).length;

/** The fake mailbox has no dates to choose: every choice reads it from the top. */
const historyOver = ({ sync }: ReturnType<typeof createFakeMailProvider>) => ({
  sinceOf: () => null,
  readingFrom: () => ({ scope: "inbox", token: "0" }),
  countSince: async () => ok({ depths: [], perMinute: null, next: null }),
  sync,
});

describe("worker app over the real IPC layer", () => {
  it("a scan streams ScanProgressed, then ScanCompleted, then DigestReady (guards a renderer that never learns the scan ended)", async () => {
    const { client, appEvents, close } = await connect();
    const progress: EventOf<"scan.progress">[] = [];
    client.subscribe("scan.progress", { accountId: FIRST_ACCOUNT }, (event) =>
      progress.push(event),
    );
    await client.call("scan.start", { accountId: FIRST_ACCOUNT });

    await vi.waitFor(() => expect(appEvents.map((e) => e.type)).toContain("DigestReady"));
    const types = appEvents.map((e) => e.type);
    expect(types.indexOf("ScanCompleted")).toBeLessThan(types.indexOf("DigestReady"));
    const counts = progress.map((e) => e.processed);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(progress.at(-1)).toMatchObject({
      phase: "done",
      processed: accountSize(FIRST_ACCOUNT),
      startedAt: expect.any(Number),
    });
    const scoped = await client.call("digest.get", { accountId: FIRST_ACCOUNT });
    expect(scoped).toMatchObject({ ready: true });
    expect(await client.call("digest.get", {})).toMatchObject({
      ready: true,
      itemCount: scoped.itemCount,
    });
    const otherAccount = mailbox.accounts.find((a) => a.id !== FIRST_ACCOUNT)?.id;
    if (otherAccount !== undefined)
      expect(await client.call("digest.get", { accountId: otherAccount })).toMatchObject({
        ready: false,
        itemCount: 0,
      });
    close();
  });

  it('still says when the last check ran after a restart (guards "Nothing checked yet" over a read mailbox)', async () => {
    const first = await connect();
    await first.client.call("scan.start", { accountId: FIRST_ACCOUNT });
    await vi.waitFor(() => expect(first.appEvents.map((e) => e.type)).toContain("DigestReady"));
    const { generatedAt } = await first.client.call("digest.get", {});
    expect(generatedAt).toBeDefined();
    first.close();

    const second = await connect({ adapters: first.adapters });
    expect(await second.client.call("digest.get", {})).toMatchObject({ generatedAt });
    expect(await second.client.call("digest.get", { accountId: FIRST_ACCOUNT })).toMatchObject({
      generatedAt,
    });
    second.close();
  });

  it("pause stops at a batch boundary and resume finishes without losing or repeating an email (guards a double count or a scan that never completes)", async () => {
    const real = groundTruth();
    let calls = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const classifier: Classifier = {
      classify: async (messages, signal) => {
        calls += 1;
        if (calls === 2) await gate;
        return real.classify(messages, signal);
      },
    };
    const { client, app, appEvents, close } = await connect({ classifier });
    const progress: EventOf<"scan.progress">[] = [];
    client.subscribe("scan.progress", { accountId: FIRST_ACCOUNT }, (event) =>
      progress.push(event),
    );
    const { jobId } = await client.call("scan.start", { accountId: FIRST_ACCOUNT });

    await vi.waitFor(() =>
      expect(progress.at(-1)).toMatchObject({ phase: "classifying", processed: 100 }),
    );
    await client.call("scan.pause", { jobId });
    expect(await client.call("scan.status", { accountIds: [FIRST_ACCOUNT] })).toMatchObject([
      { jobId, status: "paused" },
    ]);
    release();
    await app.idle();
    expect(appEvents.map((e) => e.type)).not.toContain("ScanCompleted");

    await client.call("scan.resume", { jobId });
    await vi.waitFor(() => expect(appEvents.map((e) => e.type)).toContain("ScanCompleted"));
    await app.idle();
    expect(appEvents.filter((e) => e.type === "ScanCompleted")).toEqual([
      { type: "ScanCompleted", accountId: FIRST_ACCOUNT, processed: accountSize(FIRST_ACCOUNT) },
    ]);
    expect((await client.call("overview.get", {})).scanned).toBe(accountSize(FIRST_ACCOUNT));
    expect(await client.call("scan.status", { accountIds: [FIRST_ACCOUNT] })).toEqual([]);
    close();
  });

  it("the overview counts every email of the scanned fixture and lists both accounts (guards a scan that drops mail or an account)", async () => {
    const { client, app, close } = await connect();
    for (const account of mailbox.accounts)
      await client.call("scan.start", { accountId: account.id });
    await app.idle();
    const overview = await client.call("overview.get", {});
    expect(overview.scanned).toBe(mailbox.labels.totals.messages);
    expect(mailbox.labels.totals.messages).toBe(MAILBOX_SCALES.small);
    expect(await client.call("accounts.list")).toHaveLength(2);
    close();
  });

  it("the overview of one account counts only that account and the structure adds up (guards an Overview that ignores the account switcher)", async () => {
    const { client, app, close } = await connect();
    for (const account of mailbox.accounts)
      await client.call("scan.start", { accountId: account.id });
    await app.idle();
    const all = await client.call("overview.get", {});
    const [first, second] = await Promise.all(
      mailbox.accounts.map((a) => client.call("overview.get", { accountId: a.id })),
    );
    expect(first?.scanned).toBe(accountSize(FIRST_ACCOUNT));
    expect((first?.scanned ?? 0) + (second?.scanned ?? 0)).toBe(all.scanned);
    expect(all.toReview).toBeGreaterThanOrEqual(all.waiting + all.deadlines + all.important);
    expect(
      await client.call("mailbox.topics", { accountIds: mailbox.accounts.map((a) => a.id) }),
    ).toEqual([]);
    close();
  });

  // Guards: what is new counted over the wrong account or from the wrong instant.
  it("mailbox.arrivals counts each account's mail from its own instant, per type", async () => {
    const { client, app, close } = await connect();
    const [first, second] = mailbox.accounts.map((a) => a.id);
    if (first === undefined || second === undefined) throw new Error("two accounts expected");
    for (const id of [first, second]) await client.call("scan.start", { accountId: id });
    await app.idle();
    const arrivals = await client.call("mailbox.arrivals", {
      windows: [
        { accountId: first, since: 0 },
        { accountId: second, since: Date.UTC(2100, 0, 1) },
      ],
    });
    expect(arrivals.map((found) => found.accountId)).toEqual([first, second]);
    expect(arrivals[0]?.types).toEqual(await client.call("mailbox.types", { accountIds: [first] }));
    expect(Object.values(arrivals[1]?.types ?? {}).every((n) => n === 0)).toBe(true);
    close();
  });

  // Guards: a sidebar that drops an empty topic, or counts that ignore the account switcher.
  it("mailbox.topics lists every topic, with 0 when it has no email for the selected accounts", async () => {
    const { client, app, adapters, close } = await connect();
    const accountIds = mailbox.accounts.map((a) => a.id);
    expect(await client.call("mailbox.topics", { accountIds })).toEqual([]);
    for (const id of accountIds) await client.call("scan.start", { accountId: id });
    await app.idle();
    const { uow, workspaceId } = adapters;
    let next = 0;
    const ids: string[] = [];
    for (const id of accountIds) {
      let cursor: string | undefined;
      do {
        const page = unwrap(
          await uow.reads.messages.query(workspaceId, {
            accountId: unwrap(AccountId(id)),
            limit: 500,
            ...(cursor === undefined ? {} : { cursor }),
          }),
        );
        ids.push(...page.items.map((m) => m.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor !== undefined);
    }
    unwrap(
      await new DiscoverTopics({
        uow,
        discoverer: createFakeTopicDiscoverer(),
        ids: { next: (prefix) => `${prefix}_${++next}` },
      }).execute({ workspaceId, messageIds: ids.map((id) => unwrap(MessageId(id))) }, live()),
    );
    const all = await client.call("mailbox.topics", { accountIds });
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((t) => t.count > 0)).toBe(true);
    const total = all.reduce((sum, t) => sum + t.count, 0);
    const [first] = accountIds;
    const scoped = await client.call("mailbox.topics", { accountIds: first ? [first] : [] });
    expect(scoped.reduce((sum, t) => sum + t.count, 0)).toBeLessThan(total);
    close();
  });

  it("a second adapter bundle runs the same handlers with no handler change (guards business wiring leaking into the handlers)", async () => {
    const clock = createFakeClock(new Date("2026-01-02T00:00:00.000Z"));
    const store = createInMemoryUnitOfWork();
    const provider = createFakeMailProvider({ pageSize: 2 });
    provider.deliver(makeIncomingMessage(1), makeIncomingMessage(2), makeIncomingMessage(3));
    const account = makeAccount();
    await store.uow.run((tx) => tx.repositories.accounts.save(account));
    const { client, app, close } = await connect({
      adapters: {
        workspaceId: WS_A,
        clock,
        random: () => 0.5,
        timer: createFakeTimer(),
        logger: silent,
        newJobId: () => "job-fake",
        uow: store.uow,
        outboxStore: store.outboxStore,
        queue: createInMemoryJobQueue(clock),
        settings: createInMemorySettingsStore(),
        classifier: createFakeClassifier(),
        providerFor: () => provider,
        historyFor: () => historyOver(provider),
        activity: ALWAYS_VISIBLE,
      },
    });
    expect(await client.call("accounts.list")).toEqual([
      { id: ACCOUNT_1, provider: "gmail", displayName: account.address },
    ]);
    await client.call("scan.start", { accountId: ACCOUNT_1 });
    await app.idle();
    expect((await client.call("overview.get", {})).scanned).toBe(3);
    close();
  });

  it("a scan that cannot reach the provider announces ScanFailed and can be started again (guards a silent failed scan)", async () => {
    const clock = createFakeClock(new Date("2026-01-02T00:00:00.000Z"));
    const store = createInMemoryUnitOfWork();
    const provider = createFakeMailProvider();
    provider.deliver(makeIncomingMessage(1));
    provider.simulateOffline();
    await store.uow.run((tx) => tx.repositories.accounts.save(makeAccount()));
    let jobs = 0;
    const { client, app, appEvents, close } = await connect({
      adapters: {
        workspaceId: WS_A,
        clock,
        random: () => 0.5,
        timer: createFakeTimer(),
        logger: silent,
        newJobId: () => `job-${++jobs}`,
        uow: store.uow,
        outboxStore: store.outboxStore,
        queue: createInMemoryJobQueue(clock),
        settings: createInMemorySettingsStore(),
        classifier: createFakeClassifier(),
        providerFor: () => provider,
        historyFor: () => historyOver(provider),
        activity: ALWAYS_VISIBLE,
      },
    });
    await client.call("scan.start", { accountId: ACCOUNT_1 });
    await vi.waitFor(() =>
      expect(appEvents).toContainEqual({
        type: "ScanFailed",
        accountId: ACCOUNT_1,
        reason: "offline",
      }),
    );
    await app.idle();
    provider.faults.clear();
    const again = await client.call("scan.start", { accountId: ACCOUNT_1 });
    expect(again.jobId).toBe("job-2");
    await vi.waitFor(() => expect(appEvents.map((e) => e.type)).toContain("ScanCompleted"));
    close();
  });

  it("an account not yet read whose sign-in is lost asks to sign in again, as nothing else reads it", async () => {
    const clock = createFakeClock(new Date("2026-01-02T00:00:00.000Z"));
    const store = createInMemoryUnitOfWork();
    const provider = createFakeMailProvider();
    await store.uow.run((tx) => tx.repositories.accounts.save(makeAccount()));
    const { client, appEvents, close } = await connect({
      adapters: {
        workspaceId: WS_A,
        clock,
        random: () => 0.5,
        timer: createFakeTimer(),
        logger: silent,
        newJobId: () => "job-1",
        uow: store.uow,
        outboxStore: store.outboxStore,
        queue: createInMemoryJobQueue(clock),
        settings: createInMemorySettingsStore(),
        classifier: createFakeClassifier(),
        providerFor: () => provider,
        historyFor: () => ({
          ...historyOver(provider),
          countSince: async () => err(new AuthExpired()),
        }),
        activity: ALWAYS_VISIBLE,
      },
    });
    const answer = await client.call("reading.count", { accountId: ACCOUNT_1 });
    expect(answer.status).toBe("unavailable");
    await vi.waitFor(() =>
      expect(appEvents).toContainEqual(expect.objectContaining({ type: "NeedsReauth" })),
    );
    close();
  });

  it("the end of a scan lets the worker answer between pages of mail (guards pages that time out while suggestions and the digest are built)", async () => {
    let jobs = 0;
    const adapters = await createFixtureAdapters({
      scale: "small",
      timer: createFakeTimer(),
      logger: silent,
      classifier: groundTruth(),
      newJobId: () => `job-${++jobs}`,
    });
    let turn = 0;
    let running = true;
    const count = () => {
      turn += 1;
      if (running) setImmediate(count);
    };
    setImmediate(count);
    const turns: number[] = [];
    const facts = adapters.uow.reads.mailboxFacts;
    const query: typeof facts.query = (...args) => {
      turns.push(turn);
      return facts.query(...args);
    };
    const reads = { ...adapters.uow.reads, mailboxFacts: { ...facts, query } };
    const { app, client, close } = await connect({
      adapters: { ...adapters, uow: { ...adapters.uow, reads } },
    });
    await client.call("scan.start", { accountId: mailbox.accounts[0]?.id ?? "" });
    await app.idle();
    running = false;
    expect(turns.length).toBeGreaterThan(1);
    expect(new Set(turns).size).toBe(turns.length);
    close();
  });

  it("settings changes keep the fields the patch did not name (guards a toggle silently resetting another)", async () => {
    const { client, close } = await connect();
    await client.call("settings.update", { notifications: false });
    await client.call("settings.update", { theme: "dark" });
    expect(await client.call("settings.get")).toMatchObject({
      notifications: false,
      theme: "dark",
    });
    close();
  });

  it("a scan for an unknown account fails with a typed error that names no cause (guards leaking internals to the page)", async () => {
    const { client, close } = await connect();
    await expect(client.call("scan.start", { accountId: "acc-unknown" })).rejects.toMatchObject({
      code: "HANDLER_FAILED",
      message: "scan.start failed",
    });
    close();
  });
});
