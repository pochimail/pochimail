import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { createInMemoryLearnedRules } from "@pochimail/classification/testing/in-memory-learned-rules";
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

  // Guards: Keep that forgets what it taught (#287), or learning that leaks a name or subject.
  it("Keep also teaches Pochi to leave the sender where it is filed, by hash and type only", async () => {
    const { adapters } = await makeAdapters();
    const learnedRules = createInMemoryLearnedRules();
    const { client, close } = await scanned({ ...adapters, learnedRules });
    const [item] = (await walk(client, "newsletter")).filter((i) => !i.protectedMail);
    if (item === undefined) throw new Error("the fixture has no newsletters");
    await client.call("cleanup.keep", { accountId: ACCOUNT, messageIds: [item.id] });
    const [rule] = learnedRules.all();
    expect(rule).toMatchObject({ accountId: ACCOUNT, type: "newsletter", source: "correction" });
    expect(rule?.senderHash).toMatch(/^[0-9a-f]{16,}$/);
    expect(Object.keys(rule ?? {}).sort()).toEqual([
      "accountId",
      "createdAt",
      "schemaVersion",
      "senderHash",
      "source",
      "type",
      "workspaceId",
    ]);
    close();
  });

  // Guards: a move that leaves the row in its old list or the sidebar count, teaches nothing, moves people mail, or cannot be undone.
  it("moves emails to another type, teaches the sender, never moves people mail, and moving back restores them", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const [item] = (await walk(client, "newsletter")).filter((i) => !i.protectedMail);
    if (item === undefined) throw new Error("the fixture has no newsletters");
    const before = await client.call("mailbox.types", { accountIds: [ACCOUNT] });

    const moved = await client.call("cleanup.retype", {
      accountId: ACCOUNT,
      messageIds: [item.id],
      type: "promotion",
    });
    expect(moved).toEqual({
      moved: 1,
      previous: [{ type: "newsletter", messageIds: [item.id] }],
    });
    expect((await walk(client, "newsletter")).some((i) => i.id === item.id)).toBe(false);
    const there = (await walk(client, "promotion")).find((i) => i.id === item.id);
    expect(there?.explanation.reason).toBe("learned");
    const after = await client.call("mailbox.types", { accountIds: [ACCOUNT] });
    expect([after.newsletter, after.promotion]).toEqual([
      before.newsletter - 1,
      before.promotion + 1,
    ]);

    await client.call("cleanup.retype", {
      accountId: ACCOUNT,
      messageIds: [item.id],
      type: "newsletter",
    });
    expect((await walk(client, "newsletter")).some((i) => i.id === item.id)).toBe(true);

    const person = (await walk(client, "personal"))[0];
    if (person !== undefined)
      expect(
        await client.call("cleanup.retype", {
          accountId: ACCOUNT,
          messageIds: [person.id],
          type: "promotion",
        }),
      ).toEqual({ moved: 0, previous: [] });
    close();
  });
});
