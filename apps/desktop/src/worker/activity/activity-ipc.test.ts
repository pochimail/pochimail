import { ActionId } from "@pochimail/actions/ids";
import { actionLogSchema } from "@pochimail/actions/model/action";
import { StorageError } from "@pochimail/kernel/errors";
import { err, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it, vi } from "vitest";
import {
  ACCOUNT,
  archiveSuggestion,
  idsOf,
  mailbox,
  makeAdapters,
  open,
  pendingSuggestions,
  propose,
  scanned,
} from "#worker/test-support/cleanup-ipc-harness.ts";

describe("activity over the real IPC layer", () => {
  it("a batch appears as one entry per action, newest first and paged, and undo turns it undone (guards a log that shows rows instead of actions)", async () => {
    // Guards: the pending and final rows listed twice, wrong order, or an entry that never reads undone.
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    const history = (await client.call("activity.list", { limit: 200 })).entries;
    const applied = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });

    const all = (await client.call("activity.list", { limit: 200 })).entries;
    expect(all).toHaveLength(history.length + 1);
    expect(all[0]).toMatchObject({
      batchId: applied.batchId,
      kind: "archive",
      messageCount: pick.ids.length,
      accounts: 1,
      outcome: "applied",
      undo: "available",
    });
    const times = all.map((entry) => entry.at);
    expect(times).toEqual([...times].sort().reverse());

    const walked = [];
    let cursor: string | undefined;
    do {
      const page = await client.call("activity.list", { limit: 10, ...(cursor ? { cursor } : {}) });
      walked.push(...page.entries);
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);
    expect(walked).toEqual(all);

    await client.call("cleanup.undo", { batchId: applied.batchId });
    const after = (await client.call("activity.list", { limit: 200 })).entries;
    expect(after[0]).toMatchObject({ outcome: "undone", undo: "unavailable" });
    expect(after[0]?.actionId).toBe(all[0]?.actionId);
    close();
  });

  it("an unsubscribe reports irreversible and a refused or failed action reports so, and the reply carries no mail data (guards an Undo offered for an unsubscribe)", async () => {
    // Guards: an unsubscribe with an Undo button, or an address in the reply.
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    const [latest] = (await client.call("activity.list", { limit: 1 })).entries;
    const refused = actionLogSchema.parse({
      schemaVersion: 1,
      id: "log_00000000-0000-4000-8000-0000000000bb",
      workspaceId: adapters.workspaceId,
      actionId: unwrap(ActionId("act_00000000-0000-4000-8000-0000000000bb")),
      idempotencyKey: "refused",
      outcome: "refused",
      command: { kind: "archive", messageIds: pick.ids },
      inverse: null,
      irreversible: false,
      errorCode: "policy.denied",
      denialReason: "needs-confirmation",
      at: latest?.at,
    });
    expect((await adapters.uow.run((tx) => tx.repositories.actionLog.append(refused))).ok).toBe(
      true,
    );
    spy.failNext = true;
    await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "trash",
      messageIds: pick.ids,
      confirmed: true,
    });

    const reply = await client.call("activity.list", { limit: 200 });
    expect(reply.entries.find((e) => e.kind === "unsubscribe")).toMatchObject({
      outcome: "applied",
      undo: "irreversible",
    });
    expect(reply.entries[0]).toMatchObject({ kind: "trash", outcome: "partial", changedCount: 1 });
    expect(reply.entries[1]).toMatchObject({
      kind: "archive",
      outcome: "refused",
      undo: "unavailable",
    });
    // Provider message ids are opaque; the fixture's happen to look like addresses.
    const serialized = JSON.stringify(reply, (key, value) =>
      key === "messageId" ? undefined : value,
    );
    expect(serialized).not.toContain("@");
    for (const account of mailbox.accounts) expect(serialized).not.toContain(account.address);
    close();
  });

  // Guards: "Couldn't change" with an Undo when nothing changed, or a failed undo shown as a failed action.
  it("a failed action offers no undo, and a failed undo keeps the action applied with its Undo", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    const apply = () =>
      client.call("cleanup.apply", {
        accountId: ACCOUNT,
        kind: "archive",
        messageIds: pick.ids,
        confirmed: true,
      });
    spy.refuseNext = true;
    await apply();
    const failed = (await client.call("activity.list", { limit: 200 })).entries[0];
    expect(failed).toMatchObject({ outcome: "failed", changedCount: 0, undo: "unavailable" });

    const applied = await apply();
    spy.refuseNext = true;
    await client.call("cleanup.undo", { batchId: applied.batchId });
    const after = (await client.call("activity.list", { limit: 200 })).entries[0];
    expect(after).toMatchObject({
      kind: "archive",
      outcome: "applied",
      changedCount: pick.ids.length,
      undoFailed: true,
      undo: "available",
    });
    close();
  });

  // Guards: Activity saying "you stay unsubscribed" after a request that was never sent.
  it("counts no sender as left when the unsubscribe of a batch failed", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    const request = {
      accountId: ACCOUNT,
      messageIds: pick.ids.slice(0, 1),
      batchId: "batch_failed-unsubscribe",
      confirmed: true as const,
    };
    spy.refuseNext = true;
    await client.call("cleanup.apply", { ...request, kind: "unsubscribe" });
    await client.call("cleanup.apply", { ...request, kind: "archive" });
    expect(spy.calls).toEqual(["unsubscribe", "archive"]);
    const [latest] = (await client.call("activity.list", { limit: 200 })).entries;
    expect(latest).toMatchObject({ kind: "archive", outcome: "applied", unsubscribed: 0 });
    close();
  });

  it("entries survive a restart and those of a removed account have no undo (guards a log that forgets or offers an impossible undo)", async () => {
    // Guards: a log held in memory, or an Undo that would reach a provider for an account that is gone.
    const { adapters, spy } = await makeAdapters();
    const first = open(adapters);
    const before = await first.client.call("activity.list", { limit: 200 });
    first.close();

    const gone = actionLogSchema.parse({
      schemaVersion: 1,
      id: "log_00000000-0000-4000-8000-0000000000aa",
      workspaceId: adapters.workspaceId,
      actionId: unwrap(ActionId("act_00000000-0000-4000-8000-0000000000aa")),
      idempotencyKey: "gone",
      outcome: "applied",
      command: { kind: "archive", messageIds: ["removed-1", "removed-2"] },
      inverse: { kind: "unarchive", messageIds: ["removed-1", "removed-2"] },
      irreversible: false,
      at: "2099-01-01T00:00:00.000Z",
    });
    const saved = await adapters.uow.run((tx) => tx.repositories.actionLog.append(gone));
    expect(saved.ok).toBe(true);

    const second = open(adapters);
    const after = await second.client.call("activity.list", { limit: 200 });
    expect(after.entries.slice(1)).toEqual(before.entries);
    expect(after.entries[0]).toMatchObject({
      messageCount: 2,
      accounts: 0,
      outcome: "applied",
      undo: "unavailable",
    });
    expect(
      await second.client.call("cleanup.undo", { actionId: after.entries[0]?.actionId ?? "" }),
    ).toMatchObject({ undone: 0, failed: 1 });
    expect(spy.calls).toEqual([]);
    second.close();
  });

  it("one confirmation on two accounts is one entry, counts a partial failure, undoes on each account only what changed, and then counts only the rest", async () => {
    // Guards: a confirmation listed once per account, an undo sent through the wrong account, or Undo counting what failed.
    const { adapters, spy } = await makeAdapters();
    const { app, client, close } = await scanned(adapters);
    const other = mailbox.accounts[1]?.id ?? "";
    await client.call("scan.start", { accountId: other });
    await app.idle();
    await propose(adapters);
    const suggestions = await pendingSuggestions(adapters);
    const archiveOf = async (accountId: string) => {
      const found = suggestions.find((s) => s.kind === "archive" && s.accountId === accountId);
      if (found === undefined) throw new Error("the fixture proposes no archive here");
      return idsOf(adapters, found.id);
    };
    const [first, second] = [await archiveOf(ACCOUNT), await archiveOf(other)];
    const batchId = "batch_one-confirmation";
    await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: first,
      batchId,
      confirmed: true,
    });
    spy.failNext = true;
    await client.call("cleanup.apply", {
      accountId: other,
      kind: "archive",
      messageIds: second,
      batchId,
      confirmed: true,
    });

    const listed = await client.call("activity.list", { limit: 200 });
    expect(listed.entries.filter((e) => e.batchId === batchId)).toHaveLength(1);
    expect(listed.entries[0]).toMatchObject({
      batchId,
      accounts: 2,
      messageCount: first.length + second.length,
      changedCount: first.length + 1,
      outcome: "partial",
      undo: "available",
    });
    const archived = await client.call("activity.list", { show: "archive" });
    expect(archived.entries[0]?.batchId).toBe(batchId);
    expect(archived.entries.every((e) => e.kind === "archive")).toBe(true);
    expect(archived.counts.archive).toBeGreaterThanOrEqual(first.length + 1);
    expect(listed.entries[0]?.senders.total).toBeGreaterThanOrEqual(1);
    expect(listed.entries[0]?.senders.first.length).toBeLessThanOrEqual(2);

    spy.calls.length = 0;
    expect(await client.call("cleanup.undo", { batchId, accountIds: [other] })).toMatchObject({
      undone: 1,
    });
    expect(spy.calls).toEqual(["unarchive"]);
    const mine = await client.call("activity.list", { accountIds: [ACCOUNT] });
    expect(mine.entries[0]).toMatchObject({ batchId, accounts: 1, outcome: "applied" });
    const rest = await client.call("activity.list", {});
    expect(rest.entries[0]).toMatchObject({
      batchId,
      accounts: 1,
      messageCount: first.length,
      changedCount: first.length,
      outcome: "applied",
      undo: "available",
    });

    expect(await client.call("cleanup.undo", { batchId })).toMatchObject({
      undone: 1,
      alreadyUndone: 1,
    });
    const after = await client.call("activity.list", { limit: 200 });
    expect(after.entries[0]).toMatchObject({ batchId, outcome: "undone", undo: "unavailable" });
    close();
  });

  // Guards: Autopilot's actions read as the user's, or a dropped queued batch asking the user to retry what changed nothing.
  it("marks a rule's batch and hides a withdrawn one only when it changed nothing", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = open(adapters);
    const row = async (n: number, batch: string, outcome: "applied" | "failed") => {
      const messageIds = [`removed-${n}`];
      const entry = actionLogSchema.parse({
        schemaVersion: 1,
        id: `log_00000000-0000-4000-8000-00000000000${n}`,
        workspaceId: adapters.workspaceId,
        actionId: unwrap(ActionId(`act_00000000-0000-4000-8000-00000000000${n}`)),
        idempotencyKey: `rule-${n}`,
        batchId: batch,
        outcome,
        command: { kind: "archive", messageIds },
        inverse: outcome === "applied" ? { kind: "unarchive", messageIds } : null,
        irreversible: false,
        ...(outcome === "failed" ? { errorCode: "operation.cancelled" } : {}),
        at: `2099-01-0${n}T00:00:00.000Z`,
      });
      const saved = await adapters.uow.run((tx) => tx.repositories.actionLog.append(entry));
      expect(saved.ok).toBe(true);
    };
    await row(1, "rule_newsletter_dropped", "failed");
    await row(2, "rule_newsletter_half", "applied");
    await row(3, "rule_newsletter_half", "failed");

    const { entries } = await client.call("activity.list", { limit: 200 });
    expect(entries.filter((e) => e.at.startsWith("2099"))).toMatchObject([
      {
        automatic: true,
        batchId: "rule_newsletter_half",
        outcome: "partial",
        changedCount: 1,
        messageCount: 2,
      },
    ]);
    expect(entries.some((e) => e.batchId === "rule_newsletter_dropped")).toBe(false);
    close();
  });

  // Guards: an offline move missing from Activity, offered again, without a Cancel, or applied after one.
  it("lists an offline move as waiting, stops offering it, and never sends it once cancelled", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    spy.offline = true;
    const applied = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    const listed = async () => (await client.call("activity.list", {})).entries[0];
    expect(await listed()).toMatchObject({
      outcome: "pending",
      messageCount: pick.ids.length,
      undo: "cancellable",
    });
    expect(await client.call("cleanup.cancel", { batchId: applied.batchId })).toEqual({
      cancelled: pick.ids.length,
      kept: 0,
    });
    expect(await listed()).toMatchObject({ outcome: "cancelled", undo: "unavailable" });
    close();
  });

  // Guards: an Undo of one sender moving another's mail, the same email restored twice, or a row that still counts restored mail.
  it("details an action by sender and undoes only the chosen sender, once", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const suggestions = await pendingSuggestions(adapters);
    const ids = [];
    for (const each of suggestions.filter((s) => s.kind === "archive").slice(0, 3))
      ids.push(...(await idsOf(adapters, each.id)));
    const { batchId } = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: ids,
      confirmed: true,
    });
    const detail = () => client.call("activity.detail", { batchId });
    const before = (await detail()).senders;
    expect(before.length).toBeGreaterThan(1);
    expect(before.reduce((sum, s) => sum + s.emails, 0)).toBe(ids.length);
    for (const account of mailbox.accounts)
      expect(JSON.stringify(before)).not.toContain(account.address);
    const [chosen, ...others] = before;
    if (chosen === undefined) throw new Error("no sender");
    const senders = [{ accountId: chosen.accountId, senderKey: chosen.senderKey }];

    const [acted] = (await client.call("activity.list", { limit: 1 })).entries;
    spy.calls.length = 0;
    const [first, again] = await Promise.all([
      client.call("cleanup.undo", { batchId, senders }),
      client.call("cleanup.undo", { batchId, senders }),
    ]);
    expect(first).toMatchObject({ undone: 1, emailsUndone: chosen.emails, emailsRemaining: 0 });
    expect(again).toMatchObject({ undone: 0, alreadyUndone: 1, emailsUndone: 0 });
    expect(spy.calls).toEqual(["unarchive"]);

    expect((await detail()).senders).toEqual([
      { ...chosen, undone: chosen.emails, undo: "unavailable" },
      ...others,
    ]);
    const [row] = (await client.call("activity.list", { limit: 1 })).entries;
    expect(row).toMatchObject({
      outcome: "applied",
      restored: chosen.emails,
      at: acted?.at,
      messageCount: ids.length - chosen.emails,
      changedCount: ids.length - chosen.emails,
      undo: "available",
    });
    close();
  });

  // Guards: a half-finished untrash shown as if nothing came back.
  it("counts the emails a stopped undo already restored, and finishes with the rest", async () => {
    const { adapters, spy } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    const { batchId } = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "trash",
      messageIds: pick.ids,
      confirmed: true,
    });
    const rest = pick.ids.length - 1;
    spy.failNext = true;
    expect(await client.call("cleanup.undo", { batchId })).toMatchObject({
      failed: 1,
      emailsUndone: 1,
      emailsRemaining: rest,
    });
    const [row] = (await client.call("activity.list", { limit: 1 })).entries;
    expect(row).toMatchObject({ changedCount: rest, undoFailed: true, undo: "available" });

    expect(await client.call("cleanup.undo", { batchId })).toMatchObject({
      undone: 1,
      emailsUndone: rest,
      emailsRemaining: 0,
    });
    close();
  });

  // Guards: the first-time view reading another account's actions, or failing the reply for a scope with none.
  it("activity.started answers for the whole log and for one account", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    expect(await client.call("activity.started", {})).toEqual({ started: true });
    expect(await client.call("activity.started", { accountIds: [ACCOUNT] })).toEqual({
      started: true,
    });
    expect(await client.call("activity.started", { accountIds: ["no-such-account"] })).toEqual({
      started: false,
    });
    close();
  });

  // Guards: the list reading the mail of every action one message at a time, which froze it on a long history.
  it("lists and details actions without reading messages one by one", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    const { batchId } = await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    const single = vi.spyOn(adapters.uow.reads.messages, "get");
    const listed = await client.call("activity.list", {});
    const detail = await client.call("activity.detail", { batchId });
    expect(listed.entries[0]?.senders.total).toBeGreaterThan(0);
    expect(detail.senders.length).toBe(listed.entries[0]?.senders.total);
    expect(single).not.toHaveBeenCalled();
    close();
  });

  // Guards: a failed sender read showing as a list with senders silently missing.
  it("rejects the list when senders cannot be read", async () => {
    const { adapters } = await makeAdapters();
    const { client, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters);
    await client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    vi.spyOn(adapters.uow.reads.messages, "listSenderKeys").mockResolvedValue(
      err(new StorageError()),
    );
    await expect(client.call("activity.list", {})).rejects.toMatchObject({
      code: "HANDLER_FAILED",
    });
    close();
  });
});
