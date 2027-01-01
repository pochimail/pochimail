import { AccountId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Handlers } from "#shared/ipc/server.ts";

/** What a connect does next: the account is synced again and its first scan starts. */
export const scanStarter =
  (
    app: {
      readonly handlers: Handlers;
      readonly accountConnected: (accountId: AccountId) => void;
    },
    logger: Logger,
  ) =>
  async (accountId: string): Promise<{ readonly jobId: string }> => {
    const parsed = AccountId(accountId);
    if (parsed.ok) app.accountConnected(parsed.value);
    try {
      const started = await app.handlers.procedures["scan.start"]?.({ accountId });
      if (started === undefined) throw new Error("scan.start is not served");
      return started;
    } catch {
      logger.error("scan could not start", { operation: "scan.start", code: "storage.failed" });
      throw new Error("scan could not start");
    }
  };
