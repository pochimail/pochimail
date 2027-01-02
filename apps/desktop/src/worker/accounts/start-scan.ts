import { AccountId } from "@pochimail/kernel/ids";
import type { Handlers } from "#shared/ipc/server.ts";

/** What a connect does next: the account is synced again and its first scan starts. */
export const scanStarter =
  (app: {
    readonly handlers: Handlers;
    readonly accountConnected: (accountId: AccountId) => void;
  }) =>
  async (accountId: string): Promise<{ readonly jobId: string }> => {
    const parsed = AccountId(accountId);
    if (parsed.ok) app.accountConnected(parsed.value);
    const started = await app.handlers.procedures["scan.start"]?.({ accountId });
    if (started === undefined) throw new Error("scan.start is not served");
    return started;
  };
