import { describe, expect, it } from "vitest";
import { ACCOUNT, makeAdapters, scanned } from "#worker/test-support/cleanup-ipc-harness.ts";

describe("services over the real IPC layer", () => {
  // Guards: an overview that stays empty after a scan, or ignores the chosen account.
  it("groups the scanned senders by level, for all accounts or one", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const totalOf = async (accountId?: string) =>
      (await client.call("services.overview", accountId ? { accountId } : {})).groups.reduce(
        (sum, group) => sum + group.count,
        0,
      );

    const all = await totalOf();
    expect(all).toBeGreaterThan(0);
    expect(await totalOf(ACCOUNT)).toBeGreaterThan(0);
    expect(await totalOf(ACCOUNT)).toBeLessThanOrEqual(all);
    expect(await totalOf("nobody")).toBe(0);
    close();
  });

  // Guards: a group list that disagrees with the overview count, or a reply the contract refuses.
  it("lists the services of each counted group", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const { groups } = await client.call("services.overview", {});

    for (const { level, count } of groups) {
      const page = await client.call("services.list", { level, offset: 0 });
      expect([level, page.total]).toEqual([level, count]);
    }
    close();
  });
});
