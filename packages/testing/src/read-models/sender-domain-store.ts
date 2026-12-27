import { createInMemoryServiceReads } from "@pochimail/cleanup/testing/in-memory-service-reads";
import { ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { isAccountMail } from "@pochimail/mailbox/policies/account-mail";
import { registrableDomain } from "@pochimail/mailbox/policies/registrable-domain";
import type { Data } from "../in-memory-store-data.ts";
import { key } from "../in-memory-store-data.ts";
import type { ReadRepositories, WriteRepositories } from "../uow-types.ts";

export const senderDomainReads = (data: () => Data): ReadRepositories["senderDomains"] => ({
  hashesOf: async (ws, accountId, domain) =>
    ok(
      [...data().senderDomains.values()].flatMap((each) =>
        each.workspaceId === ws && each.accountId === accountId && each.domain === domain
          ? [each.senderHash]
          : [],
      ),
    ),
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

// Attachments live in the documents' own in-memory catalog, so these carry no document kinds.
export const senderDomainServices = (data: () => Data): ReadRepositories["services"] => ({
  services: (ws, accountIds, q) =>
    createInMemoryServiceReads(
      [...data().messages.values()].flatMap((m) => {
        const known = data().senderDomains.get(key(m.workspaceId, m.accountId, m.senderHash));
        if (known === undefined) return [];
        return [
          {
            ...m,
            domain: known.domain,
            accountMail: known.accountMail === true,
            confidence: data().derived.get(key(m.workspaceId, m.id))?.confidence,
          },
        ];
      }),
    ).services(ws, accountIds, q),
});

export const senderDomainWrites = (
  data: () => Data,
  reads: ReadRepositories["senderDomains"],
): WriteRepositories["senderDomains"] => ({
  ...reads,
  record: async (ws, accountId, entries) => {
    for (const { senderHash, domain, accountMail } of entries)
      data().senderDomains.set(key(ws, accountId, senderHash), {
        workspaceId: ws,
        accountId,
        senderHash,
        domain,
        accountMail,
      });
    return ok(undefined);
  },
});

export function newSenderDomains(data: Data): (m: Message, from: string) => void {
  const listed = new Set(
    [...data.messages.values()].map((m) => key(m.workspaceId, m.accountId, m.senderHash)),
  );
  return (m, from) => {
    const k = key(m.workspaceId, m.accountId, m.senderHash);
    const domain = registrableDomain(from);
    if (!listed.has(k) && domain !== "" && !data.senderDomains.has(k))
      data.senderDomains.set(k, {
        workspaceId: m.workspaceId,
        accountId: m.accountId,
        senderHash: m.senderHash,
        domain,
        accountMail: isAccountMail(from),
      });
    listed.add(k);
  };
}
