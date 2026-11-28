import { z } from "zod";

/** Pieces of the contract that more than one of its files uses. */
export const accountId = z.string().min(1).max(200);
export const count = z.number().int().nonnegative();
