import { DOCUMENT_PAGE_SIZE } from "@pochimail/documents/use-cases/list-documents";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Documents screen's reads (#272). Split from contract.ts to keep both files short. */
export const documentsQueries = {
  /**
   * One page of the senders whose mail carries documents, newest first, over the given accounts (#272), read from the
   * store alone so it answers at once. `messageId` is the sender's newest email with a document, the one a name is
   * read from (`review.senderNames`). Counts and dates only: no file name leaves the provider (ADR 0014).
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
              accountId,
              senderKey: z.string().max(300),
              domain: z.string().max(255).nullable(),
              messageId: z.string().min(1).max(200),
              emails: count,
              lastAt: z.string().max(40),
              /** Every one of the sender's documents has been saved. */
              saved: z.boolean(),
            }),
          )
          .max(DOCUMENT_PAGE_SIZE),
        /** Where the next page starts; null at the end. */
        nextOffset: z.number().int().nonnegative().nullable(),
        /** The folder saves go to, or null until one is chosen. */
        folder: z.string().nullable(),
      }),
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
  /** Writes every document of the chosen senders into the chosen folder; the same content is written once. */
  "documents.save": {
    input: z.object({
      senders: z
        .array(z.object({ accountId, senderKey: z.string().max(300) }))
        .min(1)
        .max(DOCUMENT_PAGE_SIZE),
    }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("done"), saved: count, alreadySaved: count, failed: count }),
      z.object({ status: z.literal("no-folder") }),
      z.object({ status: z.literal("failed") }),
    ]),
  },
} as const;
