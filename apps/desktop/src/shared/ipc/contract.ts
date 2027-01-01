import { digestFiguresSchema } from "@pochimail/cleanup/model/digest";
import { documentFoldersSchema } from "@pochimail/documents/model/folders";
import { documentLayoutSchema } from "@pochimail/documents/model/layout";
import { PROVIDERS, REGISTRATIONS, SERVICES } from "@pochimail/providers/registry";
import { z } from "zod";
import { labelFoldersSchema, SETTINGS_LOCALES, THEMES, TIDY_CADENCES } from "#shared/settings.ts";
import { cleanupMutations, cleanupQueries } from "./cleanup-contract.ts";
import { connectionsMutations, connectionsQueries } from "./connections-contract.ts";
import { documentsMutations, documentsQueries } from "./documents-contract.ts";
import { mailboxQueries } from "./mailbox-contract.ts";
import { modelsEvents, modelsMutations, modelsQueries } from "./models-procedures.ts";
import { overviewQueries } from "./overview-contract.ts";
import { reviewMutations, reviewQueries } from "./review-contract.ts";
import { accountId, count } from "./schema-parts.ts";
import { syncChangedEvent, syncMutations, syncQueries } from "./sync-contract.ts";

const oneOf = (entries: readonly { readonly id: string }[]) =>
  z.enum(entries.map((entry) => entry.id));
const registration = oneOf(REGISTRATIONS);
const service = oneOf(SERVICES);
const signsInByBrowser = PROVIDERS.filter((entry) => entry.oauth !== undefined);
const takesPassword = REGISTRATIONS.filter(
  (entry) => !signsInByBrowser.some(({ id }) => id === entry.id),
);
const jobId = z.string().min(1).max(200);
const actionId = z.string().min(1).max(200);
const themeSchema = z.enum(THEMES);
const localeSchema = z.enum(SETTINGS_LOCALES);
const tidyCadenceSchema = z.enum(TIDY_CADENCES);
const queries = {
  ...mailboxQueries,
  ...reviewQueries,
  ...cleanupQueries,
  ...documentsQueries,
  ...overviewQueries,
  ...connectionsQueries,
  "accounts.list": {
    input: z.undefined(),
    output: z
      .array(
        z.object({
          id: accountId,
          /** The registration that names it. */
          provider: registration,
          displayName: z.string().max(200),
        }),
      )
      .max(100),
  },
  "accounts.providers": {
    input: z.undefined(),
    /** What the Connect list offers in this build. */
    output: z.object({ available: z.array(registration) }),
  },
  /** The accounts whose emails can be opened here, on the web or in a mail app. */
  "accounts.openableEmail": {
    input: z.undefined(),
    output: z.array(accountId).max(100),
  },
  "accounts.passwordPreset": {
    input: z.object({ address: z.email().max(320) }),
    output: z.object({ provider: service.nullable() }),
  },
  /** How an account signed in, to take its password again. Never the password. */
  "accounts.passwordServer": {
    input: z.object({ accountId }),
    output: z.object({
      provider: service.nullable(),
      /** Only for a server that is no known provider's. */
      server: z.object({ host: z.string().max(253), port: z.int().min(1).max(65535) }).nullable(),
    }),
  },
  "scan.status": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z
      .array(
        z.object({
          accountId,
          jobId,
          status: z.enum(["running", "paused"]),
          processed: count,
          waiting: z.literal(true).optional(),
        }),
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
      notifications: z.boolean(),
      theme: themeSchema.optional(),
      locale: localeSchema.nullable().optional(),
      tidyCadence: tidyCadenceSchema.optional(),
      documentLayout: documentLayoutSchema.nullable().optional(),
      documentFolders: documentFoldersSchema.optional(),
      labelFolders: labelFoldersSchema.optional(),
    }),
  },
  "storage.state": {
    input: z.undefined(),
    output: z.object({ damaged: z.boolean() }),
  },
  "app.state": {
    input: z.undefined(),
    output: z.object({
      status: z.enum(["starting", "ready", "locked"]),
      hasConnectedAccount: z.boolean(),
      /** Old data was set aside and no account has been connected since. */
      reconnect: z.boolean().optional(),
      /** No password manager: the sign-in lasts until the app closes. */
      sessionSignIn: z.boolean().optional(),
      demo: z.literal(true).optional(),
      needsReauth: z.array(z.object({ accountId, provider: z.string().max(320) })).max(100),
    }),
  },
  ...modelsQueries,
} as const;

export const CONNECT_FAILURES = [
  "not-configured",
  "no-address",
  "provider-failed",
  "admin-approval",
  "wrong-password",
  "unreachable",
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
  ...connectionsMutations,
  "accounts.connect": {
    input: z.union([
      /** Signs in on the provider's own page. */
      z.strictObject({ provider: oneOf(signsInByBrowser) }),
      z.object({
        /** A service picked by name, whose server is bundled, or any other one. */
        provider: oneOf(takesPassword),
        address: z.email().max(320),
        password: z.string().min(1).max(512),
        /** Typed by hand for any other service. */
        server: z
          .object({
            host: z
              .string()
              .max(253)
              .regex(/^[^\s/:@]+$/),
            port: z.int().min(1).max(65535),
          })
          .optional(),
      }),
    ]),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("connected"), accountId }),
      z.object({ status: z.literal("already-connected"), accountId }),
      z.object({ status: z.literal("cancelled") }),
      z.object({ status: z.literal("failed"), reason: z.enum(CONNECT_FAILURES) }),
    ]),
  },
  /** Shows one message in web mail or in the mail app. */
  "accounts.openEmail": {
    input: z.object({ accountId, messageId: z.string().min(1).max(200) }),
    output: z.object({ opened: z.boolean() }),
  },
  "accounts.openPasswordPage": {
    input: z.object({ provider: service }),
    output: z.undefined(),
  },
  "accounts.reconnect": {
    input: z.object({ accountId }),
    output: z.discriminatedUnion("status", [
      z.object({ status: z.literal("reconnected") }),
      /** No sign-in page: the password is typed again. */
      z.object({ status: z.literal("password-needed") }),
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
  ...syncMutations,
  ...modelsMutations,
  "settings.update": {
    input: z.object({
      notifications: z.boolean().optional(),
      theme: themeSchema.optional(),
      locale: localeSchema.nullable().optional(),
      tidyCadence: tidyCadenceSchema.optional(),
      documentLayout: documentLayoutSchema.nullable().optional(),
      labelFolders: labelFoldersSchema.optional(),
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
        resumeAt: z.number().int().nonnegative().optional(),
      }),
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
