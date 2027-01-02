import { z } from "zod";

export const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
export const GRAPH_BASE = `${GRAPH_ROOT}/me`;

// Immutable ids stay the same when a message moves between folders.
export const IMMUTABLE_IDS = 'IdType="ImmutableId"';

/** A folder's mail as ids and dates, newest first. Never filtered: Graph stops a filtered delta at 5,000. */
export const deltaUrl = (folder: string): string =>
  `${GRAPH_BASE}/mailFolders/${encodeURIComponent(folder)}/messages/delta?$select=id,receivedDateTime&$orderby=receivedDateTime+desc`;

export const meSchema = z.object({
  mail: z.string().nullish(),
  userPrincipalName: z.string(),
});

export const folderSchema = z.object({ id: z.string() });

export const folderListSchema = z.object({
  value: z.array(
    folderSchema.extend({
      childFolderCount: z.number().default(0),
      totalItemCount: z.number().default(0),
    }),
  ),
  "@odata.nextLink": z.string().optional(),
});

export const parentSchema = z.object({ parentFolderId: z.string() });

export const idPageSchema = z.object({
  value: z.array(z.object({ id: z.string() })),
  "@odata.nextLink": z.string().optional(),
});

const flagSchema = z.object({ flagStatus: z.string() }).nullish();

export const flagPageSchema = z.object({
  value: z.array(z.object({ id: z.string(), flag: flagSchema })),
  "@odata.nextLink": z.string().optional(),
});

export const deltaSchema = z.object({
  value: z.array(
    z.object({
      id: z.string(),
      /** Left out of a change that did not touch it. */
      receivedDateTime: z.string().optional(),
      "@removed": z.object({}).optional(),
    }),
  ),
  "@odata.nextLink": z.string().optional(),
  "@odata.deltaLink": z.string().optional(),
});

const recipientSchema = z.object({
  emailAddress: z.object({ name: z.string().nullish(), address: z.string().nullish() }).nullish(),
});

export const messageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  receivedDateTime: z.string(),
  parentFolderId: z.string().optional(),
  isRead: z.boolean(),
  flag: flagSchema,
  hasAttachments: z.boolean().optional(),
  subject: z.string().nullish(),
  from: recipientSchema.nullish(),
  toRecipients: z.array(recipientSchema).default([]),
  internetMessageHeaders: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
  /** Only the size is asked for, so it is the only one there is. */
  singleValueExtendedProperties: z.array(z.object({ value: z.string() })).optional(),
});
export type GraphMessage = z.infer<typeof messageSchema>;

export const senderSchema = messageSchema.pick({ id: true, from: true });

const attachmentSchema = z.object({
  "@odata.type": z.string(),
  id: z.string(),
  name: z.string().nullish(),
  contentType: z.string().nullish(),
  size: z.number().int().nonnegative(),
  isInline: z.boolean().default(false),
});
export type GraphAttachment = z.infer<typeof attachmentSchema>;

export const attachmentListSchema = z.object({
  value: z.array(attachmentSchema),
  "@odata.nextLink": z.string().optional(),
});

export const attachmentContentSchema = z.object({ contentBytes: z.string() });

export const errorSchema = z.object({ error: z.object({ code: z.string() }) });

export const batchSchema = z.object({
  responses: z.array(
    z.object({
      id: z.string(),
      status: z.number(),
      headers: z.record(z.string(), z.string()).optional(),
      body: z.unknown().optional(),
    }),
  ),
});

export const categoriesSchema = z.object({ categories: z.array(z.string()) });

export const webLinkSchema = z.object({ webLink: z.string() });

export const headersSchema = messageSchema.pick({ internetMessageHeaders: true });
