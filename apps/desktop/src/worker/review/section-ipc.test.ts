import { describe, expect, it } from "vitest";
import { SENDER_VOLUME_WEEKS } from "#shared/ipc/review-contract.ts";
import { ACCOUNT, makeAdapters, open, scanned } from "#worker/test-support/cleanup-ipc-harness.ts";

type Client = Awaited<ReturnType<typeof scanned>>["client"];
type Confidence = "sure" | "call" | "kept" | "protected";

const groupOf = async (
  client: Client,
  type: "newsletter" | "promotion" | "transactional",
  confidence: Confidence,
) => {
  const items = [];
  let cursor: string | undefined;
  do {
    const page = await client.call("review.senders", {
      accountIds: [ACCOUNT],
      type,
      confidence,
      ...(cursor === undefined ? {} : { cursor }),
    });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);
  return items;
};

describe("a cleanup section over the real IPC layer", () => {
  // Guards: a section read failing while a scan writes (the worker answered nothing until the scan ended, so the call timed out).
  // The read waits for the next turn of the event loop, as a message from the window does, without timing a port's delivery.
  it("answers a section read while the scan is still storing mail", async () => {
    const { adapters } = await makeAdapters();
    const { app, close } = open(adapters);
    let scanning = true;
    await app.handlers.procedures["scan.start"]?.({ accountId: ACCOUNT });
    const scanned = app.idle().then(() => {
      scanning = false;
    });
    const read = await new Promise<{ scanning: boolean; emails: number | undefined }>((resolve) =>
      setImmediate(async () => {
        const section = await app.handlers.procedures["review.section"]?.({
          accountIds: [ACCOUNT],
          type: "promotion",
        });
        resolve({ scanning, emails: section?.sure.emails });
      }),
    );
    expect(read.scanning).toBe(true);
    expect(read.emails).toBeGreaterThanOrEqual(0);
    await scanned;
    close();
  });

  // Guards: Pochi’s line or the plan bar counting senders or mail the groups do not show, or a confidence read from filtered mail.
  it("review.section adds up exactly what each confidence group lists", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const section = await client.call("review.section", {
      accountIds: [ACCOUNT],
      type: "newsletter",
    });
    for (const confidence of ["sure", "call", "kept", "protected"] as const) {
      const rows = await groupOf(client, "newsletter", confidence);
      expect(rows.every((r) => r.confidence === confidence)).toBe(true);
      expect([rows.length, rows.reduce((sum, r) => sum + r.emails, 0)]).toEqual([
        section[confidence].senders,
        section[confidence].emails,
      ]);
    }
    expect(section.sure.senders).toBeGreaterThan(0);
    await expect(
      client.call("review.senders", {
        accountIds: [ACCOUNT],
        type: "newsletter",
        confidence: "sure",
        review: "archive",
      }),
    ).rejects.toThrow();
    close();
  });

  // Guards: "act on all sure" reaching a sender the person took out, failing past 1,000 left-out senders, or moving a different number than it showed.
  it("acting on every sure sender moves exactly the emails shown, and an excepted sender is left out", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const rows = await groupOf(client, "promotion", "sure");
    const shown = rows.reduce((sum, r) => sum + r.actionableEmails, 0);
    const ofSure = (except: string[]) =>
      client.call("review.senderMessages", {
        accountId: ACCOUNT,
        type: "promotion",
        confidence: "sure",
        except,
      });
    expect((await ofSure(rows.map((r) => r.senderKey))).messageIds).toEqual([]);
    const many = Array.from({ length: 2_000 }, (_, i) => `s:none-${i}`);
    expect((await ofSure(many)).messageIds).toHaveLength(shown);
    const found = await ofSure([]);
    expect([found.messageIds.length, found.more]).toEqual([shown, false]);
    expect(shown).toBeGreaterThan(0);
    const done = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: found.messageIds,
      confirmed: true,
    });
    expect(done).toMatchObject({ applied: shown, refused: 0, failed: 0 });
    expect(await groupOf(client, "promotion", "sure")).toEqual([]);
    close();
  });

  // Guards: a protected sender picked by hand and confirmed whose protected emails stay behind, or move without that confirmation (ADR 0012).
  it("a protected sender's protected emails move only when the person confirmed picking it", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const [sender] = await groupOf(client, "transactional", "protected");
    if (sender === undefined) throw new Error("the fixture has no protected sender");
    const { messageIds } = await client.call("review.senderMessages", {
      accountId: ACCOUNT,
      type: "transactional",
      senderKeys: [sender.senderKey],
    });
    expect(messageIds).toHaveLength(sender.emails);
    const actionable = await client.call("review.senderMessages", {
      accountId: ACCOUNT,
      type: "transactional",
      senderKeys: [sender.senderKey],
      actionableOnly: true,
    });
    expect(actionable.messageIds).toHaveLength(sender.actionableEmails);

    const asked = { accountId: ACCOUNT, kind: "archive", messageIds, confirmed: true } as const;
    const refused = await client.call("cleanup.apply", asked);
    expect(refused.refused).toBeGreaterThan(0);
    await client.call("cleanup.undo", { batchId: refused.batchId });
    const done = await client.call("cleanup.apply", { ...asked, includeProtected: true });
    expect(done).toMatchObject({ applied: sender.emails, refused: 0 });
    await client.call("cleanup.undo", { batchId: done.batchId });
    expect(
      (await groupOf(client, "transactional", "protected")).find(
        (r) => r.senderKey === sender.senderKey,
      )?.emails,
    ).toBe(sender.emails);
    close();
  });

  // Guards: a sender chart with a different number of weeks, or one that counts more mail than the sender holds.
  it("review.senderVolume gives one sender's emails per week", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const [sender] = await groupOf(client, "newsletter", "sure");
    if (sender === undefined) throw new Error("the fixture has no sure newsletter");
    const { weeks } = await client.call("review.senderVolume", {
      accountId: ACCOUNT,
      type: "newsletter",
      senderKey: sender.senderKey,
    });
    expect(weeks).toHaveLength(SENDER_VOLUME_WEEKS);
    expect(weeks.reduce((sum, n) => sum + n, 0)).toBeLessThanOrEqual(sender.emails);
    close();
  });
});
