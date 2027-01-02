import { READ_DEPTHS } from "@pochimail/mailbox/policies/read-depth";
import { z } from "zod";
import { accountId, count, jobId } from "./schema-parts.ts";

const since = z.iso.datetime().nullable();

export const readingQueries = {
  "reading.accounts": {
    input: z.undefined(),
    output: z
      .array(
        z.object({
          accountId,
          /** Waiting: the user has not said how far back to read. */
          state: z.enum(["waiting", "reading", "read"]),
          since,
          /** From the pace of the read under way; null while that cannot be measured. */
          minutesLeft: count.nullable(),
        }),
      )
      .max(100),
  },
  "reading.count": {
    input: z.object({ accountId }),
    output: z.object({
      status: z.enum(["counting", "counted", "unavailable"]),
      /** How far back the account is read already; null before its first read. */
      read: z.object({ since }).nullable(),
      /** One for each of `READ_DEPTHS`, in order. A figure that is not certain is null. */
      depths: z
        .array(z.object({ since, count: count.nullable(), minutes: count.nullable() }))
        .length(READ_DEPTHS.length),
    }),
  },
} as const;

export const readingMutations = {
  "scan.start": {
    input: z.object({ accountId }),
    output: z.object({ jobId }),
  },
  "scan.pause": {
    input: z.object({ jobId }),
    output: z.undefined(),
  },
  "scan.resume": {
    input: z.object({ jobId }),
    output: z.undefined(),
  },
  "reading.start": {
    input: z.object({ accountId, depth: z.literal([...READ_DEPTHS]) }),
    output: z.undefined(),
  },
} as const;
