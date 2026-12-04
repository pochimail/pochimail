import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  type RuntimeHarness,
  startRuntimeHarness,
} from "../../test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);

const FIRST = "first@example.test";
const SECOND = "second@example.test";

const scanned = (h: RuntimeHarness, accountId: string, times = 1) =>
  eventually(() =>
    expect(
      h.events.filter((e) => e.type === "ScanCompleted" && e.accountId === accountId),
    ).toHaveLength(times),
  );
const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

const twoAccounts = async () => {
  const h = await startRuntimeHarness();
  h.fill(FIRST, 6);
  h.fill(SECOND, 9);
  const first = await h.connect(FIRST);
  const second = await h.connect(SECOND);
  await scanned(h, first);
  await scanned(h, second);
  return { h, first, second };
};

describe("several accounts in one workspace over the real worker", () => {
  // Guards: an All-accounts figure that is not the sum of its accounts, or an empty type that is not reported as 0.
  it("All accounts equals the sum of the accounts, per type and in total", async () => {
    const { h, first, second } = await twoAccounts();
    const types = (ids: string[]) => h.client.call("mailbox.types", { accountIds: ids });
    const [a, b, all] = [await types([first]), await types([second]), await types([first, second])];
    expect(sum(a)).toBe(6);
    expect(sum(b)).toBe(9);
    for (const type of Object.keys(all))
      expect(all[type as keyof typeof all]).toBe(
        a[type as keyof typeof a] + b[type as keyof typeof b],
      );
    expect((await h.client.call("overview.get", {})).scanned).toBe(15);
    expect((await h.client.call("overview.get", { accountId: first })).scanned).toBe(6);
    expect(await h.client.call("mailbox.unclassified", { accountIds: [first, second] })).toBe(0);
  });

  // Guards: a sync of one account writing into, or re-reading, another account's rows.
  it("scanning one account again never changes the other's rows or counts", async () => {
    const { h, first, second } = await twoAccounts();
    const rowsBefore = h.rowsOf(second);
    const typesBefore = await h.client.call("mailbox.types", { accountIds: [second] });
    const cursorsBefore = h.sql("SELECT scope, token FROM cursor WHERE account_id = ?", second);

    h.mailbox(FIRST).add({
      id: "late-1",
      threadId: "t-late-1",
      receivedAt: new Date(Date.UTC(2026, 1, 1)).toISOString(),
      from: "sender@example.test",
      to: [FIRST],
      subject: "Later",
      snippet: "Later",
      hasListUnsubscribe: false,
      opened: false,
    });
    await h.client.call("scan.start", { accountId: first });
    await scanned(h, first, 2);

    expect((await h.client.call("overview.get", { accountId: first })).scanned).toBe(7);
    expect(h.rowsOf(second)).toBe(rowsBefore);
    expect(await h.client.call("mailbox.types", { accountIds: [second] })).toEqual(typesBefore);
    expect(h.sql("SELECT scope, token FROM cursor WHERE account_id = ?", second)).toEqual(
      cursorsBefore,
    );
  });
});
