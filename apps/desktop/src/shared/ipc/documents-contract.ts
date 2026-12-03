import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import { GROUPINGS } from "@pochimail/documents/ports/attachment-catalog";
import { FILE_PAGE_SIZE } from "@pochimail/documents/use-cases/list-document-files";
import { GROUP_PAGE_SIZE } from "@pochimail/documents/use-cases/list-document-groups";
import { DOCUMENT_PAGE_SIZE } from "@pochimail/documents/use-cases/list-documents";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Documents screen's reads (#272). Split from contract.ts to keep both files short. */
const documentFilter = {
  accountIds: z.array(accountId).max(100),
  /** The sender's registrable domain; empty for senders whose domain is not known yet. */
  domain: z.string().max(255).optional(),
  /** `2026` or `2026-03`. */
  datePrefix: z
    .string()
    .regex(/^\d{4}(-\d{2})?$/)
    .optional(),
};

export const documentsQueries = {
  /**
   * One page of stored attachments (#365): kind, sender domain, date, size and the live name, with versions stacked
   * into one row and duplicates counted. `kind` shows one kind (an invoice is told by its name, read live and
   * never stored); `nextOffset` continues the same query.
   */
  "documents.files": {
    input: z.object({
      ...documentFilter,
      kind: z.enum(DOCUMENT_KINDS).optional(),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.object({
      files: z
        .array(
          z.object({
            id: z.string().min(1).max(400),
            accountId,
            kind: z.enum(DOCUMENT_KINDS),
            domain: z.string().max(255).nullable(),
            receivedAt: z.string().max(40),
            sizeBytes: z.number().int().nonnegative(),
            mimeType: z.string().max(255),
            extension: z.string().max(16),
            /** The provider's file name: null without a connection. */
            name: z.string().max(1000).nullable(),
            /** The ids of this file and its other versions, newest first. */
            versions: z.array(z.string().max(400)).max(FILE_PAGE_SIZE * 12),
            /** Other stored files with the same content. */
            duplicates: count,
          }),
        )
        .max(FILE_PAGE_SIZE * 12),
      nextOffset: z.number().int().nonnegative().nullable(),
    }),
  },
  /** Counts by kind, sender domain or date (year or month), from the store alone, one page at a time. */
  "documents.groups": {
    input: z.object({
      ...documentFilter,
      by: z.enum(GROUPINGS),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.object({
      groups: z
        .array(
          z.object({
            key: z.string().max(255),
            count,
            sizeBytes: z.number().int().nonnegative(),
            latestAt: z.string().max(40),
          }),
        )
        .max(GROUP_PAGE_SIZE),
      /** Where the next page starts, or null at the end. */
      nextOffset: z.number().int().nonnegative().nullable(),
    }),
  },
  /** Contents stored more than once (same SHA-256), the biggest first. */
  "documents.duplicates": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.object({
      duplicates: z
        .array(
          z.object({
            sha256: z.string().length(64),
            count,
            sizeBytes: z.number().int().nonnegative(),
          }),
        )
        .max(DOCUMENT_PAGE_SIZE),
    }),
  },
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
  /**
   * Reads the attachment metadata of one account's mail already stored (#365), one bounded batch per call; call again
   * while `more`. Only the MIME type, size and extension are kept.
   */
  "documents.index": {
    input: z.object({ accountId }),
    output: z.object({ indexed: count, more: z.boolean() }),
  },
  /** Moves the files Pochimail saved into the folder structure; the move is one Activity entry that Undo reverses. */
  "documents.tidy": {
    input: z.undefined(),
    output: z.discriminatedUnion("status", [
      /** `logged: false`: the files moved but Activity did not get the entry, so Undo cannot reverse it. */
      z.object({ status: z.literal("done"), moved: count, logged: z.boolean() }),
      z.object({ status: z.literal("no-folder") }),
      z.object({ status: z.literal("failed") }),
    ]),
  },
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
