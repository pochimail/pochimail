import type { Account } from "@pochimail/accounts/model/account";
import { ActionId } from "@pochimail/actions/ids";
import { UndoAction, type UndoOutcome } from "@pochimail/actions/use-cases/undo-action";
import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import type { MoveToType } from "@pochimail/classification/use-cases/move-to-type";
import type { RecordCorrection } from "@pochimail/classification/use-cases/record-correction";
import { KeepSender } from "@pochimail/cleanup/use-cases/keep-sender";
import type { ProposeSuggestions } from "@pochimail/cleanup/use-cases/propose-suggestions";
import type { Clock } from "@pochimail/kernel/clock";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import { AccountId, MessageId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import type { AppSettings } from "#shared/settings.ts";
import { accountOfEntry } from "#worker/common/account-of-entry.ts";
import { createApplyProcedure } from "#worker/common/apply-procedure.ts";
import { withTidyUndo } from "#worker/common/tidy-commands.ts";
import { createRetypeProcedure as retype } from "./retype-procedure.ts";

export interface CleanupProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly uow: WorkflowUnitOfWork;
  readonly propose: ProposeSuggestions;
  /** Keep also teaches Pochi to leave the sender where it is filed (#287). */
  readonly learn?: RecordCorrection;
  /** Moves emails to another type and teaches their senders (#287). */
  readonly move?: MoveToType;
  readonly providerFor: (account: Account) => MailProvider;
  /** Puts the files of one Tidy run back: how Undo reaches a move that no provider knows about (#365). */
  readonly untidy?: (run: string) => Promise<boolean>;
  /** The autonomy the person chose, read when an action is applied, never taken from the renderer. */
  readonly autonomy: () => Promise<AppSettings["autonomy"]>;
  /** Delivers the events the action just committed (ActionApplied, ActionFailed, ActionUndone) to the screens. */
  readonly flush: () => Promise<void>;
  /** An action was queued because the provider was unreachable. */
  readonly onQueued: () => void;
}

type Procedures = Handlers["procedures"];
type Undo = OutputOf<"cleanup.undo">;

const COUNT_KEY: Record<UndoOutcome["status"], keyof Undo> = {
  undone: "undone",
  "already-undone": "alreadyUndone",
  irreversible: "irreversible",
  "not-applied": "notApplied",
  failed: "failed",
};

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

/** The cleanup answers (#270): thin parsing, one use case each, answers with ids, enums and counts only. */
export function createCleanupProcedures(deps: CleanupProcedureDeps): Procedures {
  const { uow, workspaceId } = deps;
  const apply = createApplyProcedure(deps);
  const undoerFor = (account: Account) =>
    new UndoAction({
      uow,
      provider:
        deps.untidy === undefined
          ? deps.providerFor(account)
          : withTidyUndo(deps.providerFor(account), deps.untidy),
      clock: deps.clock,
      ids: deps.ids,
    });
  /** One action undone through its account; one of a removed account has no message to reach the provider with. */
  const undoOne = async (
    actionId: ActionId,
    account: Account | undefined,
  ): Promise<UndoOutcome["status"][]> => {
    if (account === undefined) return ["failed"];
    const done = await undoerFor(account).execute(
      { workspaceId, actionId },
      new AbortController().signal,
    );
    return unwrapOrThrow(done).outcomes.map((outcome) => outcome.status);
  };
  return {
    "cleanup.suggestions": async ({ accountIds }) => {
      const out: OutputOf<"cleanup.suggestions"> = [];
      let cursor: string | undefined;
      do {
        const page = unwrapOrThrow(
          await uow.reads.suggestions.listPending(workspaceId, {
            limit: 200,
            ...(cursor === undefined ? {} : { cursor }),
          }),
        );
        for (const s of page.items) {
          if (accountIds !== undefined && !accountIds.includes(s.accountId)) continue;
          out.push({
            id: s.id,
            accountId: s.accountId,
            kind: s.recommendation.kind,
            messageCount: s.recommendation.messageIds.length,
            confidence: s.confidence,
            reasons: s.reasons,
          });
        }
        cursor = page.nextCursor ?? undefined;
      } while (cursor !== undefined);
      return out;
    },
    "cleanup.propose": async ({ accountId }) => {
      const created = unwrapOrThrow(
        await deps.propose.execute(
          { workspaceId, accountId: unwrapOrThrow(AccountId(accountId)) },
          new AbortController().signal,
        ),
      );
      return { created: created.length };
    },
    "cleanup.apply": async (input) => {
      try {
        return await apply(input);
      } finally {
        await deps.flush();
      }
    },
    "cleanup.keep": async ({ accountId, messageIds }) => {
      const account = unwrapOrThrow(AccountId(accountId));
      const hashes = new Set<string>();
      for (const raw of new Set(messageIds)) {
        const id = MessageId(raw);
        const message = id.ok ? await uow.reads.messages.get(workspaceId, id.value) : undefined;
        if (
          message?.ok === true &&
          message.value.accountId === account &&
          message.value.senderHash !== ""
        ) {
          hashes.add(message.value.senderHash);
          const type = emailTypeSchema.safeParse(message.value.category);
          // Learning never gets in the way of Keep: a failure here changes nothing for the person.
          if (type.success) await deps.learn?.execute(workspaceId, message.value.id, type.data);
        }
      }
      const keep = new KeepSender({ uow, clock: deps.clock });
      for (const hash of hashes) unwrapOrThrow(await keep.execute(workspaceId, account, hash));
      return { kept: hashes.size };
    },
    "cleanup.retype": async (input) => {
      if (deps.move === undefined) throw new Error("Moving to another type is not available");
      return retype({ workspaceId, clock: deps.clock, uow, move: deps.move })(input);
    },
    "cleanup.undo": async (input) => {
      const logs = unwrapOrThrow(
        "batchId" in input
          ? await uow.reads.actionLog.listForBatch(workspaceId, input.batchId)
          : await uow.reads.actionLog.listForAction(
              workspaceId,
              unwrapOrThrow(ActionId(input.actionId)),
            ),
      );
      const counts: Undo = {
        undone: 0,
        alreadyUndone: 0,
        irreversible: 0,
        notApplied: 0,
        failed: 0,
      };
      const scope = "accountIds" in input ? input.accountIds : undefined;
      const firstOfAction = new Map(logs.map((entry) => [entry.actionId, entry] as const));
      // Newest action first; a batch may span accounts, so each action is undone through its own account.
      for (const entry of [...firstOfAction.values()].reverse()) {
        const account = await accountOfEntry(uow, workspaceId, entry);
        if (scope !== undefined && !scope.includes(account?.id ?? "")) continue;
        for (const status of await undoOne(entry.actionId, account)) counts[COUNT_KEY[status]] += 1;
      }
      await deps.flush();
      return counts;
    },
  };
}
