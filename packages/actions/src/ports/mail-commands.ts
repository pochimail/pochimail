import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type Cancelled, type DomainError, ProviderError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { type Command, inverseOf } from "../model/action.ts";

const ORGANIZATION_MODELS = ["labels", "folders"] as const;
type OrganizationModel = (typeof ORGANIZATION_MODELS)[number];

const ARCHIVE_SEMANTICS = ["remove-inbox-label", "move-to-archive-folder"] as const;
type ArchiveSemantics = (typeof ARCHIVE_SEMANTICS)[number];

export interface MailProviderCapabilities {
  readonly organization: OrganizationModel;
  readonly archive: ArchiveSemantics;
  readonly batchModify: { readonly maxCommands: number } | null;
  readonly deltaSync: boolean;
  readonly pushWakeups: boolean;
  readonly unsubscribeSend: boolean;
}

export interface AppliedCommand {
  readonly command: Command;
  readonly inverse: Command | null;
}

export type MailProviderError = ProviderError | Cancelled;

export interface MailCommands {
  readonly capabilities: MailProviderCapabilities;
  applyCommands(
    commands: readonly Command[],
    signal: CancelSignal,
  ): AsyncResult<readonly AppliedCommand[], MailProviderError>;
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

const appliedTo = (command: Command, messageIds: MessageId[]): AppliedCommand => {
  const done = { ...command, messageIds };
  return { command: done, inverse: inverseOf(done) };
};

/**
 * Runs commands in order for an adapter. `run` adds to `done` the messages it changed; if it
 * reports success without adding any, nothing changed and there is no inverse.
 */
export async function applyEach(
  commands: readonly Command[],
  run: (command: Command, done: MessageId[]) => AsyncResult<void, MailProviderError>,
): AsyncResult<readonly AppliedCommand[], MailProviderError> {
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
