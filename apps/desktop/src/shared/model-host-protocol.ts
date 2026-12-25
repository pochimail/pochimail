import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { classifiableMessageSchema } from "@pochimail/classification/model/message-facts";
import { z } from "zod";
import { modelId } from "./models-status.ts";

const id = z.number().int().nonnegative();
const MAX_SCHEMA_CHARS = 20_000;
const jsonSchema = z.record(z.string(), z.unknown()).refine((schema) => {
  try {
    return JSON.stringify(schema).length <= MAX_SCHEMA_CHARS;
  } catch {
    return false;
  }
});

export const hostRequestSchema = z.discriminatedUnion("method", [
  z.object({
    id,
    method: z.literal("classify"),
    messages: z.array(classifiableMessageSchema).max(500),
  }),
  z.object({
    id,
    method: z.literal("complete"),
    prompt: z.string().max(100_000),
    system: z.string().max(100_000).optional(),
    maxTokens: z.number().int().positive().optional(),
  }),
  z.object({
    id,
    method: z.literal("completeJson"),
    prompt: z.string().max(100_000),
    system: z.string().max(100_000).optional(),
    maxTokens: z.number().int().positive().optional(),
    jsonSchema,
  }),
  z.object({ id, method: z.literal("embed"), texts: z.array(z.string().max(100_000)).max(500) }),
  z.object({ id, method: z.literal("cancel") }),
  z.object({ id, method: z.literal("models-status") }),
  z.object({ id, method: z.literal("models-start"), choice: modelId.optional() }),
  z.object({ id, method: z.literal("models-retry") }),
  z.object({ id, method: z.literal("models-select"), modelId: modelId.nullable() }),
  z.object({ id, method: z.literal("models-verify") }),
  z.object({ id, method: z.literal("models-delete"), modelId }),
  z.object({ id, method: z.literal("clear-cache") }),
]);
export type HostRequest = z.infer<typeof hostRequestSchema>;

export const classificationsSchema = z.array(
  z.object({
    messageId: z.string().min(1),
    category: z.enum(EMAIL_TYPES),
    confidence: z.number().min(0).max(1),
    reasons: z.array(z.string()),
    modelVersion: z.string().optional(),
    templateHash: z.string().optional(),
    embeddingRef: z.string().optional(),
  }),
);
export const completionSchema = z.string();
export const embeddingsSchema = z.array(z.array(z.number()));

export const hostResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    id,
    ok: z.literal(true),
    result: z.unknown(),
  }),
  z.object({
    id,
    ok: z.literal(false),
    error: z.enum(["unavailable", "cancelled", "invalid_output"]),
  }),
]);
export type HostResponse = z.infer<typeof hostResponseSchema>;

export const hostProgressSchema = z.object({ id, progress: z.literal(true) });

export const hostControlSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("port") }),
  z.object({ type: z.literal("ping"), n: id }),
]);
export const hostPongSchema = z.object({ type: z.literal("pong"), n: id });
