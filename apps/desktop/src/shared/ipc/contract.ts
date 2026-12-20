import { AUTONOMY_LEVELS } from "@pochimail/actions/policies/autonomy";
import { digestFiguresSchema } from "@pochimail/cleanup/model/digest";
import { documentFoldersSchema } from "@pochimail/documents/model/folders";
import { documentLayoutSchema } from "@pochimail/documents/model/layout";
import { z } from "zod";
import { DEVICE_NAMES } from "#shared/platform-port.ts";
import {
  CAPABILITIES,
  MOTIONS,
  SETTINGS_LOCALES,
  THEMES,
  TIDY_CADENCES,
} from "#shared/settings.ts";
import { cleanupMutations, cleanupQueries } from "./cleanup-contract.ts";
import { documentsMutations, documentsQueries } from "./documents-contract.ts";
import { mailboxQueries } from "./mailbox-contract.ts";
import { modelsEvents, modelsMutations, modelsQueries } from "./models-procedures.ts";
import { cleanableSchema, overviewQueries } from "./overview-contract.ts";
import { reviewMutations, reviewQueries } from "./review-contract.ts";
import { accountId, count } from "./schema-parts.ts";
import { syncChangedEvent, syncMutations, syncQueries } from "./sync-contract.ts";

const jobId = z.string().min(1).max(200);
const actionId = z.string().min(1).max(200);
const autonomySchema = z.enum(AUTONOMY_LEVELS);
const themeSchema = z.enum(THEMES);
const motionSchema = z.enum(MOTIONS);
const localeSchema = z.enum(SETTINGS_LOCALES);
const tidyCadenceSchema = z.enum(TIDY_CADENCES);
const capabilitiesSchema = z.object(
  Object.fromEntries(CAPABILITIES.map((name) => [name, z.boolean()])) as Record<
    (typeof CAPABILITIES)[number],
    z.ZodBoolean
  >,
);

const queries = {
  ...mailboxQueries,
  ...reviewQueries,
  ...cleanupQueries,
  ...documentsQueries,
  ...overviewQueries,
  "accounts.list": {
    input: z.undefined(),
    output: z
      .array(
        z.object({
          id: accountId,
          provider: z.enum(["google", "microsoft"]),
          displayName: z.string().max(200),
        }),
      )
      .max(100),
  },
  "review.get": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      toReview: count,
      waiting: count,
      deadlines: count,
      important: count,
      cleanable: cleanableSchema,
      noAccount: z.boolean(),
    }),
  },
  "scan.status": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z
      .array(
        z.object({ accountId, jobId, status: z.enum(["running", "paused"]), processed: count }),
      )
      .max(100),
  },
  "digest.get": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({ ready: z.boolean(), itemCount: count }).extend(digestFiguresSchema.shape),
  },
  ...syncQueries,
  "settings.get": {
    input: z.undefined(),
    output: z.object({
      autonomy: autonomySchema,
      capabilities: capabilitiesSchema,
      notifications: z.boolean(),
      theme: themeSchema.optional(),
      motion: motionSchema.optional(),
      scenes: z.boolean().optional(),
      locale: localeSchema.nullable().optional(),
      tidyCadence: tidyCadenceSchema.optional(),
      summaryShown: z.boolean().optional(),
      documentLayout: documentLayoutSchema.nullable().optional(),
      documentFolders: documentFoldersSchema.optional(),
    }),
  },
  "app.state": {
    input: z.undefined(),
    output: z.object({
      status: z.enum(["starting", "ready", "locked"]),
      hasConnectedAccount: z.boolean(),
      needsReauth: z.array(z.object({ accountId, provider: z.string().max(50) })).max(100),
    }),
  },
  ...modelsQueries,
  "device.name": {
    input: z.undefined(),
    output: z.enum(DEVICE_NAMES),
  },
} as const;

export const CONNECT_FAILURES = [
  "not-configured",
  "no-address",
  "provider-failed",
  "storage-unavailable",
  "unknown",
] as const;

export const RECONNECT_FAILURES = [...CONNECT_FAILURES, "not-found", "wrong-account"] as const;
const REMOVE_FAILURES = ["not-found", "storage-unavailable", "unknown"] as const;

export const CONNECT_CALL_TIMEOUT_MS = 6 * 60_000;

