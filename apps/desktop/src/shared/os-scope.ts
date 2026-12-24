import { z } from "zod";
import { gmailAccountSchema } from "./gmail-search.ts";
import { folderPathSchema } from "./os-calls.ts";

export const osScopeSchema = z.object({
  type: z.literal("os-scope"),
  folders: z.array(folderPathSchema).max(16),
  gmailAccounts: z.array(gmailAccountSchema).max(100),
});
export type OsScopeMessage = z.infer<typeof osScopeSchema>;
