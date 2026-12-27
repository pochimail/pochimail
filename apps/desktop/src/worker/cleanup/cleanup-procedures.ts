import type { Account } from "@pochimail/accounts/model/account";
import { ActionId } from "@pochimail/actions/ids";
import type { ActionLog } from "@pochimail/actions/model/action";
import { stillChanged } from "@pochimail/actions/model/undo-state";
import { CancelPendingActions } from "@pochimail/actions/use-cases/cancel-pending-actions";
import { UndoAction, type UndoOutcome } from "@pochimail/actions/use-cases/undo-action";
import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import type { MoveToType } from "@pochimail/classification/use-cases/move-to-type";
import type { RecordCorrection } from "@pochimail/classification/use-cases/record-correction";
import { KeepSender } from "@pochimail/cleanup/use-cases/keep-sender";
import type { ProposeSuggestions } from "@pochimail/cleanup/use-cases/propose-suggestions";
import { UnkeepSender } from "@pochimail/cleanup/use-cases/unkeep-sender";
import type { Clock } from "@pochimail/kernel/clock";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import { AccountId, MessageId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { accountOfEntry } from "#worker/common/account-of-entry.ts";
import { senderId, sendersOf } from "#worker/common/action-senders.ts";
import { createApplyProcedure } from "#worker/common/apply-procedure.ts";
import { createRetypeProcedure as retype } from "./retype-procedure.ts";

export interface CleanupProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly uow: WorkflowUnitOfWork;
  readonly propose: ProposeSuggestions;
  readonly learn?: RecordCorrection;
  readonly move?: MoveToType;
  readonly providerFor: (account: Account) => MailProvider;
  readonly flush: () => Promise<void>;
  readonly onQueued: () => void;
}

type Procedures = Handlers["procedures"];
type Undo = OutputOf<"cleanup.undo">;

type CountKey = Exclude<keyof Undo, "emailsUndone" | "emailsRemaining">;

const COUNT_KEY: Record<UndoOutcome["status"], CountKey> = {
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

const touches = (entry: ActionLog, only: ReadonlySet<MessageId> | undefined): boolean =>
  entry.command.messageIds.some((id) => only?.has(id) ?? true);

const emailsLeft = (
  logs: readonly ActionLog[],
  actions: ReadonlySet<ActionId>,
  only: ReadonlySet<MessageId> | undefined,
): number =>
  stillChanged(logs)
    .filter(({ entry }) => actions.has(entry.actionId) && !entry.irreversible)
    .flatMap(({ messageIds }) => messageIds)
    .filter((id) => only?.has(id) ?? true).length;

export function createCleanupProcedures(deps: CleanupProcedureDeps): Procedures {
  const { uow, workspaceId } = deps;
  const apply = createApplyProcedure(deps);
  const canceller = new CancelPendingActions({ uow, clock: deps.clock, ids: deps.ids });
  const undoerFor = (account: Account) =>
    new UndoAction({
      uow,
      provider: deps.providerFor(account),
      clock: deps.clock,
      ids: deps.ids,
    });
  const logsOf = async (input: InputOf<"cleanup.undo">) =>
    unwrapOrThrow(
      "batchId" in input
        ? await uow.reads.actionLog.listForBatch(workspaceId, input.batchId)
        : await uow.reads.actionLog.listForAction(
            workspaceId,
            unwrapOrThrow(ActionId(input.actionId)),
          ),
    );
  const idsFrom = async (
    senders: NonNullable<InputOf<"cleanup.undo">["senders"]>,
    logs: readonly ActionLog[],
  ): Promise<Set<MessageId>> => {
    const wanted = new Set(senders.map(senderId));
    const found = await sendersOf(
      uow,
      workspaceId,
      logs.flatMap((entry) => entry.command.messageIds),
    );
    return new Set([...found].flatMap(([id, from]) => (wanted.has(senderId(from)) ? [id] : [])));
  };
  const undoOne = async (
    actionId: ActionId,
    account: Account | undefined,
    messageIds: ReadonlySet<MessageId> | undefined,
  ): Promise<UndoOutcome["status"][]> => {
    if (account === undefined) return ["failed"];
    const done = await undoerFor(account).execute(
      { workspaceId, actionId, ...(messageIds === undefined ? {} : { messageIds }) },
      new AbortController().signal,
    );
    return unwrapOrThrow(done).outcomes.map((outcome) => outcome.status);
  };
  const undoEach = async (
    input: InputOf<"cleanup.undo">,
    logs: readonly ActionLog[],
    only: ReadonlySet<MessageId> | undefined,
    counts: Undo,
  ): Promise<Set<ActionId>> => {
    const scope = "accountIds" in input ? input.accountIds : undefined;
    const reached = new Set<ActionId>();
    const firstOfAction = new Map(logs.map((entry) => [entry.actionId, entry] as const));
    for (const entry of [...firstOfAction.values()].reverse()) {
      if (!logs.some((row) => row.actionId === entry.actionId && touches(row, only))) continue;
      const account = await accountOfEntry(uow, workspaceId, entry);
      if (scope !== undefined && !scope.includes(account?.id ?? "")) continue;
      reached.add(entry.actionId);
      for (const status of await undoOne(entry.actionId, account, only))
        counts[COUNT_KEY[status]] += 1;
    }
    return reached;
  };
  const undo = async (input: InputOf<"cleanup.undo">): Promise<Undo> => {
    const logs = await logsOf(input);
    const only = input.senders === undefined ? undefined : await idsFrom(input.senders, logs);
    const counts: Undo = {
      undone: 0,
      alreadyUndone: 0,
      irreversible: 0,
      notApplied: 0,
      failed: 0,
      emailsUndone: 0,
      emailsRemaining: 0,
    };
    const reached = await undoEach(input, logs, only, counts);
    counts.emailsRemaining = emailsLeft(await logsOf(input), reached, only);
    counts.emailsUndone = emailsLeft(logs, reached, only) - counts.emailsRemaining;
    await deps.flush();
    return counts;
  };
  let lastUndo: Promise<unknown> = Promise.resolve();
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
          if (type.success) await deps.learn?.execute(workspaceId, message.value.id, type.data);
        }
      }
      const keep = new KeepSender({ uow, clock: deps.clock });
      for (const hash of hashes) unwrapOrThrow(await keep.execute(workspaceId, account, hash));
      return { kept: hashes.size };
    },
    "cleanup.unkeep": async ({ accountId, senderKey }) => {
      const account = unwrapOrThrow(AccountId(accountId));
      unwrapOrThrow(await new UnkeepSender({ uow }).execute(workspaceId, account, senderKey));
    },
    "cleanup.retype": async (input) => {
      if (deps.move === undefined) throw new Error("Moving to another type is not available");
      return retype({ workspaceId, clock: deps.clock, uow, move: deps.move })(input);
    },
    "cleanup.cancel": async (input) => {
      const target =
        "batchId" in input
          ? { workspaceId, batchId: input.batchId }
          : { workspaceId, actionId: unwrapOrThrow(ActionId(input.actionId)) };
      const report = unwrapOrThrow(await canceller.execute(target));
      await deps.flush();
      return report;
    },
    "cleanup.undo": (input) => {
      const next = lastUndo.then(() => undo(input));
      lastUndo = Promise.allSettled([next]);
      return next;
    },
  };
}
