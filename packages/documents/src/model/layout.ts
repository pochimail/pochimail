import { z } from "zod";

/** Which folder levels saved files go under, always in this order: account, kind, sender domain, year. */
export const documentLayoutSchema = z.object({
  perAccount: z.boolean(),
  byKind: z.boolean(),
  bySender: z.boolean(),
  byYear: z.boolean(),
});
export type DocumentLayout = z.infer<typeof documentLayoutSchema>;

export const DEFAULT_DOCUMENT_LAYOUT: DocumentLayout = {
  perAccount: false,
  byKind: true,
  bySender: true,
  byYear: true,
};
