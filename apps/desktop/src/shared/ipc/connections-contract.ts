import { accountEventKindSchema } from "@pochimail/mailbox/policies/account-event";
import { CONNECTION_KINDS, CONNECTION_MARKS } from "@pochimail/mailbox/policies/connections";
import { CONNECTION_HISTORY_MAX } from "@pochimail/mailbox/use-cases/get-connection-history";
import { CONNECTION_PAGE_SIZE } from "@pochimail/mailbox/use-cases/list-connections";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

const domain = z.string().min(1).max(255);
const mark = z.enum(CONNECTION_MARKS).nullable();
const marksBefore = z.array(z.object({ accountId, mark })).max(100);
const proof = z.object({
  kind: accountEventKindSchema,
  accountId,
  messageId: z.string().min(1).max(200),
  receivedAt: z.iso.datetime(),
});

export const CONNECTION_COUNTS_MAX = 20_000;

export const connectionsQueries = {
  "connections.list": {
    input: z.object({
      accountId: accountId.optional(),
      kind: z.enum(CONNECTION_KINDS),
      closed: z.boolean(),
      mark: z.enum(["change", "close"]).optional(),
      search: z.string().max(100).optional(),
      /** Companies with newsletters never opened, as `connections.counts` found them. */
      unopened: z.array(domain).max(CONNECTION_COUNTS_MAX).optional(),
      offset: count,
    }),
    output: z.object({
      counts: z.record(z.enum(CONNECTION_KINDS), count),
      closed: count,
      more: z.boolean(),
      marked: z.object({ change: count, close: count }),
      connections: z
        .array(
          z.object({
            domain,
            closed: z.boolean(),
            shelf: z.string().regex(/^(unread|quiet|recent|closed|\d{4})$/),
            mark,
            proof,
          }),
        )
        .max(CONNECTION_PAGE_SIZE),
    }),
  },
  "connections.counts": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      companies: z
        .array(z.object({ domain, newsletters: count, documents: count }))
        .max(CONNECTION_COUNTS_MAX),
    }),
  },
  "connections.history": {
    input: z.object({ accountId: accountId.optional(), domain }),
    output: z.object({
      proofs: z.array(proof).max(CONNECTION_HISTORY_MAX),
      summary: z.object({
        emails: count,
        opened: count,
        lastReceivedAt: z.iso.datetime().nullable(),
        documents: count,
        unopenedNewsletters: count,
      }),
    }),
  },
} as const;

export const connectionsMutations = {
  "connections.mark": {
    input: z.object({ accountId: accountId.optional(), domain, mark }),
    output: z.object({ was: marksBefore }),
  },
  "connections.restoreMarks": {
    input: z.object({ domain, was: marksBefore }),
    output: z.object({}),
  },
  "connections.dismiss": {
    input: z.object({ accountId: accountId.optional(), domain }),
    output: z.object({ accountIds: z.array(accountId).max(100) }),
  },
  "connections.restore": {
    input: z.object({ domain, accountIds: z.array(accountId).max(100) }),
    output: z.object({}),
  },
} as const;
