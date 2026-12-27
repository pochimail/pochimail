import { AuthExpired, Offline } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { MailPush } from "@pochimail/mailbox/ports/mail-reader";
import { pollAccounts } from "@pochimail/workflows/jobs/poll-accounts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakePowerMonitor, type FakePowerMonitor } from "../fake-power-monitor.ts";
import { createFakeTimer } from "../fake-timer.ts";
import { createFakeWindowActivity } from "../fake-window-activity.ts";
import { ACCOUNT_1, makeIncomingMessage, WS_A } from "../fixtures.ts";
import { connectImap, createImapHarness } from "./imap-harness.ts";

const MAX_BACKOFF_MS = 300_000;
const FIRST_DELAY_MS = 1_000;
const STABLE_MS = 60_000;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

/** Hidden window: nothing syncs unless the server pushes. */
function poll(push: MailPush) {
  const timer = createFakeTimer();
  const power = createFakePowerMonitor();
  const sync = vi.fn(async () => {});
  const onError = vi.fn();
  const deps = {
    uow: { reads: { accounts: { list: async () => ok([{ id: ACCOUNT_1 }]) } } },
    workspaceId: WS_A,
    syncs: { run: sync },
    events: { subscribe: () => () => {} },
    timer,
    power,
    activity: createFakeWindowActivity("hidden"),
    pushOf: () => push,
    onError,
  };
  cleanups.push(pollAccounts(deps as unknown as Parameters<typeof pollAccounts>[0]));
  return { timer, power, sync, onError };
}

async function idlingAccount() {
  const { server, deps } = await createImapHarness();
  cleanups.push(() => server.close());
  const provider = await connectImap(deps);
  const polled = poll(provider);
  await vi.waitFor(() => expect(server.idling()).toBe(1));
  const sessions = () => server.commands.filter((command) => command === "IDLE").length;
  return { ...polled, server, provider, sessions };
}

const settle = () => new Promise((done) => setTimeout(done, 100));

describe("IMAP IDLE wake-ups", () => {
  it("syncs once when the server says new mail exists", async () => {
    // Guards: new mail waiting for the next poll, or one push syncing several times.
    const { server, provider, sync } = await idlingAccount();
    expect(provider.capabilities.pushWakeups).toBe(true);
    server.add(makeIncomingMessage(1));
    await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
    await settle();
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it("reconnects after a dropped connection, not before the backoff", async () => {
    // Guards: push going silent for good after one network blip, or a busy loop.
    const { server, timer, sessions } = await idlingAccount();
    server.disconnect();
    await settle();
    expect(sessions()).toBe(1);
    timer.advance(1_000);
    await vi.waitFor(() => expect(sessions()).toBe(2));
  });

  it("keeps the backoff bounded while the server stays unreachable", async () => {
    // Guards: retries running hot, or a delay growing until push never returns.
    const watch = vi.fn(async () => err(new Offline()));
    const { timer } = poll({ watch });
    for (let calls = 1; calls <= 15; calls++) {
      await settle();
      expect(watch).toHaveBeenCalledTimes(calls);
      timer.advance(MAX_BACKOFF_MS);
    }
  });

  it("reports a failure that is not just being offline", async () => {
    // Guards: a rejected login retrying forever with nobody told.
    const refused = new AuthExpired();
    const failures = [new Offline(), refused];
    const { timer, onError } = poll({ watch: async () => err(failures.shift() ?? new Offline()) });
    await settle();
    expect(onError).not.toHaveBeenCalled();
    timer.advance(MAX_BACKOFF_MS);
    await settle();
    expect(onError.mock.calls).toEqual([[refused]]);
  });

  it("starts the backoff over after a connection that held", async () => {
    // Guards: one bad morning leaving every later reconnect minutes late.
    let drop: () => void = () => {};
    const held = () =>
      new Promise<Result<void, Offline>>((done) => {
        drop = () => done(err(new Offline()));
      });
    const watch = vi.fn(held);
    const fails = async () => err(new Offline());
    watch.mockImplementationOnce(fails).mockImplementationOnce(fails);
    const { timer } = poll({ watch });
    for (let failed = 1; failed <= 2; failed++) {
      await settle();
      timer.advance(MAX_BACKOFF_MS);
    }
    expect(watch).toHaveBeenCalledTimes(3);
    timer.advance(STABLE_MS);
    drop();
    await settle();
    timer.advance(FIRST_DELAY_MS);
    expect(watch).toHaveBeenCalledTimes(4);
  });

  it.each<[string, (power: FakePowerMonitor) => void, (power: FakePowerMonitor) => void]>([
    ["sleep", (power) => power.sleep(), (power) => power.wake()],
    ["offline", (power) => power.goOffline(), (power) => power.goOnline()],
  ])("closes the connection on %s and reopens it after", async (_, pause, resume) => {
    // Guards: a dead socket held, or retried, while the computer cannot reach the server.
    const { server, timer, power, sessions } = await idlingAccount();
    pause(power);
    await vi.waitFor(() => expect(server.idling()).toBe(0));
    timer.advance(MAX_BACKOFF_MS);
    await settle();
    expect(sessions()).toBe(1);
    resume(power);
    await vi.waitFor(() => expect(server.idling()).toBe(1));
  });
});
