import { describe, expect, it } from "vitest";
import {
  ACCOUNT,
  archiveSuggestion,
  makeAdapters,
  scanned,
} from "#worker/test-support/cleanup-ipc-harness.ts";

describe("overview over the real IPC layer", () => {
  // Guards: a dashboard whose total or window disagrees with the Overview's own figures.
  it("lists every type with arrivals per month of a 24-month window, adding up to the Overview's total", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const mailbox = await client.call("overview.mailbox", {});
    const overview = await client.call("overview.get", {});

    expect(mailbox.types.map((row) => row.type).sort()).toEqual([
      "newsletter",
      "notification",
      "personal",
      "promotion",
      "transactional",
    ]);
    expect(mailbox.months).toHaveLength(24);
    for (const row of mailbox.types) expect(row.monthly).toHaveLength(24);
    expect(mailbox.types.reduce((sum, row) => sum + row.emails, 0)).toBe(overview.scanned);
    expect(mailbox.accounts.reduce((sum, row) => sum + row.emails, 0)).toBe(
      mailbox.types.reduce((sum, row) => sum + row.emails, 0),
    );
    close();
  });

  // Guards: handled mail not following an action and its undo, so the "handled" share lies.
  it("counts mail as handled once archived, and not after the undo", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const handled = async () =>
      (await client.call("overview.mailbox", {})).types.reduce((sum, row) => sum + row.handled, 0);
    const before = await handled();
    const pick = await archiveSuggestion(adapters, await client.call("cleanup.suggestions", {}));
    const applied = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    expect(await handled()).toBe(before + pick.ids.length - pick.already);
    await client.call("cleanup.undo", { batchId: applied.batchId });
    // The undo unarchives every message of the batch, including the ones the demo history had archived already.
    expect(await handled()).toBe(before - pick.already);
    close();
  });

  // Guards: This week counting an action that was undone, or missing one that applied.
  it("counts this week's archive once it applies, and not after the undo", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const before = await client.call("overview.week", {});
    const pick = await archiveSuggestion(adapters, await client.call("cleanup.suggestions", {}));
    const applied = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    expect((await client.call("overview.week", {})).archived).toBeGreaterThan(before.archived);
    await client.call("cleanup.undo", { batchId: applied.batchId });
    expect(await client.call("overview.week", {})).toEqual(before);
    close();
  });

  // Guards: an account switch that leaves the other accounts' mail in the dashboard.
  it("answers for the selected account only", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const one = await client.call("overview.mailbox", { accountId: ACCOUNT });
    expect(one.accounts.map((row) => row.accountId)).toEqual([ACCOUNT]);
    close();
  });

  // Guards: the can-go size missing, so Space cannot show what frees room.
  it("gives each clean-up its size beside its count", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const { cleanable } = await client.call("overview.get", {});
    expect(cleanable.length).toBeGreaterThan(0);
    for (const row of cleanable) expect(Number.isInteger(row.size)).toBe(true);
    close();
  });
});
