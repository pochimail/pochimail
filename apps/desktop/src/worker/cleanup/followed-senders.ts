import { STILL_WRITES_AFTER_MS } from "@pochimail/actions/policies/accepted-senders";
import { KeepSender } from "@pochimail/cleanup/use-cases/keep-sender";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { Handlers } from "#shared/ipc/server.ts";
import { senderKey } from "#shared/settings.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

const NOTICE_MS = 7 * 86_400_000;
const REASONS = { watch: "stillWrites", archive: "noUnsubscribe", failed: "failed" } as const;

export function createFollowedSenderProcedures(deps: {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly settings: Pick<ManageSettings, "get" | "stopSender">;
}): Handlers["procedures"] {
  const { uow, workspaceId, clock, settings } = deps;
  const keep = new KeepSender({ uow, clock });

  return {
    "cleanup.followedSenders": async ({ accountIds }) => {
      const accepted = unwrap(await settings.get(workspaceId)).senders.filter(
        (sender) => accountIds?.includes(sender.accountId) ?? true,
      );
      const byKey = new Map(accepted.map((sender) => [senderKey(sender), sender]));
      const mail = unwrap(
        await uow.reads.mailboxFacts.senderMail(
          workspaceId,
          accepted.map(({ accountId, senderHash, since }) => ({
            accountId,
            senderHash,
            after: new Date(Date.parse(since) + STILL_WRITES_AFTER_MS).toISOString(),
          })),
        ),
      );
      const recent = (at: string) => clock.now().getTime() - Date.parse(at) < NOTICE_MS;
      const followed = mail.flatMap(({ firstAfter, ...sender }) => {
        const mode = byKey.get(senderKey(sender))?.mode;
        const stillWrites = mode === "watch" && firstAfter !== undefined;
        if (mode === undefined || (mode === "watch" && !stillWrites)) return [];
        const justStarted = stillWrites && recent(firstAfter);
        return [{ ...sender, reason: REASONS[mode], justStarted }];
      });
      followed.sort((a, b) => a.domain.localeCompare(b.domain));
      return { senders: followed };
    },
    "cleanup.stopSender": async ({ accountId, senderHash }) => {
      const sender = unwrap(await settings.get(workspaceId)).senders.find(
        (each) => senderKey(each) === senderKey({ accountId, senderHash }),
      );
      if (sender === undefined) return { stopped: false };
      unwrap(await keep.execute(workspaceId, unwrap(AccountId(accountId)), senderHash));
      unwrap(await settings.stopSender(workspaceId, sender));
      return { stopped: true };
    },
  };
}
