import { z } from "zod";
import { folderPathSchema } from "./os-calls.ts";

export const osScopeSchema = z.object({
  type: z.literal("os-scope"),
  folders: z.array(folderPathSchema).max(16),
});
export type OsScopeMessage = z.infer<typeof osScopeSchema>;
