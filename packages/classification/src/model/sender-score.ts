import { z } from "zod";
import { confidenceSchema } from "./scores.ts";

export interface SenderStats {
  readonly senderHash: string;
  readonly messages: number;
  readonly opened: number;
  readonly firstSeenAt: string;
  readonly corrections: number;
  readonly kept: boolean;
}

export const senderScoreSchema = z.object({
  senderHash: z.string().min(1),
  score: confidenceSchema,
  reasons: z.array(z.string().min(1)),
});
export type SenderScore = z.infer<typeof senderScoreSchema>;
