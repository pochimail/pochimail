import { SERVICE_LEVELS } from "@pochimail/cleanup/policies/service-level";
import { SERVICE_SAMPLES_MAX } from "@pochimail/cleanup/use-cases/get-service-overview";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

export const servicesQueries = {
  "services.overview": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      groups: z
        .array(
          z.object({
            level: z.enum(SERVICE_LEVELS),
            count,
            samples: z
              .array(
                z.object({
                  domain: z.string().min(1).max(255),
                  accountId,
                  messageId: z.string().min(1).max(200),
                }),
              )
              .max(SERVICE_SAMPLES_MAX),
          }),
        )
        .max(SERVICE_LEVELS.length),
    }),
  },
} as const;
