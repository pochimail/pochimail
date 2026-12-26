import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type Cancelled, type DomainError, ProviderError } from "@pochimail/kernel/errors";
import type { Command } from "../model/action.ts";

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
