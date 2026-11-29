import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";

/** What a screen may show of a message, fetched live by id and held in memory only (ADR 0014): who sent it, never what it says. */
export const displayFieldsSchema = z.object({
  id: messageIdSchema,
  /** The sender's display name, else its domain. */
  sender: z.string(),
  /** The sender's registrable domain, empty when the address has none: what lists group by (ADR 0014 addendum). */
  domain: z.string(),
});
export type DisplayFields = z.infer<typeof displayFieldsSchema>;

/** Provider-neutral live read of display fields by id; adapters batch the provider calls. */
export interface DisplayFieldsReader<E extends Error = Error> {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly DisplayFields[], E>;
}
