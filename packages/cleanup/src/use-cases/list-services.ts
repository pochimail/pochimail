import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { type ServiceLevel, writesMoreThanYearly } from "../policies/service-level.ts";
import type { ServiceStatus } from "../ports/service-choice-repository.ts";
import type { ServiceFacts } from "../ports/service-reads.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";
import { readLevelledServices } from "./get-service-overview.ts";

export const SERVICE_PAGE_SIZE = 50;
export const SERVICE_FILTERS = ["all", "none", "change", "close"] as const;
export type ServiceFilter = (typeof SERVICE_FILTERS)[number];

const shownBy = (filter: ServiceFilter, status: ServiceStatus | null) =>
  filter === "all" || status === (filter === "none" ? null : filter);

export interface ServicePage {
  readonly total: number;
  readonly services: readonly (ServiceFacts & {
    readonly onceAYear: boolean;
    readonly moved: boolean;
    readonly pinned: boolean;
    readonly status: ServiceStatus | null;
  })[];
}

export class ListServices {
  constructor(private readonly deps: { readonly uow: CleanupUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    ownAddresses: readonly string[],
    q: { readonly level: ServiceLevel; readonly show: ServiceFilter; readonly offset: number },
  ): AsyncResult<ServicePage, StorageError> {
    const found = await readLevelledServices(this.deps.uow, workspaceId, accountIds, ownAddresses);
    if (!found.ok) return found;
    const inLevel = found.value.filter(
      (service) => service.level === q.level && shownBy(q.show, service.status),
    );
    return ok({
      total: inLevel.length,
      services: inLevel.slice(q.offset, q.offset + SERVICE_PAGE_SIZE).map((service) => ({
        ...service,
        // One email is no rhythm yet.
        onceAYear: service.emails > 1 && !writesMoreThanYearly(service),
      })),
    });
  }
}
