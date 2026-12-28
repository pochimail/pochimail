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

type LevelledService = ServiceFacts & { readonly level: ServiceLevel | undefined };

// "a@mail.corp.example" gives mail.corp.example and corp.example, so its registrable domain is in.
const domainsOf = (address: string) => {
  const labels = address
    .slice(address.lastIndexOf("@") + 1)
    .toLowerCase()
    .split(".");
  return labels.slice(1).map((_, from) => labels.slice(from).join("."));
};

// Every service of these accounts with its level, busiest first.
export async function readLevelledServices(
  uow: CleanupUnitOfWork,
  workspaceId: WorkspaceId,
  accountIds: readonly AccountId[],
  ownAddresses: readonly string[],
): AsyncResult<readonly LevelledService[], StorageError> {
  const found = await uow.reads.services.services(workspaceId, accountIds, {
    exceptDomains: [...FREE_MAIL_HOSTS, ...ownAddresses.flatMap(domainsOf)],
  });
  if (!found.ok) return found;
  return ok(
    found.value
      .toSorted((a, b) => b.emails - a.emails)
      .map((facts) => ({ ...facts, level: serviceLevelOf(facts) })),
  );
}

export class GetServiceOverview {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    ownAddresses: readonly string[],
  ): AsyncResult<readonly ServiceGroup[], StorageError> {
    const found = await readLevelledServices(this.deps.uow, workspaceId, accountIds, ownAddresses);
    if (!found.ok) return found;
    return ok(
      SERVICE_LEVELS.map((level) => {
        const services = found.value.filter((service) => service.level === level);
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
