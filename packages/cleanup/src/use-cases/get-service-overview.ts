import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { SERVICE_LEVELS, type ServiceLevel, serviceLevelOf } from "../policies/service-level.ts";
import { SERVICE_STATUSES, type ServiceStatus } from "../ports/service-choice-repository.ts";
import type { ServiceFacts } from "../ports/service-reads.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";

export const SERVICE_SAMPLES_MAX = 4;

export interface ServiceGroup {
  readonly level: ServiceLevel;
  readonly count: number;
  readonly samples: readonly Pick<ServiceFacts, "domain" | "newest">[];
}

type LevelledService = ServiceFacts & {
  readonly level: ServiceLevel | undefined;
  // The person chose the group.
  readonly moved: boolean;
  readonly pinned: boolean;
  readonly status: ServiceStatus | null;
};

// "a@mail.corp.example" gives mail.corp.example and corp.example, so its registrable domain is in.
const domainsOf = (address: string) => {
  const labels = address
    .slice(address.lastIndexOf("@") + 1)
    .toLowerCase()
    .split(".");
  return labels.slice(1).map((_, from) => labels.slice(from).join("."));
};

// Every service of these accounts with its level, pinned then busiest first. A choice wins over the rules;
// accounts that disagree take the most serious group and the most pressing status.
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
  const chosen = await uow.reads.serviceChoices.list(workspaceId, accountIds);
  if (!chosen.ok) return chosen;
  return ok(
    found.value
      .map((facts) => {
        const choices = chosen.value.filter((choice) => choice.domain === facts.domain);
        const moved = SERVICE_LEVELS.find((level) => choices.some((each) => each.level === level));
        return {
          ...facts,
          level: moved ?? serviceLevelOf(facts),
          moved: moved !== undefined,
          pinned: choices.some((each) => each.pinned),
          status:
            SERVICE_STATUSES.findLast((status) => choices.some((each) => each.status === status)) ??
            null,
        };
      })
      .toSorted((a, b) => Number(b.pinned) - Number(a.pinned) || b.emails - a.emails),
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
