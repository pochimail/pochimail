import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type Cancelled, type DomainError, ProviderError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { z } from "zod";
import { type Command, inverseOf } from "../model/action.ts";

export interface AppliedCommand {
  readonly command: Command;
  readonly inverse: Command | null;
}

export type MailProviderError = ProviderError | Cancelled;

export interface MailCommands {
  applyCommands(
    commands: readonly Command[],
    signal: CancelSignal,
  ): AsyncResult<readonly AppliedCommand[], MailProviderError>;
  /**
   * Present where a label may have to be a folder, which other mail apps show: true when it
   * does, so the user is asked before the first one.
   */
  needsLabelFolders?(signal: CancelSignal): AsyncResult<boolean, MailProviderError>;
}

export class PartiallyApplied extends ProviderError {
  readonly applied: readonly AppliedCommand[];
  readonly failure: DomainError;

  constructor(failure: DomainError, applied: readonly AppliedCommand[]) {
    super(failure.code, failure.message, { cause: failure });
    this.failure = failure;
    this.applied = applied;
  }
}

const originsSchema = z.record(z.string(), z.array(z.string()));

/**
 * The inverse of a move that says where each message came from, in its label: the only place it
 * can. An origin must hold no user text (ADR 0014). `originOf` answers nothing for the default.
 */
export function inverseWithOrigins(
  command: Command,
  originOf: (id: MessageId) => string | undefined,
): Command | null {
  const inverse = inverseOf(command);
  const origins: Record<string, MessageId[]> = {};
  for (const id of command.messageIds) {
    const from = originOf(id);
    if (from !== undefined) origins[from] = [...(origins[from] ?? []), id];
  }
  if (inverse === null || Object.keys(origins).length === 0) return inverse;
  return { ...inverse, label: JSON.stringify(origins) };
}

/** The origin of each message, as `inverseWithOrigins` wrote them; empty for any other label. */
export function originsOf(label: string | undefined): ReadonlyMap<string, string> {
  let value: unknown;
  try {
    value = JSON.parse(label ?? "{}");
  } catch {
    value = {};
  }
  const origins = originsSchema.safeParse(value).data ?? {};
  return new Map(Object.entries(origins).flatMap(([origin, ids]) => ids.map((id) => [id, origin])));
}

/**
 * Runs commands in order for an adapter. `run` adds to `done` the messages it changed; if it
 * reports success without adding any, nothing changed and there is no inverse. `invert` is for
 * an adapter whose inverse says more than the opposite command.
 */
export async function applyEach(
  commands: readonly Command[],
  run: (command: Command, done: MessageId[]) => AsyncResult<void, MailProviderError>,
  invert: (done: Command) => Command | null = inverseOf,
): AsyncResult<readonly AppliedCommand[], MailProviderError> {
  const appliedTo = (command: Command, messageIds: MessageId[]): AppliedCommand => {
    const done = { ...command, messageIds };
    return { command: done, inverse: invert(done) };
  };
  const applied: AppliedCommand[] = [];
  for (const command of commands) {
    const done: MessageId[] = [];
    const result = await run(command, done);
    if (!result.ok) {
      const soFar = done.length === 0 ? applied : [...applied, appliedTo(command, done)];
      return err(soFar.length > 0 ? new PartiallyApplied(result.error, soFar) : result.error);
    }
    applied.push(done.length > 0 ? appliedTo(command, done) : { command, inverse: null });
  }
  return ok(applied);
}
