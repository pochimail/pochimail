import type { KeepRule } from "@pochimail/cleanup/model/keep-rule";
import { ok, type Result } from "@pochimail/kernel/result";
import type { Data } from "../in-memory-store-data.ts";
import { key } from "../in-memory-store-data.ts";
import type { ReadRepositories, WriteRepositories } from "../uow-types.ts";

/** The Keep rules (ADR 0013) over a dataset: the read side and the write side of the in-memory store. */
export const keepRuleReads = (
  data: () => Data,
  guarded: <T>(read: () => Result<T, never>) => Promise<unknown>,
): ReadRepositories["keepRules"] => ({
  list: (ws, acc, hash) =>
    guarded(() =>
      ok(
        [...data().keepRules.values()].filter(
          (r) => r.workspaceId === ws && r.accountId === acc && r.senderHash === hash,
        ),
      ),
    ) as never,
});

export const keepRuleWrites = (
  data: () => Data,
  put: (map: () => Map<string, KeepRule>, k: string, value: KeepRule) => Promise<unknown>,
  reads: ReadRepositories["keepRules"],
): WriteRepositories["keepRules"] => ({
  ...reads,
  save: (rule) =>
    put(
      () => data().keepRules,
      key(rule.workspaceId, rule.accountId, rule.senderHash, rule.ruleType),
      rule,
    ) as never,
});
