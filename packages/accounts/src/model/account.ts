import { PROVIDER_KINDS } from "@pochimail/kernel/provider-kind";
import {
  accountIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";

export const providerKindSchema = z.enum(PROVIDER_KINDS);

export const accountSchema = z.object({
  schemaVersion,
  id: accountIdSchema,
  workspaceId: workspaceIdSchema,
  provider: providerKindSchema,
  address: z.email(),
  connectedAt: timestampSchema,
  grantedScopes: z.array(z.string()).default([]),
});
export type Account = z.infer<typeof accountSchema>;
