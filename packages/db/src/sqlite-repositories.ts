import type { Database } from "better-sqlite3-multiple-ciphers";
import { createAccountRepository } from "./accounts/account-repository.ts";
import { createActionLogRepository } from "./actions/action-log-repository.ts";
import { createDerivedRepository } from "./classification/derived-repository.ts";
import { createSignalRepository } from "./classification/signal-repository.ts";
import { createTopicRepository } from "./classification/topic-repository.ts";
import { createDigestStateRepository } from "./cleanup/digest-state-repository.ts";
import { createKeepRuleRepository } from "./cleanup/keep-rule-repository.ts";
import { createSenderDomainRepository } from "./cleanup/sender-domain-repository.ts";
import { createSuggestionRepository } from "./cleanup/suggestion-repository.ts";
import { createConnectionDismissalRepository } from "./mailbox/connection-dismissal-repository.ts";
import { createConnectionMarkRepository } from "./mailbox/connection-mark-repository.ts";
import { createCursorRepository } from "./mailbox/cursor-repository.ts";
import { createMessageRepository } from "./mailbox/message-repository.ts";
import { senderKeysReader } from "./mailbox/sender-keys.ts";
import { createSenderRepository } from "./mailbox/sender-repository.ts";
import { createThreadRepository } from "./mailbox/thread-repository.ts";
import { createTypeCounts } from "./mailbox/type-counts.ts";
import { attentionOver } from "./read-models/attention-counts.ts";
import { connectionsOver } from "./read-models/connections.ts";
import { handledOver, leftSenderMailOver, ownMailOver } from "./read-models/handled.ts";
import { mailboxFactsOver } from "./read-models/mailbox-facts.ts";
import { monthlyCountsOver } from "./read-models/monthly-counts.ts";
import { overviewFiguresOver } from "./read-models/overview-figures.ts";
import { recentCountsOver } from "./read-models/recent-counts.ts";
import { senderGroupsOver } from "./read-models/sender-groups.ts";
import { signalFactsOver } from "./read-models/signal-facts.ts";
import type { RepositoryContext } from "./shared/repository-context.ts";
import type { ReadRepositories, WriteRepositories } from "./unit-of-work-types.ts";

export function createSqliteCore(db: Database, context: RepositoryContext) {
  return {
    accounts: createAccountRepository(db),
    messages: { ...createMessageRepository(db, context), ...createTypeCounts(db) },
    threads: createThreadRepository(db, context.cache),
    derived: createDerivedRepository(db, context),
    senders: createSenderRepository(db, context),
    suggestions: createSuggestionRepository(db, context),
    actionLog: createActionLogRepository(db),
    topics: createTopicRepository(db),
    cursors: createCursorRepository(db),
    signals: createSignalRepository(db, context),
    digestState: createDigestStateRepository(db),
    keepRules: createKeepRuleRepository(db),
    senderDomains: createSenderDomainRepository(db),
    connectionDismissals: createConnectionDismissalRepository(db),
    connectionMarks: createConnectionMarkRepository(db),
  };
}

