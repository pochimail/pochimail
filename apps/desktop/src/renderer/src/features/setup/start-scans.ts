import type { RpcClient } from "#shared/ipc/client.ts";

export async function startScans(
  client: RpcClient,
  accounts: readonly { readonly id: string }[],
  started: Set<string>,
  onError: (error: unknown) => void,
): Promise<void> {
  const pending = accounts.filter(({ id }) => !started.has(id));
  const results = await Promise.allSettled(
    pending.map(async ({ id }) => {
      await client.call("scan.start", { accountId: id });
      started.add(id);
    }),
  );
  const failed = results.filter((result) => result.status === "rejected");
  for (const { reason } of failed) onError(reason);
  if (failed.length > 0) throw new Error("scan.start");
}
