import { z } from "zod";
import { AccountId, MessageId, ThreadId, TopicId, WorkspaceId } from "./ids.ts";
import type { Result } from "./result.ts";

export const SCHEMA_VERSION = 1;
export const schemaVersion = z.literal(SCHEMA_VERSION);

export function brandedId<T extends string>(make: (raw: unknown) => Result<T, Error>) {
  return z.string().transform((raw, ctx): T => {
    const result = make(raw);
    if (result.ok) return result.value;
    ctx.addIssue({ code: "custom", message: result.error.message });
    return z.NEVER;
  });
}

export const workspaceIdSchema = brandedId(WorkspaceId);
export const accountIdSchema = brandedId(AccountId);
export const messageIdSchema = brandedId(MessageId);
export const threadIdSchema = brandedId(ThreadId);
export const topicIdSchema = brandedId(TopicId);

export const timestampSchema = z.iso.datetime();

const LOCAL_PART = "[\\p{L}\\p{M}\\p{N}!#$%&'*+/=?^_`{|}~.-]+";
const DOMAIN_LABEL = "[\\p{L}\\p{N}_](?:[\\p{L}\\p{M}\\p{N}_-]*[\\p{L}\\p{M}\\p{N}_])?";

export const emailAddressSchema = z
  .string()
  .max(320)
  .regex(new RegExp(`^${LOCAL_PART}@(?=.{3,253}$)(?:${DOMAIN_LABEL}\\.)+${DOMAIN_LABEL}$`, "u"));
