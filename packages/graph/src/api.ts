import { z } from "zod";

export const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
export const GRAPH_BASE = `${GRAPH_ROOT}/me`;

export const meSchema = z.object({
  mail: z.string().nullish(),
  userPrincipalName: z.string(),
});

export const folderSchema = z.object({ id: z.string() });

export const folderListSchema = z.object({
  value: z.array(folderSchema.extend({ childFolderCount: z.number().default(0) })),
  "@odata.nextLink": z.string().optional(),
});

export const deltaSchema = z.object({
  value: z.array(z.object({ id: z.string(), "@removed": z.object({}).optional() })),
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
  isRead: z.boolean(),
  from: recipientSchema.nullish(),
  toRecipients: z.array(recipientSchema).default([]),
  internetMessageHeaders: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
});
export type GraphMessage = z.infer<typeof messageSchema>;

export const senderSchema = messageSchema.pick({ id: true, from: true });

export const bodySchema = z.object({ body: z.object({ content: z.string() }) });

export const errorSchema = z.object({ error: z.object({ code: z.string() }) });
