import type { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { LearnedRule } from "../model/learned-rule.ts";
import type { LearnedRuleRepository } from "../ports/learned-rule-repository.ts";
import { ACCOUNT_1, WS_A, WS_B } from "./samples.ts";

export const makeRule = (over: Partial<LearnedRule> = {}): LearnedRule => ({
  schemaVersion: 1,
  workspaceId: WS_A,
  accountId: ACCOUNT_1,
  senderHash: "hash-1",
  type: "newsletter",
  source: "correction",
  createdAt: "2026-11-29T10:00:00.000Z",
  ...over,
});
const OTHER = "acc-2" as AccountId;

const list = async (repo: LearnedRuleRepository, ...hashes: string[]) =>
  unwrap(await repo.listForSenders(WS_A, ACCOUNT_1, hashes));

export const learnedRuleChecks: readonly Check<LearnedRuleRepository>[] = [
  check(
    "two corrections on one sender leave one rule and the later wins (guards a stale rule deciding the next mail)",
    async (repo) => {
      unwrap(await repo.save(makeRule({ type: "newsletter" })));
      unwrap(
        await repo.save(makeRule({ type: "personal", createdAt: "2026-11-30T10:00:00.000Z" })),
      );
      const rules = await list(repo, "hash-1");
      expect(rules).toHaveLength(1);
      expect(rules[0]).toMatchObject({ type: "personal", createdAt: "2026-11-30T10:00:00.000Z" });
    },
  ),
  check(
    "a rule belongs to its workspace and account, and an unknown sender has none (guards a rule leaking to another mailbox)",
    async (repo) => {
      unwrap(await repo.save(makeRule()));
      expect(await list(repo, "hash-1", "hash-2")).toHaveLength(1);
      expect(unwrap(await repo.listForSenders(WS_A, OTHER, ["hash-1"]))).toEqual([]);
      expect(unwrap(await repo.listForSenders(WS_B, ACCOUNT_1, ["hash-1"]))).toEqual([]);
    },
  ),
  check(
    "deleting forgets only that sender's rule, and deleting what is not there is fine",
    async (repo) => {
      unwrap(await repo.save(makeRule()));
      unwrap(await repo.save(makeRule({ senderHash: "hash-2", type: "promotion" })));
      unwrap(await repo.delete(WS_A, ACCOUNT_1, "hash-1"));
      unwrap(await repo.delete(WS_A, ACCOUNT_1, "never-there"));
      expect((await list(repo, "hash-1", "hash-2")).map((r) => r.senderHash)).toEqual(["hash-2"]);
    },
  ),
];

export function learnedRuleContract(
  make: () => LearnedRuleRepository | Promise<LearnedRuleRepository>,
) {
  registerContract("LearnedRuleRepository contract", learnedRuleChecks, make);
}
