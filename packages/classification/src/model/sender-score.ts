import { z } from "zod";
import { confidenceSchema } from "./scores.ts";

/**
 * What the local signals say about one sender, as plain data. The sender is its keyed hash, never
 * a name or an address (ADR 0014).
 */
export interface SenderStats {
  readonly senderHash: string;
  readonly messages: number;
  readonly opened: number;
  /** When the oldest stored email of the sender arrived. */
  readonly firstSeenAt: string;
  /** Times the user overrode an automatic decision to keep this sender's mail. */
  readonly corrections: number;
  /** The user marked the sender Keep (ADR 0013). */
  readonly kept: boolean;
}

export const senderScoreSchema = z.object({
  senderHash: z.string().min(1),
  /** 0 is a sender the user reads, 1 a sender the user never touches. */
  score: confidenceSchema,
  /** Plain explanations built from counts only, never from mail content. */
  reasons: z.array(z.string().min(1)),
});
export type SenderScore = z.infer<typeof senderScoreSchema>;
