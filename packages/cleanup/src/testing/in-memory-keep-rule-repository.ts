import { ok } from "@pochimail/kernel/result";
import type { KeepRule } from "../model/keep-rule.ts";
import type { KeepRuleRepository } from "../ports/keep-rule-repository.ts";

export function createInMemoryKeepRuleRepository(): KeepRuleRepository {
  const rows = new Map<string, KeepRule>();
  const key = (r: KeepRule) => `${r.workspaceId}/${r.accountId}/${r.senderHash}/${r.ruleType}`;
  const byRuleType = (a: KeepRule, b: KeepRule) => {
    if (a.ruleType === b.ruleType) return 0;
    return a.ruleType < b.ruleType ? -1 : 1;
  };
  return {
    list: async (ws, accountId, senderHash) =>
      ok(
        [...rows.values()]
          .filter(
            (r) => r.workspaceId === ws && r.accountId === accountId && r.senderHash === senderHash,
          )
          .sort(byRuleType),
      ),
    remove: async (ws, accountId, senderHash) => {
      for (const [id, r] of rows)
        if (r.workspaceId === ws && r.accountId === accountId && r.senderHash === senderHash)
          rows.delete(id);
      return ok(undefined);
    },
    save: async (rule) => {
      rows.set(key(rule), rule);
      return ok(undefined);
    },
  };
}
