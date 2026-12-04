import { createCancelSource } from "@pochimail/kernel/common";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { DetectSignals } from "../use-cases/detect-signals.ts";
import { RefreshSignals } from "../use-cases/refresh-signals.ts";
import { ACCOUNT_1, live, WS_A } from "./samples.ts";
import { ago, DAY, idOf, type SignalsHarness } from "./signals-harness.ts";

const refresh = (h: SignalsHarness, signal = live()) =>
  new RefreshSignals({ uow: h.uow, clock: h.clock, pause: async () => {} }).execute(
    { workspaceId: WS_A, accountId: ACCOUNT_1 },
    signal,
  );

const kindsOf = async (h: SignalsHarness, n: number) =>
  unwrap(await h.uow.reads.signals.listForMessages(WS_A, [idOf(n)])).map((s) => s.kind);

const announced = async (h: SignalsHarness) =>
  ((await h.snapshot()) as { outbox: { event: { id: string; type: string } }[] }).outbox
    .map((o) => o.event)
    .filter((e) => e.type === "SignalDetected")
    .map((e) => e.id);

const refreshChecks: readonly Check<SignalsHarness>[] = [
  // Guards: stored signals that stay as they were detected while mail ages (a reply nag that never ends, an old unopened email never offered), churning rows, or repeated announcements.
  check(
    "refreshing re-detects the age-based signals as the clock moves, writes only what changed and announces only new kinds",
    async (h) => {
      await h.seed({
        1: {
          category: "personal",
          message: { from: "alice@example.com", receivedAt: ago(h, DAY) },
        },
        2: { category: "newsletter", message: { receivedAt: ago(h, 25 * DAY) } },
      });
      unwrap(
        await new DetectSignals({ uow: h.uow, clock: h.clock }).execute(
          { workspaceId: WS_A, accountId: ACCOUNT_1, messageIds: [idOf(1), idOf(2)] },
          live(),
        ),
      );
      expect(await kindsOf(h, 1)).toContain("needs-reply");
      expect(await kindsOf(h, 2)).not.toContain("old-never-opened");
      const detected = await announced(h);

      h.clock.advance(15 * DAY);
      expect(unwrap(await refresh(h)).changed).toBe(2);
      expect(await kindsOf(h, 1)).not.toContain("needs-reply");
      expect(await kindsOf(h, 2)).toContain("old-never-opened");
      expect(await announced(h)).toEqual([...detected, "signal:msg-2:old-never-opened"]);

      const rows = JSON.stringify(((await h.snapshot()) as Record<string, unknown>).signals);
      expect(unwrap(await refresh(h)).changed).toBe(0);
      expect(JSON.stringify(((await h.snapshot()) as Record<string, unknown>).signals)).toBe(rows);
      expect(await announced(h)).toHaveLength(detected.length + 1);
    },
  ),
  // Guards: signals invented for mail the classifier has not answered yet, or a walk that skips or repeats a page.
  check(
    "listDecided pages through the decided mail in id order and leaves undecided mail out",
    async (h) => {
      await h.seed({ 1: {}, 2: { derived: null }, 3: {}, 4: {}, 5: {} });
      const page = async (after: number | undefined, limit: number) =>
        unwrap(
          await h.uow.reads.signalFacts.listDecided(
            WS_A,
            ACCOUNT_1,
            after === undefined ? undefined : idOf(after),
            limit,
          ),
        );
      expect(await page(undefined, 2)).toEqual([idOf(1), idOf(3)]);
      expect(await page(3, 2)).toEqual([idOf(4), idOf(5)]);
      expect(await page(5, 2)).toEqual([]);
    },
  ),
  // Guards: a stopped refresh that still writes.
  check("a refresh that was cancelled writes nothing", async (h) => {
    await h.seed({ 1: { category: "personal", message: { receivedAt: ago(h, DAY) } } });
    const cancel = createCancelSource();
    cancel.abort();
    const done = await refresh(h, cancel.signal);
    expect(done.ok ? "ok" : done.error.code).toBe("operation.cancelled");
    expect(await kindsOf(h, 1)).toEqual([]);
  }),
];

/** What keeps the stored signals current, shared by both stores. */
export function refreshSignalsContract(make: () => SignalsHarness | Promise<SignalsHarness>): void {
  registerContract("Refresh signals", refreshChecks, make);
}
