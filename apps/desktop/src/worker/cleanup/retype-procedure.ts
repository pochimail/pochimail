import type { EmailType } from "@pochimail/classification/model/email-type";
import type { MoveToType } from "@pochimail/classification/use-cases/move-to-type";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { Clock } from "@pochimail/kernel/clock";
import {
  AccountId,
  type AccountId as AccountIdValue,
  MessageId,
  type WorkspaceId,
} from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { PROTECTED_CATEGORIES } from "#worker/common/apply-procedure.ts";

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

/**
 * `cleanup.retype` (#287): moves the account's emails to another type, from the store's own category and signals, never
 * the renderer's. People mail and mail with a protecting signal stay where they are (ADR 0012). The answer groups the
 * moved emails by their old type, which is all an undo needs.
 */
export function createRetypeProcedure(deps: {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly uow: WorkflowUnitOfWork;
  readonly move: MoveToType;
}) {
  const { uow, workspaceId } = deps;

  /** The account's emails among `requested` that may move: not people mail, no protecting signal. */
  const vet = async (
    accountId: AccountIdValue,
    requested: readonly string[],
  ): Promise<MessageId[]> => {
    const mine: MessageId[] = [];
    for (const raw of new Set(requested)) {
      const id = MessageId(raw);
      const message = id.ok ? await uow.reads.messages.get(workspaceId, id.value) : undefined;
      if (
        message?.ok === true &&
        message.value.accountId === accountId &&
        !PROTECTED_CATEGORIES.some((c) => c === message.value.category)
      )
        mine.push(message.value.id);
    }
    const signals = unwrapOrThrow(
      await uow.reads.mailboxFacts.signals(workspaceId, accountId, mine, deps.clock.now()),
    );
    const guarded = new Set(
      signals.filter((s) => PROTECTING_SIGNALS.includes(s.kind)).map((s) => s.messageId),
    );
    return mine.filter((id) => !guarded.has(id));
  };
  return async (input: InputOf<"cleanup.retype">): Promise<OutputOf<"cleanup.retype">> => {
    const accountId = unwrapOrThrow(AccountId(input.accountId));
    const movable = await vet(accountId, input.messageIds);
    const groups = new Map<EmailType, string[]>();
    let moved = 0;
    for (const id of movable) {
      const done = await deps.move.execute(
        workspaceId,
        id,
        input.type,
        new AbortController().signal,
      );
      if (!done.ok) continue;
      moved += 1;
      if (done.value.previous !== undefined)
        groups.set(done.value.previous, [...(groups.get(done.value.previous) ?? []), id]);
    }
    return {
      moved,
      previous: [...groups].map(([type, messageIds]) => ({ type, messageIds })),
    };
  };
}