const mutations = {
  ...cleanupMutations,
  ...reviewMutations,
  ...documentsMutations,
  "accounts.connect": {
    input: z.object({ provider: z.literal("google") }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("connected"), accountId }),
      z.object({ status: z.literal("already-connected"), accountId }),
      z.object({ status: z.literal("cancelled") }),
      z.object({ status: z.literal("failed"), reason: z.enum(CONNECT_FAILURES) }),
    ]),
  },
  "accounts.reconnect": {
    input: z.object({ accountId }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("reconnected") }),
      z.object({ status: z.literal("cancelled") }),
      z.object({ status: z.literal("failed"), reason: z.enum(RECONNECT_FAILURES) }),
    ]),
  },
  "accounts.remove": {
    input: z.object({ accountId }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("removed"), remoteRevoked: z.boolean() }),
      z.object({ status: z.literal("failed"), reason: z.enum(REMOVE_FAILURES) }),
    ]),
  },
  "accounts.cancelConnect": {
    input: z.undefined(),
    output: z.undefined(),
  },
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
  "scan.cancel": {
    input: z.object({ jobId }),
    output: z.undefined(),
  },
  ...syncMutations,
  ...modelsMutations,
  "settings.update": {
    input: z.object({
      autonomy: autonomySchema.optional(),
      capabilities: capabilitiesSchema.optional(),
      notifications: z.boolean().optional(),
      theme: themeSchema.optional(),
      motion: motionSchema.optional(),
      scenes: z.boolean().optional(),
      locale: localeSchema.nullable().optional(),
      tidyCadence: tidyCadenceSchema.optional(),
      summaryShown: z.boolean().optional(),
      documentLayout: documentLayoutSchema.nullable().optional(),
    }),
    output: z.undefined(),
  },
} as const;

const subscriptions = {
  "scan.progress": {
    input: z.object({ accountId }),
    event: z.object({
      accountId,
      phase: z.enum(["listing", "fetching", "classifying", "done"]),
      processed: z.number().int().nonnegative(),
      total: z.number().int().nonnegative().nullable(),
      startedAt: z.number().int().nonnegative().optional(),
    }),
    coalesceKey: (event: { accountId: string }) => event.accountId,
  },
  "app.events": {
    input: z.undefined(),
    event: z.discriminatedUnion("type", [
      z.object({ type: z.literal("ActionApplied"), actionId }),
      z.object({ type: z.literal("ActionUndone"), actionId }),
      z.object({
        type: z.literal("ActionFailed"),
        actionId,
        reason: z.enum(["not-found", "conflict", "provider-error", "cancelled", "unknown"]),
      }),
      z.object({ type: z.literal("ScanCompleted"), accountId, processed: count }),
      z.object({
        type: z.literal("ScanFailed"),
        accountId,
        reason: z.enum(["offline", "rate-limited", "auth-expired", "model-unavailable", "unknown"]),
      }),
      z.object({ type: z.literal("ScanCancelled"), accountId, jobId }),
      syncChangedEvent,
      z.object({ type: z.literal("DigestReady"), itemCount: z.number().int().nonnegative() }),
      z.object({ type: z.literal("Offline") }),
      z.object({ type: z.literal("Online") }),
      z.object({ type: z.literal("RateLimited"), provider: z.string().min(1), resumeAt: count }),
      z.object({ type: z.literal("SyncResumed") }),
      z.object({ type: z.literal("NeedsReauth"), accountId, provider: z.string().min(1) }),
      z.object({ type: z.literal("Reconnected"), accountId }),
      z.object({ type: z.literal("AccountRemoved"), accountId }),
      ...modelsEvents,
    ]),
    coalesceKey: undefined,
  },
} as const;

type Queries = typeof queries;
type Mutations = typeof mutations;
type Subscriptions = typeof subscriptions;
export type ProcedureName = keyof Queries | keyof Mutations;
export type SubscriptionName = keyof Subscriptions;

export type InputOf<N extends ProcedureName> = N extends keyof Queries
  ? z.input<Queries[N]["input"]>
  : N extends keyof Mutations
    ? z.input<Mutations[N]["input"]>
    : never;
export type OutputOf<N extends ProcedureName> = N extends keyof Queries
  ? z.output<Queries[N]["output"]>
  : N extends keyof Mutations
    ? z.output<Mutations[N]["output"]>
    : never;
export type SubInputOf<N extends SubscriptionName> = z.input<Subscriptions[N]["input"]>;
export type EventOf<N extends SubscriptionName> = z.output<Subscriptions[N]["event"]>;

export const procedureSchemas = (name: string) => {
  if (Object.hasOwn(queries, name)) return queries[name as keyof Queries];
  if (Object.hasOwn(mutations, name)) return mutations[name as keyof Mutations];
  return undefined;
};
export const subscriptionSchemas = (name: string) =>
  Object.hasOwn(subscriptions, name) ? subscriptions[name as SubscriptionName] : undefined;
