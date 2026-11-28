import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Documents screen's reads (#272). Split from contract.ts to keep both files short. */
export const documentsQueries = {
  /**
   * One page of documents found in mail, newest first, over the given accounts (#272). Names and sizes are read from the
   * provider each time and travel to the screen in memory only (ADR 0014); `offline` is the provider being unreachable.
   */
  "documents.list": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.discriminatedUnion("status", [
      z.object({
        status: z.literal("ok"),
        items: z
          .array(
            z.object({
              id: z.string().min(1).max(500),
              accountId,
              name: z.string().max(1000),
              mimeType: z.string().max(200),
              sizeBytes: z.number().int().nonnegative(),
              saved: z.boolean(),
            }),
          )
          .max(500),
        /** Where the next page starts; null at the end. */
        nextOffset: z.number().int().nonnegative().nullable(),
        /** The folder saves go to, or null until one is chosen. */
        folder: z.string().nullable(),
      }),
      z.object({ status: z.literal("offline") }),
      z.object({ status: z.literal("failed") }),
    ]),
  },
} as const;

export const documentsMutations = {
  /** Main shows the folder dialog; the worker keeps the choice as the place saves go to. `folder: null`: the person cancelled. */
  "documents.chooseFolder": {
    input: z.undefined(),
    output: z.object({ folder: z.string().nullable() }),
  },
  /** Writes the chosen documents into the chosen folder; the same content is written once. */
  "documents.save": {
    input: z.object({
      items: z
        .array(z.object({ accountId, id: z.string().min(1).max(500) }))
        .min(1)
        .max(500),
    }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("done"), saved: count, alreadySaved: count, failed: count }),
      z.object({ status: z.literal("no-folder") }),
      z.object({ status: z.literal("failed") }),
    ]),
  },
} as const;
