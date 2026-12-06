import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { EMAIL_TYPES, type EmailType } from "../model/email-type.ts";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";

/** An account and the instant (ISO) from which its mail counts as new. */
export interface ArrivalWindow {
  readonly accountId: AccountId;
  readonly since: string;
}

/** What one account received from its instant on and still holds: per type, and what has no type yet. Counts only. */
export interface Arrivals {
  readonly accountId: AccountId;
  readonly types: Readonly<Record<EmailType, number>>;
  readonly unclassified: number;
}

/** Counts only: what each account received since its own instant, one aggregate read per account (what is new since the last check). */
export class CountArrivals {
  constructor(private readonly deps: { readonly uow: ClassificationUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    windows: readonly ArrivalWindow[],
  ): AsyncResult<readonly Arrivals[], StorageError> {
    const found: Arrivals[] = [];
    for (const { accountId, since } of windows) {
      const counted = await this.deps.uow.reads.messages.countByType(
        workspaceId,
        [accountId],
        since,
      );
      if (!counted.ok) return counted;
      const types = Object.fromEntries(
        EMAIL_TYPES.map((type) => [type, counted.value.classified[type] ?? 0]),
      ) as Record<EmailType, number>;
      found.push({ accountId, types, unclassified: counted.value.unclassified });
    }
    return ok(found);
  }
}
