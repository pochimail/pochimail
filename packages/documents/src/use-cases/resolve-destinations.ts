import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { type Destinations, destinationsOf } from "../policies/destination.ts";
import type { Organization } from "../ports/organization.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

/** Where each kind is saved to: the one place that applies the folder rules, so every screen and save agrees. */
export class ResolveDestinations {
  constructor(
    private readonly deps: {
      readonly organization: Pick<Organization, "folders">;
      readonly store: Pick<SavedDocumentStore, "lastDestination">;
    },
  ) {}

  async execute(ws: WorkspaceId): AsyncResult<Destinations, StorageError> {
    const folders = await this.deps.organization.folders(ws);
    if (folders.default !== null) return ok(destinationsOf(folders, null));
    const last = await this.deps.store.lastDestination(ws);
    if (!last.ok) return last;
    return ok(destinationsOf(folders, last.value));
  }
}
