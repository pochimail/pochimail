import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { MIN_SENDER_MESSAGES } from "@pochimail/cleanup/use-cases/propose-suggestions";
import { CLEANABLE_LABELS } from "@pochimail/kernel/cleanable";
import { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import {
  type ApplyProcedureDeps,
  createApplyProcedure,
  PROTECTED_CATEGORIES,
} from "#worker/common/apply-procedure.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

const ASKS_WITHIN_MS = 30 * 86_400_000;
const EVERY_DATE = new Date(0).toISOString();
const BACKLOG_LIMIT = 20_000;
const MODE_AFTER = { unsubscribed: "watch", failed: "failed", archived: "archive" } as const;

export function createSenderQuestionProcedures(
  deps: ApplyProcedureDeps & {
    readonly settings: Pick<ManageSettings, "get" | "acceptSender">;
    readonly flush: () => Promise<void>;
  },
): Handlers["procedures"] {
  const { uow, workspaceId, clock, settings } = deps;
  const apply = createApplyProcedure(deps);

  const askable = async (accountId: string | undefined, only?: string) => {
    const accounts = unwrap(await uow.reads.accounts.list(workspaceId)).map(
      (account) => account.id,
    );
    return unwrap(
      await uow.reads.mailboxFacts.askableSender(
        workspaceId,
        accounts.filter((id) => accountId === undefined || id === accountId),
        {
          categories: CLEANABLE_LABELS,
          protectingSignals: PROTECTING_SIGNALS,
          newestAfter: new Date(clock.now().getTime() - ASKS_WITHIN_MS).toISOString(),
          min: MIN_SENDER_MESSAGES,
          except: unwrap(await settings.get(workspaceId)).senders,
          ...(only === undefined ? {} : { only }),
        },
      ),
    );
  };

  const wentOffline = async (batchId: string): Promise<boolean> =>
    unwrap(await uow.reads.actionLog.listForBatch(workspaceId, batchId)).some(
      (entry) => entry.errorCode === "provider.offline",
    );

  const unsubscribe = async (accountId: string, messageId: string) => {
    const batchId = `batch_${crypto.randomUUID()}`;
    const sent = await apply({
      accountId,
      kind: "unsubscribe",
      messageIds: [messageId],
      batchId,
      confirmed: true,
    });
    if (sent.refused > 0) return "gone";
    if (sent.applied > 0) return "unsubscribed";
    return (await wentOffline(batchId)) ? "offline" : "failed";
  };

  const accept = async ({
    accountId,
    senderHash,
  }: InputOf<"cleanup.acceptSender">): Promise<OutputOf<"cleanup.acceptSender">> => {
    const sender = await askable(accountId, senderHash);
    if (sender === undefined) return { status: "gone", emails: 0 };
    const since = clock.now().toISOString();
    const backlog = unwrap(
      await uow.reads.mailboxFacts.messageIdsOfAcceptedSender(
        workspaceId,
        unwrap(AccountId(accountId)),
        {
          senderHash,
          since: EVERY_DATE,
          exceptCategories: PROTECTED_CATEGORIES,
          protectingSignals: PROTECTING_SIGNALS,
          limit: BACKLOG_LIMIT,
        },
      ),
    );
    const status = sender.canUnsubscribe
      ? await unsubscribe(accountId, sender.newestMessageId)
      : "archived";
    if (status === "gone" || status === "offline") return { status, emails: 0 };
    const mode = MODE_AFTER[status];
    unwrap(await settings.acceptSender(workspaceId, { accountId, senderHash, since, mode }));
    const done = await apply({
      accountId,
      kind: "archive",
      messageIds: [...backlog],
      confirmed: true,
    });
    const waiting = done.queued > 0 ? { waiting: done.queued } : {};
    return { status, emails: done.applied, ...waiting, batchId: done.batchId };
  };

  let last: Promise<unknown> = Promise.resolve();
  return {
    "overview.ask": async ({ accountId }) => {
      const sender = await askable(accountId);
      if (sender === undefined) return null;
      const { newestMessageId, ...shown } = sender;
      return { ...shown, messageId: newestMessageId };
    },
    "cleanup.acceptSender": (input) => {
      const next = last.then(() => accept(input)).finally(deps.flush);
      last = Promise.allSettled([next]);
      return next;
    },
  };
}
