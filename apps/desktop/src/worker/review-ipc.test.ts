import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { describe, expect, it } from "vitest";
import { ACCOUNT, makeAdapters, type Spy, scanned } from "./test-support/cleanup-ipc-harness.ts";

type Client = Awaited<ReturnType<typeof scanned>>["client"];

const walk = async (client: Client, type: (typeof EMAIL_TYPES)[number]) => {
  const items = [];
  let cursor: string | undefined;
  do {
    const page = await client.call("review.list", {
      accountIds: [ACCOUNT],
      type,
      ...(cursor === undefined ? {} : { cursor }),
    });
    if (page.status !== "ok") throw new Error(`list answered ${page.status}`);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);
  return items;
};

describe("review lists over the real IPC layer (#133)", () => {
  // Guards: a section page that lists fewer or more emails than its sidebar count (the "Alerts shows 49, page empty" bug).
  it("each type lists exactly the emails the sidebar counts, and people mail is never pickable", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const counts = await client.call("mailbox.types", { accountIds: [ACCOUNT] });
    for (const type of EMAIL_TYPES) {
      const items = await walk(client, type);
      expect(items.length).toBe(counts[type]);
      expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
      if (type === "personal") expect(items.every((item) => item.protectedMail)).toBe(true);
    }
    close();
  });

  // Guards: an email with a protecting signal offered as pickable, or a label that cannot be undone at the provider.
  it("flags protected mail from stored signals, and a label applies and undoes through the provider", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const items = await walk(client, "newsletter");
    const free = items.filter((item) => !item.protectedMail).slice(0, 2);
    expect(free.length).toBe(2);
    const applied = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "label",
      label: "Travel",
      messageIds: free.map((item) => item.id),
      confirmed: true,
    });
    expect(applied).toMatchObject({ applied: 2, refused: 0, failed: 0 });
    await client.call("cleanup.undo", { batchId: applied.batchId });
    expect((spy as Spy).calls).toEqual(["apply-label", "remove-label"]);
    close();
  });

  // Guards: an unsubscribe that can be "undone", or one sent for a sender the person chose to Keep (#135).
  it("unsubscribes only after approval, says it cannot be undone, and refuses a kept sender", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const items = (await walk(client, "newsletter")).filter((item) => !item.protectedMail);
    const [kept] = items;
    if (kept === undefined) throw new Error("the fixture has no newsletters");

    expect(
      await client.call("cleanup.keep", { accountId: ACCOUNT, messageIds: [kept.id] }),
    ).toEqual({
      kept: 1,
    });
    const refused = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "unsubscribe",
      messageIds: [kept.id],
      confirmed: true,
    });
    expect(refused).toMatchObject({ applied: 0, refused: 1 });
    expect((await walk(client, "newsletter")).find((item) => item.id === kept.id)?.kept).toBe(true);
    expect(spy.calls).toEqual([]);

    const other = (await walk(client, "newsletter")).find((i) => !i.kept && !i.protectedMail);
    if (other === undefined) throw new Error("the fixture has no second sender");
    const done = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "unsubscribe",
      messageIds: [other.id],
      confirmed: true,
    });
    expect(done).toMatchObject({ applied: 1, failed: 0 });
    expect(spy.calls).toEqual(["unsubscribe"]);
    expect(await client.call("cleanup.undo", { batchId: done.batchId })).toMatchObject({
      irreversible: 1,
      undone: 0,
    });
    expect(spy.calls).toEqual(["unsubscribe"]);
    close();
  });
});
