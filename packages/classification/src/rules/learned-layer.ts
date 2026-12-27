import { Cancelled } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { ClassifiableMessage } from "../model/message-facts.ts";
import type { Classification, Classifier } from "../ports/classifier.ts";
import type { LearnedRuleRepository } from "../ports/learned-rule-repository.ts";
import type { SenderHashSource } from "../ports/sender-hash-source.ts";

export const LEARNED_VERSION = "learned-1";

type Deps = {
  readonly workspaceId: WorkspaceId;
  readonly rules: LearnedRuleRepository;
  readonly senders: SenderHashSource;
};

async function hashesOf(deps: Deps, messages: readonly ClassifiableMessage[]) {
  const hashOf = new Map<string, string>();
  for (const m of messages) {
    const sender = await deps.senders.senderOf(deps.workspaceId, m.id);
    if (sender.ok && sender.value.senderHash !== "") hashOf.set(m.id, sender.value.senderHash);
  }
  return hashOf;
}

async function typesOf(
  deps: Deps,
  accountId: ClassifiableMessage["accountId"],
  hashes: readonly string[],
) {
  const found = await deps.rules.listForSenders(deps.workspaceId, accountId, [...new Set(hashes)]);
  return new Map(found.ok ? found.value.map((r) => [r.senderHash, r.type] as const) : []);
}

export const createLearnedClassifier = (deps: Deps): Classifier => ({
  async classify(messages, signal) {
    if (signal.aborted) return err(new Cancelled());
    const hashOf = await hashesOf(deps, messages);
    const answers: Classification[] = [];
    for (const accountId of new Set(messages.map((m) => m.accountId))) {
      const mine = messages.filter((m) => m.accountId === accountId && hashOf.has(m.id));
      const typeOf = await typesOf(
        deps,
        accountId,
        mine.map((m) => hashOf.get(m.id) ?? ""),
      );
      for (const m of mine) {
        const category = typeOf.get(hashOf.get(m.id) ?? "");
        if (category !== undefined)
          answers.push({
            messageId: m.id,
            category,
            confidence: 1,
            reasons: ["learned"],
            modelVersion: LEARNED_VERSION,
          });
      }
    }
    return ok(answers);
  },
});

export const putLearnedFirst = (learned: Classifier, next: Classifier): Classifier => ({
  async classify(messages, signal) {
    const first = await learned.classify(messages, signal);
    if (!first.ok && first.error instanceof Cancelled) return first;
    const decided = first.ok ? first.value : [];
    const known = new Set(decided.map((c) => c.messageId));
    const rest = messages.filter((m) => !known.has(m.id));
    if (rest.length === 0) return ok(decided);
    const second = await next.classify(rest, signal);
    return second.ok ? ok([...decided, ...second.value]) : second;
  },
});
