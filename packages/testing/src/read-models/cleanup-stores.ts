import { createInMemoryServiceChoices } from "@pochimail/cleanup/testing/in-memory-service-choices";
import type { Data } from "../in-memory-store-data.ts";
import type { ReadRepositories, WriteRepositories } from "../uow-types.ts";
import { keepRuleReads, keepRuleWrites } from "./keep-rule-store.ts";
import { senderDomainReads, senderDomainWrites } from "./sender-domain-store.ts";

export const cleanupReads = (data: () => Data, guarded: Parameters<typeof keepRuleReads>[1]) => ({
  keepRules: keepRuleReads(data, guarded),
  senderDomains: senderDomainReads(data),
  serviceChoices: createInMemoryServiceChoices(() => data().serviceChoices),
});

export const cleanupWrites = (
  data: () => Data,
  put: Parameters<typeof keepRuleWrites>[1],
  reads: ReadRepositories,
): Pick<WriteRepositories, "keepRules" | "senderDomains" | "serviceChoices"> => ({
  keepRules: keepRuleWrites(data, put, reads.keepRules),
  senderDomains: senderDomainWrites(data, reads.senderDomains),
  serviceChoices: createInMemoryServiceChoices(() => data().serviceChoices),
});
