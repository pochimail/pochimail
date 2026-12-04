import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { createInMemoryLearnedRules } from "@pochimail/classification/testing/in-memory-learned-rules";
import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { ACCOUNT, makeAdapters, type Spy, scanned } from "../test-support/cleanup-ipc-harness.ts";

type Client = Awaited<ReturnType<typeof scanned>>["client"];

const walk = async (client: Client, type: (typeof EMAIL_TYPES)[number]) => {
  const items = [];
  let cursor: string | undefined;
  do {
    const page = await client.call("review.senders", {
      accountIds: [ACCOUNT],
      type,
      ...(cursor === undefined ? {} : { cursor }),
    });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);
  return items;
};

/** The ids of every email of these senders, as the actions ask for them. */
const idsOf = async (
  client: Client,
  type: (typeof EMAIL_TYPES)[number],
  senders: { senderKey: string }[],
) =>
  (
    await client.call("review.senderMessages", {
      accountId: ACCOUNT,
      type,
      senderKeys: senders.map((s) => s.senderKey),
    })
  ).messageIds;

describe("review lists over the real IPC layer (#133)", () => {
  // Guards: a section page that lists individual emails, or whose senders do not add up to the sidebar count.
  it("each type lists one row per sender, adding up to the sidebar count, and people mail is never pickable", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const counts = await client.call("mailbox.types", { accountIds: [ACCOUNT] });
    for (const type of EMAIL_TYPES) {
      const items = await walk(client, type);
      expect(items.reduce((sum, item) => sum + item.emails, 0)).toBe(counts[type]);
      expect(new Set(items.map((item) => item.senderKey)).size).toBe(items.length);
      if (type === "personal") expect(items.every((item) => item.protectedMail)).toBe(true);
    }
    close();
  });

  // Guards: one company listed once per address (the same sender shown three times), or an index that stores more than a domain.
  it("learns each sender's domain once, after which a company is one row and its emails still add up", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const before = await walk(client, "newsletter");
    expect(before.every((row) => row.senderKey.startsWith("s:"))).toBe(true);
    let learned = 0;
    for (let n = 1; n > 0; ) {
      n = (await client.call("review.indexSenders", { accountId: ACCOUNT })).indexed;
      learned += n;
    }
    expect(learned).toBeGreaterThan(0);
    const after = await walk(client, "newsletter");
    expect(after.length).toBeLessThanOrEqual(before.length);
    expect(after.reduce((sum, row) => sum + row.emails, 0)).toBe(
      before.reduce((sum, row) => sum + row.emails, 0),
    );
    expect(after.every((row) => row.domain !== null && row.senderKey === `d:${row.domain}`)).toBe(
      true,
    );
    expect(new Set(after.map((row) => row.domain)).size).toBe(after.length);
    expect(
      (await client.call("review.summary", { accountIds: [ACCOUNT] })).types.length,
    ).toBeGreaterThan(0);
    close();
  });

  // Guards: an email with a protecting signal offered as pickable, or a label that cannot be undone at the provider.
  it("flags protected mail from stored signals, and a label applies and undoes through the provider", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const items = await walk(client, "newsletter");
    const [one] = items.filter((item) => !item.protectedMail);
    if (one === undefined) throw new Error("the fixture has no free sender");
    const ids = (await idsOf(client, "newsletter", [one])).slice(0, 2);
    expect(ids.length).toBe(2);
    const applied = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "label",
      label: "Travel",
      messageIds: ids,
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

    const keptIds = await idsOf(client, "newsletter", [kept]);
    expect(await client.call("cleanup.keep", { accountId: ACCOUNT, messageIds: keptIds })).toEqual({
      kept: 1,
    });
    const refused = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "unsubscribe",
      messageIds: keptIds,
      confirmed: true,
    });
    expect(refused).toMatchObject({ applied: 0, refused: keptIds.length });
    expect(
      (await walk(client, "newsletter")).find((item) => item.senderKey === kept.senderKey)?.kept,
    ).toBe(true);
    expect(spy.calls).toEqual([]);

    const other = (await walk(client, "newsletter")).find((i) => !i.kept && !i.protectedMail);
    if (other === undefined) throw new Error("the fixture has no second sender");
    const otherIds = await idsOf(client, "newsletter", [other]);
    const done = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "unsubscribe",
      messageIds: otherIds,
      confirmed: true,
    });
    expect(done).toMatchObject({ applied: otherIds.length, failed: 0 });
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
    await client.call("cleanup.keep", {
      accountId: ACCOUNT,
      messageIds: await idsOf(client, "newsletter", [item]),
    });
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

  // Guards: archived or trashed mail staying in the lists, the sidebar and the Overview's cleanable counts, or not coming back on Undo.
  it("archived and trashed senders leave the list, the sidebar and the Overview, and Undo brings them back", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const cleanable = async (type: "newsletter" | "promotion") =>
      (await client.call("overview.get", {})).cleanable.find((c) => c.category === type)?.count ??
      0;
    for (const [type, kind] of [
      ["newsletter", "archive"],
      ["promotion", "trash"],
    ] as const) {
      const [item] = (await walk(client, type)).filter((i) => !i.protectedMail);
      if (item === undefined) throw new Error("the fixture has no free sender");
      const ids = await idsOf(client, type, [item]);
      const listed = (await walk(client, type)).length;
      const sidebar = (await client.call("mailbox.types", { accountIds: [ACCOUNT] }))[type];
      const offered = await cleanable(type);

      const done = await client.call("cleanup.apply", {
        accountId: ACCOUNT,
        kind,
        messageIds: ids,
        confirmed: true,
      });
      expect(done.applied).toBe(ids.length);
      expect((await walk(client, type)).some((i) => i.senderKey === item.senderKey)).toBe(false);
      expect((await client.call("mailbox.types", { accountIds: [ACCOUNT] }))[type]).toBe(
        sidebar - ids.length,
      );
      expect(await cleanable(type)).toBeLessThan(offered);

      await client.call("cleanup.undo", { batchId: done.batchId });
      expect(await walk(client, type)).toHaveLength(listed);
      expect((await client.call("mailbox.types", { accountIds: [ACCOUNT] }))[type]).toBe(sidebar);
      expect(await cleanable(type)).toBe(offered);
    }
    close();
  });

  // Guards: a recommendation whose list holds a different number of emails than the Overview shows for it, or a filter that is ignored.
  it("every recommendation's list holds as many emails as the Overview shows", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const overview = await client.call("overview.get", {});
    const shown = {
      waiting: overview.waiting,
      deadlines: overview.deadlines,
      important: overview.important,
      unsubscribe: overview.cleanable.find((c) => c.category === "newsletter")?.count ?? 0,
      delete: overview.cleanable.find((c) => c.category === "promotion")?.count ?? 0,
      archive: overview.cleanable.find((c) => c.category === "notification")?.count ?? 0,
    };
    const cleaning = {
      unsubscribe: "newsletter",
      delete: "promotion",
      archive: "notification",
    } as const;
    for (const [review, count] of Object.entries(shown) as [keyof typeof shown, number][]) {
      const types = review in cleaning ? [cleaning[review as keyof typeof cleaning]] : EMAIL_TYPES;
      let total = 0;
      for (const type of types) {
        const page = await client.call("review.senders", { accountIds: [ACCOUNT], type, review });
        total += page.total;
        expect(page.items.reduce((sum, item) => sum + item.emails, 0)).toBe(page.total);
      }
      expect([review, total]).toEqual([review, count]);
    }
    close();
  });

  // Guards: an unsure email offered or acted on through a recommendation (ADR 0012), or a row that shows more than the action reaches.
  it("a recommendation's row shows, and its emails reach, only the sure mail of the sender", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const lists = [
      ["promotion", "delete"],
      ["notification", "archive"],
      ["newsletter", "unsubscribe"],
    ] as const;
    let tried = 0;
    for (const [type, review] of lists) {
      const [row] = (
        await client.call("review.senders", { accountIds: [ACCOUNT], type, review })
      ).items.filter((item) => item.emails > 1);
      if (row === undefined) continue;
      tried += 1;
      const ask = (filter?: typeof review) =>
        client.call("review.senderMessages", {
          accountId: ACCOUNT,
          type,
          senderKeys: [row.senderKey],
          ...(filter === undefined ? {} : { review: filter }),
        });
      const before = (await ask(review)).messageIds;
      expect(before).toHaveLength(row.emails);

      const doubted = unwrap(
        await adapters.uow.reads.derived.get(adapters.workspaceId, before[0] as never),
      );
      await adapters.uow.run((tx) =>
        tx.repositories.derived.save({ ...doubted, confidence: UNSURE_BELOW - 0.01 }),
      );

      const after = (await ask(review)).messageIds;
      expect([...after].sort()).toEqual(before.filter((id) => id !== doubted.messageId).sort());
      const [now] = (
        await client.call("review.senders", { accountIds: [ACCOUNT], type, review })
      ).items.filter((item) => item.senderKey === row.senderKey);
      expect(now?.emails).toBe(after.length);
      expect((await ask()).messageIds).toContain(doubted.messageId);
    }
    expect(tried).toBeGreaterThan(0);
    close();
  });

  // Guards: a move that leaves the row in its old list or the sidebar count, teaches nothing, moves people mail, or cannot be undone.
  it("moves emails to another type, teaches the sender, never moves people mail, and moving back restores them", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const [item] = (await walk(client, "newsletter")).filter((i) => !i.protectedMail);
    if (item === undefined) throw new Error("the fixture has no newsletters");
    const ids = await idsOf(client, "newsletter", [item]);
    const before = await client.call("mailbox.types", { accountIds: [ACCOUNT] });

    const moved = await client.call("cleanup.retype", {
      accountId: ACCOUNT,
      messageIds: ids,
      type: "promotion",
    });
    expect(moved.moved).toBe(ids.length);
    expect(moved.previous).toEqual([
      { type: "newsletter", messageIds: expect.arrayContaining(ids) },
    ]);
    const stays = (await walk(client, "newsletter")).some((i) => i.senderKey === item.senderKey);
    expect(stays).toBe(false);
    const there = (await walk(client, "promotion")).find((i) => i.senderKey === item.senderKey);
    expect(there?.emails).toBe(ids.length);
    const after = await client.call("mailbox.types", { accountIds: [ACCOUNT] });
    expect([after.newsletter, after.promotion]).toEqual([
      before.newsletter - ids.length,
      before.promotion + ids.length,
    ]);

    await client.call("cleanup.retype", {
      accountId: ACCOUNT,
      messageIds: ids,
      type: "newsletter",
    });
    expect((await walk(client, "newsletter")).some((i) => i.senderKey === item.senderKey)).toBe(
      true,
    );

    const person = (await walk(client, "personal"))[0];
    if (person !== undefined)
      expect(
        await client.call("cleanup.retype", {
          accountId: ACCOUNT,
          messageIds: await idsOf(client, "personal", [person]),
          type: "promotion",
        }),
      ).toEqual({ moved: 0, previous: [] });
    close();
  });
});
