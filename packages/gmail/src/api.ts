import { messageIdSchema } from "@pochimail/kernel/schemas";
import { z } from "zod";

/** What each call costs against the account's request quota. */
export const GMAIL_QUOTA_UNITS = {
  messagesGet: 20,
  messagesGetFull: 60,
  messagesList: 5,
  historyList: 2,
  messagesBatchModify: 50,
} as const;

export const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

export const EXTRA_QUOTA_UNITS = {
  profile: 1,
  trash: 20,
  untrash: 5,
  labels: 1,
  labelsCreate: 5,
  attachment: 20,
} as const;

const reasonSchema = z.object({ reason: z.string() });
export const errorSchema = z.object({
  error: z.object({
    errors: z.array(reasonSchema).default([]),
    details: z.array(z.object({ reason: z.string().optional() })).default([]),
  }),
});

export const profileSchema = z.object({ historyId: z.string() });

export const messageListSchema = z.object({
  messages: z.array(z.object({ id: z.string(), threadId: z.string() })).default([]),
  nextPageToken: z.string().optional(),
});

const headerSchema = z.object({ name: z.string(), value: z.string() });

const attachmentPartSchema = z.object({
  filename: z.string().default(""),
});

export const metadataSchema = z.object({
  id: z.string(),
  threadId: z.string(),
  labelIds: z.array(z.string()).default([]),
  sizeEstimate: z.number().optional(),
  internalDate: z.string(),
  payload: z
    .object({
      mimeType: z.string().default(""),
      filename: z.string().default(""),
      headers: z.array(headerSchema).default([]),
      parts: z.array(attachmentPartSchema).default([]),
    })
    .default({ mimeType: "", filename: "", headers: [], parts: [] }),
});
export type GmailMetadata = z.infer<typeof metadataSchema>;

const changedSchema = z.object({ message: z.object({ id: z.string() }) });

export const historySchema = z.object({
  history: z
    .array(
      z.object({
        messagesAdded: z.array(changedSchema).default([]),
        labelsAdded: z.array(changedSchema).default([]),
        labelsRemoved: z.array(changedSchema).default([]),
        messagesDeleted: z.array(changedSchema).default([]),
      }),
    )
    .default([]),
  nextPageToken: z.string().optional(),
  historyId: z.string(),
});

export const labelsSchema = z.object({
  labels: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
});
export const createdLabelSchema = z.object({ id: z.string(), name: z.string() });

export const displaySchema = z.object({
  id: messageIdSchema,
  payload: z.object({ headers: z.array(headerSchema).default([]) }).default({ headers: [] }),
});

export interface GmailAttachmentPart {
  partId: string;
  mimeType: string;
  filename: string;
  headers: { name: string; value: string }[];
  body: { attachmentId?: string | undefined; size: number; data?: string | undefined };
  parts: GmailAttachmentPart[];
}
const filePartSchema: z.ZodType<GmailAttachmentPart> = z.lazy(() =>
  z.object({
    partId: z.string().default(""),
    mimeType: z.string().default(""),
    filename: z.string().default(""),
    headers: z.array(headerSchema).default([]),
    body: z
      .object({
        attachmentId: z.string().optional(),
        size: z.number().default(0),
        data: z.string().optional(),
      })
      .default({ size: 0 }),
    parts: z.array(filePartSchema).default([]),
  }),
);
export const attachmentMessageSchema = z.object({ id: z.string(), payload: filePartSchema });
export const attachmentDataSchema = z.object({ data: z.string() });
