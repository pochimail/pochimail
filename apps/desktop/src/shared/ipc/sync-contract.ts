import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

const syncResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("completed"), stored: count, restarted: z.boolean() }),
  z.object({ status: z.literal("first-scan") }),
  z.object({ status: z.literal("paused") }),
  z.object({ status: z.literal("rate-limited"), resumeAt: count }),
  z.object({ status: z.literal("needs-reauth") }),
  z.object({ status: z.literal("offline") }),
  z.object({ status: z.literal("failed") }),
]);

export const syncQueries = {
  "sync.status": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z
      .array(
        z.object({
          accountId,
          running: z.boolean(),
          flagsUnread: z.boolean(),
          last: z.object({ result: syncResultSchema, at: count }).nullable(),
        }),
      )
      .max(100),
  },
} as const;

export const syncMutations = {
  "sync.now": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      results: z.array(z.object({ accountId, result: syncResultSchema })).max(100),
    }),
  },
} as const;

export const syncChangedEvent = z.object({
  type: z.literal("SyncChanged"),
  accountId,
  running: z.boolean(),
  result: syncResultSchema.optional(),
});
