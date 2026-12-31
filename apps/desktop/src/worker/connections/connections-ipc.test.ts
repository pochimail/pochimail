import { describe, expect, it } from "vitest";
import { ACCOUNT, makeAdapters, scanned } from "#worker/test-support/cleanup-ipc-harness.ts";

describe("connections over the real IPC layer", () => {
  // Guards: a reply the contract refuses, a company that ignores the chosen account, or "Not mine" that does not stick or undo, or a mark that is lost.
  it("lists, marks, removes and restores a company", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const list = (accountId?: string) =>
      client.call("connections.list", {
        kind: "accounts",
        closed: false,
        offset: 0,
        ...(accountId === undefined ? {} : { accountId }),
      });

    const before = await list();
    expect(before.counts.accounts).toBeGreaterThan(0);
    expect((await list("nobody")).counts.accounts).toBe(0);
    expect((await list(ACCOUNT)).counts).toEqual(before.counts);

    const domain = before.connections[0]?.domain ?? "";
    const marked = async () =>
      (await list()).connections.find((each) => each.domain === domain)?.mark;
    const { was } = await client.call("connections.mark", { domain, mark: "close" });
    expect(await marked()).toBe("close");
    await client.call("connections.restoreMarks", { domain, was });
    expect(await marked()).toBe(null);
    const { proofs, summary } = await client.call("connections.history", { domain });
    expect(proofs.length).toBeGreaterThan(0);
    expect(summary.emails).toBeGreaterThanOrEqual(proofs.length);
    const elsewhere = await client.call("connections.history", { domain, accountId: "nobody" });
    expect(elsewhere.summary).toEqual({
      emails: 0,
      opened: 0,
      lastReceivedAt: null,
      documents: 0,
      unopenedNewsletters: 0,
    });

    const { accountIds } = await client.call("connections.dismiss", { domain });
    expect((await list()).connections.map((each) => each.domain)).not.toContain(domain);
    await client.call("connections.restore", { domain, accountIds });
    expect(await list()).toEqual(before);
    close();
  });
});
