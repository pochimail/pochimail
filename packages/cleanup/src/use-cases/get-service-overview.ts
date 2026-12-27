import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { SERVICE_LEVELS, type ServiceLevel, serviceLevelOf } from "../policies/service-level.ts";
import type { ServiceFacts } from "../ports/service-reads.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

export const SERVICE_SAMPLES_MAX = 4;

export interface ServiceGroup {
  readonly level: ServiceLevel;
  readonly count: number;
  readonly samples: readonly Pick<ServiceFacts, "domain" | "newest">[];
}

// "a@mail.corp.example" gives mail.corp.example and corp.example, so its registrable domain is in.
const domainsOf = (address: string) => {
  const labels = address
    .slice(address.lastIndexOf("@") + 1)
    .toLowerCase()
    .split(".");
  return labels.slice(1).map((_, from) => labels.slice(from).join("."));
};

export class GetServiceOverview {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    ownAddresses: readonly string[],
  ): AsyncResult<readonly ServiceGroup[], StorageError> {
    const found = await this.deps.uow.reads.services.services(workspaceId, accountIds, {
      exceptDomains: [...FREE_MAIL_HOSTS, ...ownAddresses.flatMap(domainsOf)],
    });
    if (!found.ok) return found;
    const busiest = found.value.toSorted((a, b) => b.emails - a.emails);
    return ok(
      SERVICE_LEVELS.map((level) => {
        const services = busiest.filter((facts) => serviceLevelOf(facts) === level);
        return {
          level,
          count: services.length,
          samples: services
            .slice(0, SERVICE_SAMPLES_MAX)
            .map(({ domain, newest }) => ({ domain, newest })),
        };
      }),
    );
  }
}
