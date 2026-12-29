import { SERVICE_LEVELS } from "@pochimail/cleanup/policies/service-level";
import { SERVICE_STATUSES } from "@pochimail/cleanup/ports/service-choice-repository";
import { SERVICE_SAMPLES_MAX } from "@pochimail/cleanup/use-cases/get-service-overview";
import { SERVICE_FILTERS, SERVICE_PAGE_SIZE } from "@pochimail/cleanup/use-cases/list-services";
import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

// One email of the service, to read its name live.
const service = {
  domain: z.string().min(1).max(255),
  accountId,
  messageId: z.string().min(1).max(200),
};

export const servicesQueries = {
  "services.overview": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      groups: z
        .array(
          z.object({
            level: z.enum(SERVICE_LEVELS),
            count,
            samples: z.array(z.object(service)).max(SERVICE_SAMPLES_MAX),
          }),
        )
        .max(SERVICE_LEVELS.length),
    }),
  },
  "services.list": {
    input: z.object({
      accountId: accountId.optional(),
      level: z.enum(SERVICE_LEVELS),
      show: z.enum(SERVICE_FILTERS),
      offset: count,
    }),
    output: z.object({
      total: count,
      services: z
        .array(
          z.object({
            ...service,
            emails: count,
            opened: count,
            documents: z.partialRecord(z.enum(DOCUMENT_KINDS), count),
            years: z.record(z.string().regex(/^\d{4}$/), count),
            months: z.record(z.string().regex(/^(0[1-9]|1[0-2])$/), count),
            firstReceivedAt: z.iso.datetime(),
            lastReceivedAt: z.iso.datetime(),
            onceAYear: z.boolean(),
            moved: z.boolean(),
            pinned: z.boolean(),
            status: z.enum(SERVICE_STATUSES).nullable(),
          }),
        )
        .max(SERVICE_PAGE_SIZE),
    }),
  },
} as const;

// A field left out stays as it is.
const change = {
  level: z.enum(SERVICE_LEVELS).nullable().optional(),
  pinned: z.boolean().optional(),
  status: z.enum(SERVICE_STATUSES).nullable().optional(),
};
const changes = z.array(z.object({ accountId, ...change })).max(100);

export const servicesMutations = {
  "services.choose": {
    input: z.object({ accountId: accountId.optional(), domain: service.domain, ...change }),
    output: z.object({ was: changes }),
  },
  "services.restore": {
    input: z.object({ domain: service.domain, was: changes }),
    output: z.object({}),
  },
} as const;
