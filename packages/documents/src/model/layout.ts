import { z } from "zod";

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
