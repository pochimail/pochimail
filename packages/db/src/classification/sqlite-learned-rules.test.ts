// Guards: a correction that is forgotten across a restart, a rule that keeps an address, and one that outlives its account.
import {
  learnedRuleContract,
  makeRule,
} from "@pochimail/classification/testing/learned-rule-contract";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness } from "../test-support/harness.ts";
import { freshPath, key, open } from "../test-support/storage.ts";
import { createSqliteLearnedRules } from "./sqlite-learned-rules.ts";

learnedRuleContract(() => createSqliteLearnedRules(open()));

describe("sqlite learned rules", () => {
  it("a rule survives closing and reopening the encrypted database, and holds only a hash, a type and times", async () => {
    const path = freshPath();
    const first = open(path);
    unwrap(
      await createSqliteLearnedRules(first).save(
        makeRule({ senderHash: "a".repeat(64), type: "promotion" }),
      ),
    );
    first.close();
    const second = open(path, key(1));
    const rules = unwrap(
      await createSqliteLearnedRules(second).listForSenders(WS_A, ACCOUNT_1, ["a".repeat(64)]),
    );
    expect(rules).toHaveLength(1);
    expect(rules[0]?.type).toBe("promotion");
    const row = second.writer.prepare("SELECT * FROM learned_rule").get() as Record<
      string,
      unknown
    >;
    expect(Object.keys(row).sort()).toEqual([
      "account_id",
      "created_at",
      "rule_type",
      "sender_hash",
      "source",
      "workspace_id",
    ]);
    expect(JSON.stringify(row)).not.toMatch(/@/);
  });

  it("removing the account removes its rules and leaves the others", async () => {
    const h = harness();
    await h.uow.run(async (tx) => {
      unwrap(await tx.repositories.accounts.save(makeAccount()));
      return ok(undefined);
    });
    const rules = createSqliteLearnedRules(h.storage);
    unwrap(await rules.save(makeRule()));
    unwrap(await rules.save(makeRule({ accountId: "acc-2" as never, senderHash: "h2" })));
    unwrap(await h.uow.run((tx) => tx.repositories.accounts.remove(WS_A, ACCOUNT_1)));
    const left = h.storage.writer.prepare("SELECT account_id FROM learned_rule").all();
    expect(left).toEqual([{ account_id: "acc-2" }]);
  });
});
