import { ok } from "@pochimail/kernel/result";
import type { Data } from "../in-memory-store-data.ts";
import { key } from "../in-memory-store-data.ts";
import type { ReadRepositories, WriteRepositories } from "../uow-types.ts";

/** The sender domains (ADR 0014 addendum) over a dataset: the read side and the write side of the in-memory store. */
export const senderDomainReads = (data: () => Data): ReadRepositories["senderDomains"] => ({
  of: async (ws, accountId, hashes) =>
    ok(
      new Map(
        hashes.flatMap((hash) => {
          const found = data().senderDomains.get(key(ws, accountId, hash));
          return found === undefined ? [] : [[hash, found.domain] as const];
        }),
      ),
    ),
});

export const senderDomainWrites = (
  data: () => Data,
  reads: ReadRepositories["senderDomains"],
): WriteRepositories["senderDomains"] => ({
  ...reads,
  record: async (ws, accountId, entries) => {
    for (const { senderHash, domain } of entries)
      data().senderDomains.set(key(ws, accountId, senderHash), {
        workspaceId: ws,
        accountId,
        senderHash,
        domain,
      });
    return ok(undefined);
  },
});
