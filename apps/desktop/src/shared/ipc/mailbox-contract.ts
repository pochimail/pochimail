import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** Counts of the mailbox for the sidebar. Split from contract.ts to keep both files short. */
export const mailboxQueries = {
  /** Email counts per type over the given accounts (the switcher's selection); counts only, never content. */
  "mailbox.types": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.record(emailTypeSchema, z.number().int().nonnegative()),
  },
  /** Emails of the given accounts with no type yet (the model was unavailable, or the scan has not reached them); a count only. */
  "mailbox.unclassified": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: count,
  },
  /** Emails per topic over the given accounts, for every topic (0 when empty); names and counts only, never content. */
  "mailbox.topics": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), count })).max(500),
  },
} as const;
