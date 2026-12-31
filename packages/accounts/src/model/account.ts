import {
  accountIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";

/** The id of the registration that serves the account; the app rejects one it does not know. */
export const providerIdSchema = z.string().min(1);

export const accountSchema = z.object({
  schemaVersion,
  id: accountIdSchema,
  workspaceId: workspaceIdSchema,
  provider: providerIdSchema,
  address: z.email(),
  connectedAt: timestampSchema,
  grantedScopes: z.array(z.string()).default([]),
});
export type Account = z.infer<typeof accountSchema>;