export function createSqliteRepositories(
  db: Database,
  context: RepositoryContext,
): {
  reads: ReadRepositories;
  writes: WriteRepositories;
} {
  const core = createSqliteCore(db, context);
  const lift =
    <A extends unknown[], R>(fn: (...args: A) => R) =>
    (...args: A) =>
      Promise.resolve(fn(...args));

  const accounts = {
    get: lift(core.accounts.get),
    list: lift(core.accounts.list),
  };
  const messages = {
    get: lift(core.messages.get),
    query: lift(core.messages.query),
    readContent: lift(core.messages.readContent),
    latestSequence: lift(core.messages.latestSequence),
    listSenderKeys: lift(senderKeysReader(db)),
    listTrashedIds: lift(core.messages.listTrashedIds),
    countByCategory: lift(core.messages.countByCategory),
    countByTopic: lift(core.messages.countByTopic),
    countByType: lift(core.messages.countByType),
    listUnclassified: lift(core.messages.listUnclassified),
  };
  const derived = {
    get: lift(core.derived.get),
    listForMessages: lift(core.derived.listForMessages),
    list: lift(core.derived.list),
  };
  const threads = { get: lift(core.threads.get) };
  const senders = {
    get: lift(core.senders.get),
    list: lift(core.senders.list),
    ofMessage: lift(core.senders.ofMessage),
  };
  const suggestions = {
    get: lift(core.suggestions.get),
    listPending: lift(core.suggestions.listPending),
  };
  const actionLog = {
    get: lift(core.actionLog.get),
    listForAction: lift(core.actionLog.listForAction),
    listForKey: lift(core.actionLog.listForKey),
    listForBatch: lift(core.actionLog.listForBatch),
    lastSeq: lift(core.actionLog.lastSeq),
    hasApplied: lift(core.actionLog.hasApplied),
    isUnsent: lift(core.actionLog.isUnsent),
    listPending: lift(core.actionLog.listPending),
    list: lift(core.actionLog.list),
  };
  const topics = { get: lift(core.topics.get), list: lift(core.topics.list) };
  const cursors = { get: lift(core.cursors.get) };
  const signals = { listForMessages: lift(core.signals.listForMessages) };
  const keepRules = { list: core.keepRules.list };
  const senderDomains = { of: core.senderDomains.of, hashesOf: core.senderDomains.hashesOf };
  const connectionDismissals = { list: core.connectionDismissals.list };
  const connectionMarks = { list: core.connectionMarks.list };
  const digestState = {
    get: lift(core.digestState.get),
    getSequence: lift(core.digestState.getSequence),
  };

  const base = {
    accounts,
    messages,
    threads,
    derived,
    senders,
    suggestions,
    actionLog,
    topics,
    cursors,
    signals,
    digestState,
    keepRules,
    senderDomains,
    connectionDismissals,
    connectionMarks,
  };
  const signalFacts = signalFactsOver(db, { accounts, senderHasher: context.senderHasher });
  const reads: ReadRepositories = {
    ...base,
    signalFacts,
    connections: connectionsOver(db),
    mailboxFacts: mailboxFactsOver({
      ...base,
      signalFacts,
      figures: lift(overviewFiguresOver(db)),
      senderGroups: senderGroupsOver(db),
      handled: handledOver(db),
      leftSenderMail: leftSenderMailOver(db),
      ownMail: ownMailOver(db),
      attention: attentionOver(db),
      monthly: monthlyCountsOver(db),
      recent: recentCountsOver(db),
    }),
  };
  const writes: WriteRepositories = {
    accounts: { ...accounts, save: lift(core.accounts.save), remove: lift(core.accounts.remove) },
    messages: {
      ...messages,
      upsertMany: lift(core.messages.upsertMany),
      markAccountEvents: lift(core.messages.markAccountEvents),
      markFlagged: lift(core.messages.markFlagged),
      settleFlagged: lift(core.messages.settleFlagged),
      markTrashed: lift(core.messages.markTrashed),
      applyMailboxState: lift(core.messages.applyMailboxState),
      setCategory: lift(core.messages.setCategory),
      setTopics: lift(core.messages.setTopics),
      markUnreadable: lift(core.messages.markUnreadable),
    },
    threads: { ...threads, upsert: lift(core.threads.upsert) },
    derived: { ...derived, save: lift(core.derived.save) },
    senders: {
      ...senders,
      upsert: lift(core.senders.upsert),
      countReplies: lift(core.senders.countReplies),
    },
    suggestions: { ...suggestions, save: lift(core.suggestions.save) },
    actionLog: {
      ...actionLog,
      append: lift(core.actionLog.append),
      setUnsent: lift(core.actionLog.setUnsent),
    },
    topics: { ...topics, save: lift(core.topics.save) },
    cursors: { ...cursors, set: lift(core.cursors.set) },
    signals: { ...signals, replaceForMessages: lift(core.signals.replaceForMessages) },
    digestState: { ...digestState, set: lift(core.digestState.set) },
    keepRules: core.keepRules,
    senderDomains: core.senderDomains,
    connectionDismissals: core.connectionDismissals,
    connectionMarks: core.connectionMarks,
  };
  return { reads, writes };
}
