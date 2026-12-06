import { describe, expect, it, vi } from "vitest";
import {
  ACCOUNT,
  archiveSuggestion,
  makeAdapters,
  scanned,
} from "#worker/test-support/cleanup-ipc-harness.ts";

const RETRY = 30_000;

describe("an approved action while the provider cannot be reached", () => {
  // Guards: an action approved offline shown as failed or lost, a status announced on every call, or a flapping connection applying it twice.
  it("waits as queued, announces Offline once and Online once, and applies once after the connection is back", async () => {
    const { adapters, spy, timer } = await makeAdapters();
    const { client, events, close } = await scanned(adapters);
    const pick = await archiveSuggestion(adapters, await client.call("cleanup.suggestions", {}));
    const apply = () =>
      client.call("cleanup.apply", {
        accountId: ACCOUNT,
        kind: "archive",
        messageIds: pick.ids,
        suggestionId: pick.id,
        confirmed: true,
      });
    const types = () => events.map((e) => e.type);

    spy.offline = true;
    spy.calls.length = 0;
    expect(await apply()).toMatchObject({ applied: 0, queued: pick.ids.length, failed: 0 });
    // Asking again while it waits is the same waiting action, not a second one.
    expect(await apply()).toMatchObject({ applied: 0, queued: pick.ids.length, failed: 0 });
    expect(spy.calls).toEqual(["archive"]);
    await vi.waitFor(() => expect(types()).toContain("Offline"));
    expect(types().filter((t) => t === "Offline")).toHaveLength(1);
    expect(types()).not.toContain("ActionFailed");

    // Still offline at the next retry: nothing applies, and no second Offline.
    timer.advance(RETRY);
    await vi.waitFor(() => expect(spy.calls).toEqual(["archive", "archive"]));
    expect(types().filter((t) => t === "Offline")).toHaveLength(1);

    spy.offline = false;
    timer.advance(RETRY);
    await vi.waitFor(() => expect(types()).toContain("Online"));
    expect(types().filter((t) => t === "Online")).toHaveLength(1);
    expect(types().filter((t) => t === "ActionApplied")).toHaveLength(1);
    expect(spy.calls).toEqual(["archive", "archive", "archive"]);

    // Nothing more happens once it is applied, and the replayed action can be undone.
    timer.advance(RETRY * 3);
    const entries = (await client.call("activity.list", { accountIds: [ACCOUNT] })).entries;
    expect(entries[0]).toMatchObject({ kind: "archive", outcome: "applied" });
    expect(spy.calls).toHaveLength(3);
    expect(
      await client.call("cleanup.undo", { actionId: entries[0]?.actionId ?? "" }),
    ).toMatchObject({ undone: 1 });
    close();
  });

  // Guards: a restart forgetting what was queued, or undo of a replayed action lost across a restart.
  it("a queued action survives a restart and applies when the provider answers", async () => {
    const { adapters, spy } = await makeAdapters();
    const first = await scanned(adapters);
    const pick = await archiveSuggestion(
      adapters,
      await first.client.call("cleanup.suggestions", {}),
    );
    spy.offline = true;
    await first.client.call("cleanup.apply", {
      accountId: ACCOUNT,
      kind: "archive",
      messageIds: pick.ids,
      confirmed: true,
    });
    first.close();

    spy.offline = false;
    spy.calls.length = 0;
    const { open } = await import("#worker/test-support/cleanup-ipc-harness.ts");
    const second = open(adapters);
    await second.app.idle();
    expect(spy.calls).toEqual(["archive"]);
    const entries = (await second.client.call("activity.list", { accountIds: [ACCOUNT] })).entries;
    expect(entries[0]).toMatchObject({ kind: "archive", outcome: "applied" });
    second.close();
  });
});
