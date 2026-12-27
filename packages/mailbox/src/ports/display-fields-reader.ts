import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";

export const displayFieldsSchema = z.object({
  id: messageIdSchema,
  sender: z.string(),
  domain: z.string(),
  accountMail: z.boolean(),
});
export type DisplayFields = z.infer<typeof displayFieldsSchema>;

export interface DisplayFieldsReader<E extends Error = Error> {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly DisplayFields[], E>;
}
