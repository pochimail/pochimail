import { z } from "zod";
import { timestampSchema, workspaceIdSchema } from "./schemas.ts";

export function defineEvent<T extends string, P extends z.ZodType>(type: T, payload: P) {
  return z.object({
    id: z.string().min(1),
    type: z.literal(type),
    version: z.literal(1),
    workspaceId: workspaceIdSchema,
    occurredAt: timestampSchema,
    payload,
  });
}
