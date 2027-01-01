import { z } from "zod";

const rpcErrorCodeSchema = z.enum([
  "OVERFLOW",
  "BAD_INPUT",
  "BAD_OUTPUT",
  "UNKNOWN_PROCEDURE",
  "NOT_IMPLEMENTED",
  "HANDLER_FAILED",
  "TIMEOUT",
  "CLOSED",
]);
export type RpcErrorCode = z.infer<typeof rpcErrorCodeSchema>;

export class RpcError extends Error {
  readonly code: RpcErrorCode;
  constructor(code: RpcErrorCode, message: string) {
    super(message);
    this.name = "RpcError";
    this.code = code;
  }
}

export const MAX_MESSAGE_CHARS = 1_000_000;
export const withinMessageLimit = (data: unknown): boolean => {
  try {
    return (JSON.stringify(data)?.length ?? 0) <= MAX_MESSAGE_CHARS;
  } catch {
    return false;
  }
};

const name = z.string().min(1).max(100);
const message = z.string().max(500);
const id = z.number().int().nonnegative();

// A socket carries JSON, which drops a key that is `undefined`.
export const clientMessageSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("call"), id, procedure: name, input: z.unknown().optional() }),
  z.object({ kind: z.literal("subscribe"), id, topic: name, input: z.unknown().optional() }),
  z.object({ kind: z.literal("unsubscribe"), id }),
  z.object({ kind: z.literal("ack") }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

export const serverMessageSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("result"), id, output: z.unknown().optional() }),
  z.object({
    kind: z.literal("failure"),
    id,
    error: z.object({ code: rpcErrorCodeSchema, message }),
  }),
  z.object({
    kind: z.literal("batch"),
    events: z.array(z.object({ sub: id, data: z.unknown() })),
  }),
  z.object({
    kind: z.literal("subscription-error"),
    sub: id,
    error: z.object({ code: rpcErrorCodeSchema, message }),
  }),
]);
export type ServerMessage = z.infer<typeof serverMessageSchema>;
