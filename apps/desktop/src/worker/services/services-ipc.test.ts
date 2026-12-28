import type { ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import type { ServiceFilter } from "@pochimail/cleanup/use-cases/list-services";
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

  // Guards: a demo library that Documents shows and Services does not, or one of its issuers that cannot be pinned.
  it("groups the demo library's issuers by what they send, and pins one", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const listOf = (level: ServiceLevel) =>
      client.call("services.list", { level, show: "all", offset: 0 });

    const payslips = (await listOf("money")).services.filter((each) => each.documents.payslip);
    const contracts = (await listOf("contracts")).services.filter(
      (each) => each.documents.contract,
    );
    const paid = (await listOf("paid")).services.filter(
      (each) => each.documents.invoice || each.documents.ticket,
    );
    expect([payslips, contracts, paid].map((found) => found.length > 0)).toEqual([
      true,
      true,
      true,
    ]);

    const domain = payslips.at(-1)?.domain ?? "";
    await client.call("services.choose", { domain, pinned: true });
    expect((await listOf("money")).services[0]).toMatchObject({ domain, pinned: true });
    close();
  });

  // Guards: a group list that disagrees with the overview count, or a reply the contract refuses.
  it("lists the services of each counted group", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const { groups } = await client.call("services.overview", {});

    for (const { level, count } of groups) {
      const page = await client.call("services.list", { level, show: "all", offset: 0 });
      expect([level, page.total]).toEqual([level, count]);
    }
    close();
  });

  // Guards: a choice that is not read back, a moved service counted twice, or an Undo that leaves it moved.
  it("moves and pins a service, then puts it back", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const listOf = (level: ServiceLevel) =>
      client.call("services.list", { level, show: "all", offset: 0 });
    const { groups } = await client.call("services.overview", {});
    const from = groups.find((group) => group.count > 0);
    if (from === undefined) throw new Error("no service scanned");
    const target = from.level === "money" ? "look" : "money";
    const before = (await listOf(from.level)).services;
    const moving = before.at(-1);
    if (moving === undefined) throw new Error("no service listed");

    const change = { domain: moving.domain, level: target, pinned: true } as const;
    const { was } = await client.call("services.choose", change);
    const [first] = (await listOf(target)).services;
    expect(first).toMatchObject({ domain: moving.domain, moved: true, pinned: true });
    expect((await listOf(from.level)).total).toBe(before.length - 1);

    await client.call("services.restore", { domain: moving.domain, was });
    expect((await listOf(from.level)).services).toEqual(before);
    close();
  });

  // Guards: a status that is not read back, a filter that ignores it, or an Undo that keeps it.
  it("gives a service a status, filters on it, then takes it back", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const { groups } = await client.call("services.overview", {});
    const level = groups.find((group) => group.count > 0)?.level;
    if (level === undefined) throw new Error("no service scanned");
    const listOf = (show: ServiceFilter) =>
      client.call("services.list", { level, show, offset: 0 });
    const [first] = (await listOf("all")).services;
    if (first === undefined) throw new Error("no service listed");

    const { was } = await client.call("services.choose", {
      domain: first.domain,
      status: "change",
    });
    expect((await listOf("change")).services).toMatchObject([
      { domain: first.domain, status: "change" },
    ]);

    await client.call("services.restore", { domain: first.domain, was });
    expect((await listOf("change")).total).toBe(0);
    close();
  });
});
