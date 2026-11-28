import { CLEANABLE_LABELS } from "@pochimail/cleanup/policies/labels";
import { z } from "zod";

/** Pieces of the contract that more than one of its files uses. */
export const accountId = z.string().min(1).max(200);
export const count = z.number().int().nonnegative();

/** The cleanable types, shared by the Overview and Review figures; counts only (ADR 0014). */
export const cleanableSchema = z
  .array(
    z.object({
      category: z.enum(CLEANABLE_LABELS),
      count,
    }),
  )
  .max(CLEANABLE_LABELS.length);
