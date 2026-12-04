import { learnedRuleSchema } from "@pochimail/classification/model/learned-rule";
import type { LearnedRuleRepository } from "@pochimail/classification/ports/learned-rule-repository";
import { CHUNK, guard, type Row, sqlHelpers } from "../shared/sql.ts";
import { exclusiveResult, type Storage } from "../shared/storage.ts";

const ruleOf = (r: Row) =>
  learnedRuleSchema.parse({
    schemaVersion: 1,
    workspaceId: r.workspace_id,
    accountId: r.account_id,
    senderHash: r.sender_hash,
    type: r.rule_type,
    source: r.source,
    createdAt: r.created_at,
  });

/** The learned rules, on the writer connection, one statement at a time. A row holds a hash, a type and a time. */
export function createSqliteLearnedRules(storage: Storage): LearnedRuleRepository {
  const { all, run } = sqlHelpers(storage.writer);
  const exclusive = <T>(work: () => T) => exclusiveResult(storage, async () => guard(work));
  return {
    listForSenders: (ws, accountId, hashes) =>
      exclusive(() => {
        const rules = [];
        for (let i = 0; i < hashes.length; i += CHUNK)
          rules.push(
            ...all(
              `SELECT * FROM learned_rule WHERE workspace_id = ? AND account_id = ?
                 AND sender_hash IN (SELECT value FROM json_each(?))`,
              ws,
              accountId,
              JSON.stringify(hashes.slice(i, i + CHUNK)),
            ).map(ruleOf),
          );
        return rules;
      }),
    save: (rule) =>
      exclusive(() => {
        const v = learnedRuleSchema.parse(rule);
        run(
          `INSERT INTO learned_rule (workspace_id, account_id, sender_hash, rule_type, source, created_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (workspace_id, account_id, sender_hash)
           DO UPDATE SET rule_type = excluded.rule_type, source = excluded.source, created_at = excluded.created_at`,
          v.workspaceId,
          v.accountId,
          v.senderHash,
          v.type,
          v.source,
          v.createdAt,
        );
      }),
    delete: (ws, accountId, senderHash) =>
      exclusive(() => {
        run(
          "DELETE FROM learned_rule WHERE workspace_id = ? AND account_id = ? AND sender_hash = ?",
          ws,
          accountId,
          senderHash,
        );
      }),
  };
}
