import { PartiallyApplied } from "@pochimail/actions/ports/mail-commands";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { SuggestionId } from "@pochimail/cleanup/model/suggestion";
import { ProposeSuggestions } from "@pochimail/cleanup/use-cases/propose-suggestions";
import { Offline, ProviderFailed } from "@pochimail/kernel/errors";
import { AccountId, MessageId } from "@pochimail/kernel/ids";
import { createLogger } from "@pochimail/logger/logger";
import { createFakeTimer, type FakeTimer } from "@pochimail/testing/fake-timer";
import { generateMailbox } from "@pochimail/testing/fixture-mailbox/generator";
import { DEMO_SEED } from "#shared/demo.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createWorkerApp, type WorkerAdapters } from "#worker/app.ts";
import { createFixtureAdapters } from "#worker/fixture-adapters.ts";

const silent = createLogger({ sink: { write: () => {} } });
export const mailbox = generateMailbox({ seed: DEMO_SEED, scale: "small" });
const labels = new Map(mailbox.labels.messages.map((l) => [l.messageId, l.category] as const));
export const ACCOUNT = mailbox.accounts[0]?.id ?? "";

export interface Spy {
  calls: string[];
  failNext: boolean;
  refuseNext: boolean;
  offline: boolean;
}

export const makeAdapters = async (): Promise<{
  adapters: WorkerAdapters;
  spy: Spy;
  timer: FakeTimer;
}> => {
  let jobs = 0;
  const timer = createFakeTimer();
  const base = await createFixtureAdapters({
    scale: "small",
    timer,
    logger: silent,
    classifier: createGroundTruthClassifier(labels),
    newJobId: () => `job-${++jobs}`,
  });
  const spy: Spy = { calls: [], failNext: false, refuseNext: false, offline: false };
  const adapters: WorkerAdapters = {
    ...base,
    providerFor: (account) => {
      const provider = base.providerFor(account);
      return {
        ...provider,
        applyCommands: async (commands, signal) => {
          spy.calls.push(...commands.map((c) => c.kind));
          const first = commands[0];
          if (spy.offline) return { ok: false, error: new Offline(true) };
          if (spy.refuseNext) {
            spy.refuseNext = false;
            return { ok: false, error: new ProviderFailed("boom") };
          }
          if (spy.failNext && first !== undefined) {
            spy.failNext = false;
            const done = await provider.applyCommands(
              [{ ...first, messageIds: first.messageIds.slice(0, 1) as typeof first.messageIds }],
              signal,
            );
            return {
              ok: false,
              error: new PartiallyApplied(new ProviderFailed("boom"), done.ok ? done.value : []),
            };
          }
          return provider.applyCommands(commands, signal);
        },
      };
    },
  };
  return { adapters, spy, timer };
};

export const open = (adapters: WorkerAdapters) => {
  const app = createWorkerApp(adapters);
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, app.handlers);
  const client = createRpcClient(fromDomPort(port1));
  const events: EventOf<"app.events">[] = [];
  client.subscribe("app.events", undefined, (event) => events.push(event));
  return {
    app,
    client,
    events,
    close: () => {
      port1.close();
      port2.close();
    },
  };
};

// The app keeps no suggestions; tests use them to pick the mail they act on.
export const propose = async ({ uow, clock, workspaceId }: WorkerAdapters) => {
  const proposer = new ProposeSuggestions({ uow, clock });
  for (const account of mailbox.accounts) {
    const id = AccountId(account.id);
    if (!id.ok) throw id.error;
    const made = await proposer.execute(
      { workspaceId, accountId: id.value },
      new AbortController().signal,
    );
    if (!made.ok) throw made.error;
  }
};

export const scanned = async (adapters: WorkerAdapters) => {
  const session = open(adapters);
  await session.client.call("scan.start", { accountId: ACCOUNT });
  await session.app.idle();
  await propose(adapters);
  return session;
};

export const idsOf = async (adapters: WorkerAdapters, id: string) => {
  const made = SuggestionId(id);
  if (!made.ok) throw made.error;
  const found = await adapters.uow.reads.suggestions.get(adapters.workspaceId, made.value);
  if (!found.ok) throw found.error;
  return found.value.recommendation.messageIds as string[];
};

export const pendingSuggestions = async (adapters: WorkerAdapters) => {
  const page = await adapters.uow.reads.suggestions.listPending(adapters.workspaceId, {
    limit: 200,
  });
  if (!page.ok) throw page.error;
  return page.value.items.map((s) => ({
    id: s.id as string,
    accountId: s.accountId as string,
    kind: s.recommendation.kind,
  }));
};

export const archiveSuggestion = async (adapters: WorkerAdapters) => {
  const suggestion = (await pendingSuggestions(adapters)).find((s) => s.kind === "archive");
  if (suggestion === undefined) throw new Error("the fixture proposes no archive");
  const ids = await idsOf(adapters, suggestion.id);
  let already = 0;
  for (const id of ids) {
    const made = MessageId(id);
    if (!made.ok) throw made.error;
    const stored = await adapters.uow.reads.messages.get(adapters.workspaceId, made.value);
    if (stored.ok && stored.value.archived === true) already += 1;
  }
  return { ...suggestion, ids, already };
};
