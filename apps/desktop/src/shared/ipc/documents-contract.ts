import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import { documentFoldersSchema } from "@pochimail/documents/model/folders";
import { OTHER_TYPES, type OtherType } from "@pochimail/documents/ports/attachment-catalog";
import { FILE_PAGE_SIZE } from "@pochimail/documents/use-cases/list-document-files";
import { ISSUER_PAGE_SIZE } from "@pochimail/documents/use-cases/list-document-issuers";
import { DUPLICATE_PAGE_SIZE } from "@pochimail/documents/use-cases/list-duplicates";
import { PREVIEW_MAX_BYTES } from "@pochimail/documents/use-cases/read-saved-document";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Documents screen's reads. Split from contract.ts to keep both files short. */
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

const kind = z.enum(DOCUMENT_KINDS);
/** Where the next go of a save starts: ids and a date, never a name. */
const saveCursor = z.object({
  receivedAt: z.string().max(40),
  accountId,
  messageId: z.string().min(1).max(200),
  partId: z.string().min(1).max(200),
});
const year = z.string().regex(/^\d{4}$/);
/** When a hide was made: an ISO date and time. */
const hideTime = z.string().datetime();
/** An encoded preview must fit the message limit (protocol.ts): base64 is four characters per three bytes. */
const PREVIEW_MAX_CHARS = Math.ceil(PREVIEW_MAX_BYTES / 3) * 4;

export const documentsQueries = {
  /**
   * One page of stored attachments: kind, sender domain, date, size and the live name, with versions stacked into
   * one row and duplicates counted. `kind` shows one kind; `nextOffset` continues the same query.
   */
  "documents.files": {
    input: z.object({
      ...documentFilter,
      kind: kind.optional(),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.object({
      files: z
        .array(
          z.object({
            id: z.string().min(1).max(400),
            accountId,
            kind,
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
  /**
   * The six kinds with how many documents each holds and how many are saved, the folder each is saved to and how
   * many emails with a document are still to be read (their documents are not counted yet). From the store alone.
   */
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
      /** The folder of every kind without one of its own; null until one is chosen. */
      fallback: z.string().max(1000).nullable(),
      /** The rules as the person set them: what `settings.update` changes. */
      folders: documentFoldersSchema,
      unread: count,
    }),
  },
  /**
   * The issuers (sender domains) of one kind in one year, newest first, with their twelve months. Without `year`
   * the newest year with documents is answered, and `years` lists them all. `domain` is empty when not known yet;
   * `newest` is the message a display name is read from (`review.senderNames`).
   */
  "documents.issuers": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      kind,
      year: year.optional(),
      offset: z.number().int().nonnegative().optional(),
    }),
    output: z.object({
      years: z.array(z.object({ year, count })).max(200),
      year: year.nullable(),
      issuers: z
        .array(
          z.object({
            domain: z.string().max(255),
            count,
            saved: count,
            /** The size of these documents together, in bytes. */
            bytes: z.number().int().nonnegative(),
            months: z.array(z.object({ count, saved: count })).length(12),
            newest: z.object({ accountId, messageId: z.string().min(1).max(200) }),
            /** The newest picture of this issuer saved on this device, to ask `documents.preview` for. */
            preview: z.object({ accountId, id: z.string().min(1).max(400) }).nullable(),
          }),
        )
        .max(ISSUER_PAGE_SIZE),
      nextOffset: z.number().int().nonnegative().nullable(),
    }),
  },
  /** The bytes of a picture saved on this device, to draw it. `none`: nothing to show, a PDF included (ADR 0022). */
  "documents.preview": {
    input: z.object({ accountId, id: z.string().min(1).max(400) }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("ok"), base64: z.string().max(PREVIEW_MAX_CHARS) }),
      z.object({ status: z.literal("none") }),
    ]),
  },
  /** Contents stored more than once (same SHA-256), the biggest first. */
  /** The documents of kind Other by type, small pictures apart, and the hides Show them again can undo. */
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
      /** The newest hide: when it was, and how many it still hides. */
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
  /**
   * Reads the attachment metadata of one account's mail already stored, one bounded batch per call; call again
   * while `more`. Only the MIME type, size, extension and the kind told from the name are kept.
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
  /** Main shows the folder dialog and the worker keeps the folder chosen there for the kind (null: the default folder). Cancelling keeps what was there. */
  /** Hides the small pictures of kind Other, after the person confirmed: never the mailbox or a saved file. */
  "documents.hideSmallPictures": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.object({ at: hideTime, count }),
  },
  /** Shows again exactly the pictures the hide made at `at` hid. */
  "documents.showHidden": {
    input: z.object({ accountIds: z.array(accountId).max(100), at: hideTime }),
    output: z.object({ count }),
  },
  "documents.chooseFolder": {
    input: z.object({ kind: kind.nullable() }),
    output: z.undefined(),
  },
  /**
   * Saves the documents that are not saved yet and match (nothing named: all of them), each into the folder of its
   * kind, one go per call: call again with `after: next` until `next` is null, so each document is tried once. The
   * same content is written once; `busy` while another save runs.
   */
  "documents.save": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      kind: kind.optional(),
      domain: documentFilter.domain,
      datePrefix: documentFilter.datePrefix,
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
