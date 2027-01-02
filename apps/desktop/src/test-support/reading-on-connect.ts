import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

/** A client whose user asks, at each connect, for the whole mailbox to be read. */
export const readingOnConnect = (client: RpcClient): RpcClient => ({
  ...client,
  call: (async (...args: Parameters<RpcClient["call"]>) => {
    const answer = await client.call(...args);
    if (args[0] !== "accounts.connect") return answer;
    const outcome = answer as OutputOf<"accounts.connect">;
    if (outcome.status === "connected" || outcome.status === "already-connected")
      await client.call("scan.start", { accountId: outcome.accountId });
    return answer;
  }) as RpcClient["call"],
});
