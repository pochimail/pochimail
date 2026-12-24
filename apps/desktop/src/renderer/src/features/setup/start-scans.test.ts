// Guards: a retry that starts a running scan again, or a scan failure that is dropped.
import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "#shared/ipc/client.ts";
import { startScans } from "./start-scans.ts";

describe("startScans", () => {
  it("reports each failure, and on retry asks only for the accounts that failed", async () => {
    const asked: string[] = [];
    const refused = new Error("refused");
    let fails = true;
    const call = vi.fn(async (_name: string, { accountId }: { accountId: string }) => {
      asked.push(accountId);
      if (fails && accountId === "b") throw refused;
    });
    const client = { call } as unknown as RpcClient;
    const accounts = [{ id: "a" }, { id: "b" }];
    const started = new Set<string>();
    const errors: unknown[] = [];

    await expect(startScans(client, accounts, started, (e) => errors.push(e))).rejects.toThrow();
    expect(errors).toEqual([refused]);
    fails = false;
    await startScans(client, accounts, started, (e) => errors.push(e));
    expect(asked).toEqual(["a", "b", "b"]);
  });
});
