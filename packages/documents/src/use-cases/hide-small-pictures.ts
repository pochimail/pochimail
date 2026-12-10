import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";
import { SMALL_PICTURE_BYTES } from "./list-other-types.ts";

/**
 * Hides the small pictures of kind Other once the person confirmed: they leave the counts, the lists and Save all.
 * Nothing changes in the mailbox or on disk. The hide is marked with its time, so Show them again undoes exactly it.
 */
export class HideSmallPictures {
  constructor(
    private readonly deps: {
      readonly catalog: Pick<AttachmentCatalog, "hideSmallPictures">;
      readonly clock: Clock;
    },
  ) {}

  async execute(
    ws: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<{ readonly at: string; readonly count: number }, StorageError> {
    const at = this.deps.clock.now().toISOString();
    const hidden = await this.deps.catalog.hideSmallPictures(
      ws,
      accountIds,
      SMALL_PICTURE_BYTES,
      at,
    );
    if (!hidden.ok) return hidden;
    return ok({ at, count: hidden.value });
  }
}
