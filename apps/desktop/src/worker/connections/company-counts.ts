import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { neverOpened } from "@pochimail/cleanup/policies/sender-confidence";
import type { SenderGroup, SenderReads } from "@pochimail/cleanup/ports/mailbox-facts";
import type { AttachmentCatalog } from "@pochimail/documents/ports/attachment-catalog";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";

/** As many as Clean up reads of one company's senders. */
const SENDERS_MAX = 500;
const COMPANIES_MAX = 5000;

export interface CompanyCountDeps {
  readonly workspaceId: WorkspaceId;
  readonly uow: { readonly reads: { readonly mailboxFacts: Pick<SenderReads, "senderGroups"> } };
  readonly catalog?: Pick<AttachmentCatalog, "kinds" | "countsByDomain"> | undefined;
}

const byCompany = (groups: readonly SenderGroup[]) => {
  const companies = new Map<string, SenderGroup[]>();
  for (const group of groups) {
    if (group.domain === null) continue;
    const company = companies.get(group.domain);
    if (company === undefined) companies.set(group.domain, [group]);
    else company.push(group);
  }
  return companies;
};

/** What each company sent: newsletters never opened and documents, over every account. */
export function createCompanyCounts({ workspaceId, uow, catalog }: CompanyCountDeps) {
  const sendersOf = async (accountId: AccountId, domain: string | undefined) => {
    const limit = domain === undefined ? COMPANIES_MAX : SENDERS_MAX;
    const groups = await uow.reads.mailboxFacts.senderGroups(workspaceId, accountId, {
      category: "newsletter",
      ...(domain === undefined ? {} : { domain }),
      protectingSignals: PROTECTING_SIGNALS,
      sort: "volume",
      limit,
      offset: 0,
    });
    if (!groups.ok) throw groups.error;
    // One company's list cut short could hide a sender that was opened.
    return domain !== undefined && groups.value.length === limit ? [] : groups.value;
  };
  return {
    /** One company's count when a domain is given, else every company's at once. */
    async unopenedBy(accountIds: readonly AccountId[], domain?: string) {
      const counts = new Map<string, number>();
      for (const accountId of accountIds)
        for (const [company, senders] of byCompany(await sendersOf(accountId, domain))) {
          const emails = neverOpened(senders);
          if (emails > 0) counts.set(company, (counts.get(company) ?? 0) + emails);
        }
      return counts;
    },
    async documentsBy(accountIds: readonly AccountId[]) {
      const found = await catalog?.countsByDomain(workspaceId, accountIds);
      if (found === undefined) return new Map<string, number>();
      if (!found.ok) throw found.error;
      return new Map(found.value.map((each) => [each.domain, each.count]));
    },
    async documentsFrom(accountIds: readonly AccountId[], domain: string) {
      const kinds = await catalog?.kinds(workspaceId, accountIds, domain);
      if (kinds === undefined) return 0;
      if (!kinds.ok) throw kinds.error;
      return kinds.value.reduce((total, kind) => total + kind.count, 0);
    },
  };
}
