import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import { documentFoldersSchema } from "@pochimail/documents/model/folders";
import { OTHER_TYPES, type OtherType } from "@pochimail/documents/ports/attachment-catalog";
import { FILE_PAGE_SIZE } from "@pochimail/documents/use-cases/list-document-files";
import { DUPLICATE_PAGE_SIZE } from "@pochimail/documents/use-cases/list-duplicates";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

const kind = z.enum(DOCUMENT_KINDS);
const saveCursor = z.object({
  receivedAt: z.string().max(40),
  accountId,
  messageId: z.string().min(1).max(200),
  partId: z.string().min(1).max(200),
});
const hideTime = z.string().datetime();

export const documentsQueries = {
  "documents.files": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      kind: kind.optional(),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.object({
      files: z
        .array(
          z.object({
            id: z.string().min(1).max(400),
            accountId,
            domain: z.string().max(255).nullable(),
            receivedAt: z.string().max(40),
            saved: z.boolean(),
            path: z.string().max(4096).nullable(),
          }),
        )
        .max(FILE_PAGE_SIZE),
      nextOffset: z.number().int().nonnegative().nullable(),
    }),
  },
  "documents.kinds": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.object({
      kinds: z
        .array(
          z.object({
            kind,
            count,
            saved: count,
            destination: z.object({ folder: z.string().max(1000), own: z.boolean() }).nullable(),
          }),
        )
        .max(DOCUMENT_KINDS.length),
      fallback: z.string().max(1000).nullable(),
      folders: documentFoldersSchema,
      unread: count,
      unreachable: z.object({ folder: z.string().max(1000), kind: kind.nullable() }).nullable(),
    }),
  },
  "documents.otherTypes": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.object({
      counts: z.object(
        Object.fromEntries(OTHER_TYPES.map((type) => [type, count])) as Record<
          OtherType,
          typeof count
        >,
      ),
      hidden: count,
      lastHide: z.object({ at: hideTime, count }).nullable(),
    }),
  },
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
        .max(DUPLICATE_PAGE_SIZE),
    }),
  },
} as const;

export const documentsMutations = {
  "documents.index": {
    input: z.object({ accountId }),
    output: z.object({ indexed: count, more: z.boolean() }),
  },
  "documents.hideSmallPictures": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.object({ at: hideTime, count }),
  },
  "documents.showHidden": {
    input: z.object({ accountIds: z.array(accountId).max(100), at: hideTime }),
    output: z.object({ count }),
  },
  "documents.chooseFolder": {
    input: z.object({ kind: kind.nullable() }),
    output: z.undefined(),
  },
  "documents.save": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      fileId: z.string().min(1).max(400).optional(),
      after: saveCursor.optional(),
    }),
    output: z.discriminatedUnion("status", [
      z.object({
        status: z.literal("done"),
        saved: count,
        alreadySaved: count,
        failed: count,
        next: saveCursor.nullable(),
      }),
      z.object({ status: z.literal("no-folder") }),
      z.object({ status: z.literal("busy") }),
      z.object({ status: z.literal("failed") }),
    ]),
  },
} as const;
