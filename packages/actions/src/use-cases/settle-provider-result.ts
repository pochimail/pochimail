import { Cancelled, type DomainError, InvalidStateError } from "@pochimail/kernel/errors";
import type { Result } from "@pochimail/kernel/result";
import type { ActionLogId } from "../ids.ts";
import { type ActionLog, type Command, canChangeNothing, inverseOf } from "../model/action.ts";
import {
  type AppliedCommand,
  type MailProviderError,
  PartiallyApplied,
} from "../ports/mail-commands.ts";
import type { RecordEntry } from "./record-entry.ts";

export type Settled =
  | { readonly status: "applied"; readonly logId: ActionLogId }
  | { readonly status: "failed"; readonly error: DomainError; readonly logId?: ActionLogId }
  | { readonly status: "cancelled" };

export type EntryBase = Pick<
  ActionLog,
  "schemaVersion" | "id" | "workspaceId" | "actionId" | "idempotencyKey" | "batchId" | "at"
>;

interface SettleRequest {
  readonly record: RecordEntry;
  readonly base: () => EntryBase;
  readonly command: Command;
  readonly result: Result<readonly AppliedCommand[], MailProviderError>;
  readonly closeCancelled: boolean;
}

export async function settleProviderResult(request: SettleRequest): Promise<Settled> {
  const { result } = request;
  if (!result.ok) return settleFailure(request, result.error);
  const applied = result.value[0];
  if (result.value.length !== 1 || !applied) {
    return {
      status: "failed",
      error: new InvalidStateError("Provider must answer one result per command"),
    };
  }
  return settleSuccess(request, applied);
}

export const reversibility = (command: Command) =>
  command.kind === "unsubscribe"
    ? {
        inverse: null,
        irreversible: true,
        irreversibleReason: "An unsubscribe request cannot be recalled",
      }
    : { inverse: inverseOf(command), irreversible: false };

const appliedFields = ({ command, inverse }: AppliedCommand) => ({
  command,
  ...reversibility(command),
  ...(command.kind === "unsubscribe" || (inverse === null && !canChangeNothing(command))
    ? {}
    : { inverse }),
});

async function settleFailure(
  { record, base, command, closeCancelled }: SettleRequest,
  error: MailProviderError,
): Promise<Settled> {
  const partial = error instanceof PartiallyApplied ? error : null;
  for (const done of partial?.applied ?? []) {
    const entry: ActionLog = {
      ...base(),
      outcome: "applied",
      ...appliedFields(done),
    };
    const saved = await record.execute({ entry, type: "ActionApplied" });
    if (!saved.ok) return { status: "failed", error: saved.error };
  }
  const cancelled = (partial?.failure ?? error) instanceof Cancelled;
  if (cancelled && !closeCancelled && !partial?.applied.length) return { status: "cancelled" };
  const errorCode = cancelled ? "action.outcome_unknown" : error.code;
  const entry: ActionLog = {
    ...base(),
    outcome: "failed",
    command,
    inverse: null,
    irreversible: false,
    errorCode,
  };
  const saved = await record.execute({ entry, type: "ActionFailed", errorCode });
  if (cancelled) return { status: "cancelled" };
  return saved.ok
    ? { status: "failed", error, logId: entry.id }
    : { status: "failed", error: saved.error };
}

async function settleSuccess(
  { record, base }: SettleRequest,
  applied: AppliedCommand,
): Promise<Settled> {
  const entry: ActionLog = { ...base(), outcome: "applied", ...appliedFields(applied) };
  const saved = await record.execute({ entry, type: "ActionApplied" });
  return saved.ok
    ? { status: "applied", logId: entry.id }
    : { status: "failed", error: saved.error };
}
