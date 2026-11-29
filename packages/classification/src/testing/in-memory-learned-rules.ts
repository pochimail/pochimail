import { ok } from "@pochimail/kernel/result";
import type { LearnedRule } from "../model/learned-rule.ts";
import type { LearnedRuleRepository } from "../ports/learned-rule-repository.ts";

/** The learned rules in memory, one per workspace, account and sender. */
export function createInMemoryLearnedRules(): LearnedRuleRepository & {
  readonly all: () => readonly LearnedRule[];
} {
  const rules = new Map<string, LearnedRule>();
  const key = (ws: string, account: string, hash: string) => `${ws}/${account}/${hash}`;
  return {
    all: () => [...rules.values()].map((r) => ({ ...r })),
    listForSenders: async (ws, accountId, hashes) =>
      ok(
        hashes.flatMap((hash) => {
          const rule = rules.get(key(ws, accountId, hash));
          return rule === undefined ? [] : [{ ...rule }];
        }),
      ),
    save: async (rule) => {
      rules.set(key(rule.workspaceId, rule.accountId, rule.senderHash), { ...rule });
      return ok(undefined);
    },
    delete: async (ws, accountId, hash) => {
      rules.delete(key(ws, accountId, hash));
      return ok(undefined);
    },
  };
}
