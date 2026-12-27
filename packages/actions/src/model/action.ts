import { ERROR_CODES } from "@pochimail/kernel/errors";
import {
  brandedId,
  messageIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";
import { POLICY_DENIAL_REASONS } from "../errors.ts";
import { ActionId, ActionLogId } from "../ids.ts";

export const actionIdSchema = brandedId(ActionId);
export const actionLogIdSchema = brandedId(ActionLogId);

export const ACTION_KINDS = [
  "archive",
  "unarchive",
  "trash",
  "untrash",
  "apply-label",
  "remove-label",
  "mark-handled",
  "unmark-handled",
  "unsubscribe",
] as const;
const actionKindSchema = z.enum(ACTION_KINDS);

const commandSchema = z.object({
  kind: actionKindSchema,
  messageIds: z.array(messageIdSchema).min(1),
  label: z.string().min(1).optional(),
});
export type Command = z.infer<typeof commandSchema>;

export function inverseOf(command: Command): Command | null {
  const swap = {
    archive: "unarchive",
    unarchive: "archive",
    "apply-label": "remove-label",
    "remove-label": "apply-label",
    "mark-handled": "unmark-handled",
    "unmark-handled": "mark-handled",
    trash: "untrash",
    untrash: "trash",
  } as const;
  if (command.kind === "unsubscribe") return null;
  return { ...command, kind: swap[command.kind] };
}

export const actionSchema = z.object({
  schemaVersion,
  id: actionIdSchema,
  workspaceId: workspaceIdSchema,
  suggestionId: z.string().min(1).optional(),
  idempotencyKey: z.string().min(1),
  command: commandSchema,
  createdAt: timestampSchema,
});
export type Action = z.infer<typeof actionSchema>;

/** A label every message already had, or never had, is applied without changing anything. */
export const canChangeNothing = ({ kind }: Command): boolean =>
  kind === "apply-label" || kind === "remove-label";

const needsNoUndo = ({ outcome, command }: { outcome: string; command: Command }): boolean =>
  outcome === "failed" ||
  outcome === "refused" ||
  (outcome === "applied" && canChangeNothing(command));

export const actionLogSchema = z
  .object({
    schemaVersion,
    id: actionLogIdSchema,
    workspaceId: workspaceIdSchema,
    actionId: actionIdSchema,
    idempotencyKey: z.string().min(1),
    batchId: z.string().min(1).optional(),
    outcome: z.enum(["pending", "applied", "failed", "undone", "refused"]),
    command: commandSchema,
    inverse: commandSchema.nullable(),
    irreversible: z.boolean(),
    irreversibleReason: z.string().min(1).optional(),
    errorCode: z.enum(ERROR_CODES).optional(),
    denialReason: z.enum(POLICY_DENIAL_REASONS).optional(),
    at: timestampSchema,
  })
  .superRefine((log, ctx) => {
    const fail = (message: string, path: string) =>
      ctx.addIssue({ code: "custom", message, path: [path] });
    const noUndoNeeded = needsNoUndo(log);
    if (log.irreversible) {
      if (log.command.kind !== "unsubscribe")
        fail("only unsubscribe may be irreversible", "irreversible");
      if (log.inverse !== null) fail("an irreversible entry has no inverse", "inverse");
      if (!log.irreversibleReason)
        fail("an irreversible entry needs a reason", "irreversibleReason");
    } else {
      if (log.irreversibleReason !== undefined)
        fail("reason only applies to irreversible", "irreversibleReason");
      if (log.inverse === null && !noUndoNeeded)
        fail("a reversible action must record its inverse", "inverse");
    }
  });
export type ActionLog = z.infer<typeof actionLogSchema>;

interface Sequenced {
  readonly seq: number;
  readonly entry: ActionLog;
}

export function unresolvedPending(rows: readonly Sequenced[], bootSeq: number): ActionLog[] {
  const lastSettled = new Map<string, number>();
  for (const { seq, entry } of rows) {
    if (entry.outcome !== "pending") lastSettled.set(settleKey(entry), seq);
  }
  return rows
    .filter(
      ({ seq, entry }) =>
        entry.outcome === "pending" &&
        seq <= bootSeq &&
        seq > (lastSettled.get(settleKey(entry)) ?? 0),
    )
    .map((r) => r.entry);
}
const settleKey = (e: ActionLog) => `${e.workspaceId}\u0000${e.idempotencyKey}`;
