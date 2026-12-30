import { accountRepositoryContract } from "@pochimail/accounts/testing/account-repository-contract";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { describeActionUseCases } from "@pochimail/actions/testing/action-contract";
import { BASE_CAPABILITIES, createActionHarness } from "@pochimail/actions/testing/action-harness";
import { AiUnavailable } from "@pochimail/classification/errors";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { derivedContract } from "@pochimail/classification/testing/derived-contract";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { refreshSignalsContract } from "@pochimail/classification/testing/refresh-signals-contract";
import { signalRepositoryContract } from "@pochimail/classification/testing/signal-repository-contract";
import { signalsContract } from "@pochimail/classification/testing/signals-contract";
import { signalsSafetyContract } from "@pochimail/classification/testing/signals-safety-contract";
import type { KeepRuleRepository } from "@pochimail/cleanup/ports/keep-rule-repository";
import { digestContract } from "@pochimail/cleanup/testing/digest-contract";
import { digestStateContract } from "@pochimail/cleanup/testing/digest-state-contract";
import { createInMemoryKeepRuleRepository } from "@pochimail/cleanup/testing/in-memory-keep-rule-repository";
import { keepRuleRepositoryContract } from "@pochimail/cleanup/testing/keep-rule-repository-contract";
import { suggestionRepositoryContract } from "@pochimail/cleanup/testing/suggestion-repository-contract";
import { suggestionsContract } from "@pochimail/cleanup/testing/suggestions-contract";
import type { ProviderError } from "@pochimail/kernel/errors";
import type { ConnectionDismissalRepository } from "@pochimail/mailbox/ports/connection-dismissal-repository";
import type { ConnectionMarkRepository } from "@pochimail/mailbox/ports/connection-mark-repository";
import {
  connectionDismissalContract,
  connectionMarkContract,
} from "@pochimail/mailbox/testing/connection-contracts";
import {
  createInMemoryConnectionDismissals,
  createInMemoryConnectionMarks,
  type DismissalRows,
  type MarkRows,
} from "@pochimail/mailbox/testing/in-memory-connections";
import { mailboxRepositoryContract } from "@pochimail/mailbox/testing/mailbox-repository-contract";
import { actionAppliedContract } from "@pochimail/testing/action-applied-contract";
import { attentionContract } from "@pochimail/testing/attention-contract";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { figuresContract } from "@pochimail/testing/figures-contract";
import { monthlyCountsContract } from "@pochimail/testing/monthly-counts-contract";
import { recentCountsContract } from "@pochimail/testing/recent-counts-contract";
import { repositoriesContract } from "@pochimail/testing/repositories-contract";
import { sectionReadsContract } from "@pochimail/testing/section-reads-contract";
import { senderFiltersContract } from "@pochimail/testing/sender-filters-contract";
import { senderGroupsContract } from "@pochimail/testing/sender-groups-contract";
import { runSyncContract } from "@pochimail/testing/sync-contract";
import { unclassifiedContract } from "@pochimail/testing/unclassified-contract";
import { harness, uowHarness } from "./test-support/harness.ts";
import { classificationSeeder, cleanupSeeder } from "./test-support/seeders.ts";

const sqliteKeepRules = (h: ReturnType<typeof harness>): KeepRuleRepository => ({
  list: (ws, account, hash) => h.uow.run((tx) => tx.repositories.keepRules.list(ws, account, hash)),
  save: (rule) => h.uow.run((tx) => tx.repositories.keepRules.save(rule)),
  remove: (ws, account, hash) =>
    h.uow.run((tx) => tx.repositories.keepRules.remove(ws, account, hash)),
});
keepRuleRepositoryContract(createInMemoryKeepRuleRepository);
keepRuleRepositoryContract(() => sqliteKeepRules(harness()));
const sqliteDismissals = (h: ReturnType<typeof harness>) => ({
  list: h.uow.reads.connectionDismissals.list,
  add: (...args: Parameters<ConnectionDismissalRepository["add"]>) =>
    h.uow.run((tx) => tx.repositories.connectionDismissals.add(...args)),
  remove: (...args: Parameters<ConnectionDismissalRepository["remove"]>) =>
    h.uow.run((tx) => tx.repositories.connectionDismissals.remove(...args)),
});
connectionDismissalContract(() => {
  const rows: DismissalRows = new Map();
  return createInMemoryConnectionDismissals(() => rows);
});
connectionDismissalContract(() => sqliteDismissals(harness()));
const sqliteMarks = (h: ReturnType<typeof harness>) => ({
  list: h.uow.reads.connectionMarks.list,
  set: (...args: Parameters<ConnectionMarkRepository["set"]>) =>
    h.uow.run((tx) => tx.repositories.connectionMarks.set(...args)),
});
connectionMarkContract(() => {
  const rows: MarkRows = new Map();
  return createInMemoryConnectionMarks(() => rows);
});
connectionMarkContract(() => sqliteMarks(harness()));

accountRepositoryContract(uowHarness);
describeActionUseCases("sqlite", () =>
  createActionHarness({ ...BASE_CAPABILITIES, batchModify: null }, harness().uow),
);
mailboxRepositoryContract(uowHarness);
repositoriesContract(uowHarness);
unclassifiedContract(uowHarness);
figuresContract(uowHarness);
senderGroupsContract(uowHarness);
senderFiltersContract(uowHarness);
sectionReadsContract(uowHarness);
attentionContract(uowHarness);
actionAppliedContract(uowHarness);
monthlyCountsContract(uowHarness);
recentCountsContract(uowHarness);
derivedContract(uowHarness);
signalRepositoryContract(uowHarness);
digestStateContract(uowHarness);
const signalsHarness = () => {
  const h = harness();
  const labels = new Map<string, EmailType>();
  return {
    ...classificationSeeder(h),
    uow: h.uow,
    clock: createFakeClock(),
    classifier: createGroundTruthClassifier(labels),
    labels,
    snapshot: h.snapshot,
  };
};
signalsContract(signalsHarness);
refreshSignalsContract(signalsHarness);
signalsSafetyContract(signalsHarness);
suggestionRepositoryContract(uowHarness);
suggestionsContract(() => {
  const h = harness();
  return { ...cleanupSeeder(h), uow: h.uow, clock: createFakeClock() };
});
digestContract(() => {
  const h = harness();
  return { ...cleanupSeeder(h), uow: h.uow, clock: createFakeClock() };
});
runSyncContract(() => {
  const h = harness();
  const provider = createFakeMailProvider({ pageSize: 2 });
  const labels = new Map<string, EmailType>();
  const classifier = createGroundTruthClassifier(labels);
  let next = 0;
  return {
    uow: h.uow,
    secrets: createInMemorySecretStore(),
    provider,
    clock: createFakeClock(),
    ids: { next: (prefix: string) => `${prefix}_${++next}` },
    labels,
    classifier,
    makeClassifierUnavailable: () => classifier.faults.failWith(new AiUnavailable(), { times: 1 }),
    deliver: provider.deliver,
    setBody: provider.setBody,
    failNextSync: (error: ProviderError) => provider.faults.failWith(error, { times: 1 }),
    snapshot: h.snapshot,
    committedOutbox: h.committedOutbox,
  };
});
