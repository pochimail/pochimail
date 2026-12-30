import {
  createInMemoryConnectionDismissals,
  createInMemoryConnectionMarks,
} from "@pochimail/mailbox/testing/in-memory-connections";
import type { Data } from "../in-memory-store-data.ts";
import type { ReadRepositories, WriteRepositories } from "../uow-types.ts";
import { keepRuleReads, keepRuleWrites } from "./keep-rule-store.ts";
import { senderDomainReads, senderDomainWrites } from "./sender-domain-store.ts";

export const cleanupReads = (data: () => Data, guarded: Parameters<typeof keepRuleReads>[1]) => ({
  keepRules: keepRuleReads(data, guarded),
  senderDomains: senderDomainReads(data),
  connectionDismissals: createInMemoryConnectionDismissals(() => data().connectionDismissals),
  connectionMarks: createInMemoryConnectionMarks(() => data().connectionMarks),
});

export const cleanupWrites = (
  data: () => Data,
  put: Parameters<typeof keepRuleWrites>[1],
  reads: ReadRepositories,
): Pick<
  WriteRepositories,
  "keepRules" | "senderDomains" | "connectionDismissals" | "connectionMarks"
> => ({
  keepRules: keepRuleWrites(data, put, reads.keepRules),
  senderDomains: senderDomainWrites(data, reads.senderDomains),
  connectionDismissals: createInMemoryConnectionDismissals(() => data().connectionDismissals),
  connectionMarks: createInMemoryConnectionMarks(() => data().connectionMarks),
});
