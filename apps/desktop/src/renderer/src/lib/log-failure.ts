import { RpcError } from "#shared/ipc/protocol.ts";

export function logFailure(scope: string, error: unknown): void {
  const named = error instanceof Error ? error.name : "UNKNOWN";
  console.error(`[${scope}]`, error instanceof RpcError ? error.code : named);
}
