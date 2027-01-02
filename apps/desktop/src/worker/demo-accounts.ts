import type { Account } from "@pochimail/accounts/model/account";
import type { MailSignIn } from "@pochimail/accounts/ports/mail-sign-in";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import { ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
import { RemoveAccount } from "@pochimail/accounts/use-cases/remove-account";
import type { CancelSignal } from "@pochimail/kernel/common";
import { err, ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { ANY_SERVER, offered } from "@pochimail/providers/registry";
import { type PasswordAccounts, registrationIdOf } from "#providers/adapters.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { createAccountProcedures } from "./accounts/account-procedures.ts";
import { scanStarter } from "./accounts/start-scan.ts";
import type { WorkerAdapters, WorkerApp } from "./app.ts";

/** How long the simulated provider page takes to answer, long enough to see it and cancel. */
const DEMO_SIGN_IN_MS = 2_000;

const answered = (timer: Timer, signal: CancelSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      stop();
      signal.removeEventListener("abort", done);
      resolve();
    };
    const stop = timer.set(done, DEMO_SIGN_IN_MS);
    signal.addEventListener("abort", done, { once: true });
  });

/** The service an address belongs to, as the app's own password form finds it. */
const presetOf = (address: string): ReturnType<PasswordAccounts["preset"]> => {
  const id = registrationIdOf({ provider: ANY_SERVER.id, address } as Account);
  return {
    provider:
      id === ANY_SERVER.id ? null : (id as ReturnType<PasswordAccounts["preset"]>["provider"]),
  };
};

/**
 * The real account procedures over the demo's adapters. Only the provider's sign-in page is
 * simulated: it answers after a moment, each time with an account that is not connected yet.
 */
export function createDemoAccounts(deps: {
  readonly app: WorkerApp;
  readonly adapters: WorkerAdapters;
  readonly secrets: SecretStore;
  /** The fixture's accounts: the first connect of their provider gives them, with their data. */
  readonly seeded: readonly Account[];
  readonly signedOut: boolean;
  readonly timer: Timer;
  readonly logger: Logger;
}): Handlers["procedures"] {
  const { app, adapters, secrets, seeded, timer, logger } = deps;
  const { uow, workspaceId, clock } = adapters;
  const connected = async () => {
    const listed = await uow.reads.accounts.list(workspaceId);
    if (!listed.ok) throw listed.error;
    return listed.value;
  };
  const freeAddress = async (provider: string): Promise<string> => {
    const taken = new Set((await connected()).map((account) => account.address));
    const fixture = seeded.find((each) => each.provider === provider && !taken.has(each.address));
    if (fixture !== undefined) return fixture.address;
    const domain = seeded.find((each) => each.provider === provider)?.address.split("@")[1];
    for (let n = 2; ; n += 1) {
      const address = `pochi.demo${n}@${domain}`;
      if (!taken.has(address)) return address;
    }
  };
  /** The account being signed in again: its own address is the only right answer. */
  let expected: string | undefined;
  let signingIn: string | undefined;
  const signInOf = (provider: string): MailSignIn => ({
    revoke: async () => ok(undefined),
    signIn: async (request, signal) => {
      const again = expected;
      await answered(timer, signal);
      if (signal.aborted) return err({ reason: "cancelled" });
      signingIn =
        request.kind === "password" ? request.address : (again ?? (await freeAddress(provider)));
      return ok({ address: signingIn, credentials: "demo" });
    },
  });
  const connectAccount = new ConnectAccount({
    uow,
    secrets,
    clock,
    ids: {
      // A fixture account keeps its id, which its documents and history are filed under.
      next: (prefix) =>
        seeded.find((each) => each.address === signingIn)?.id ?? `${prefix}_${crypto.randomUUID()}`,
    },
  });
  const procedures = createAccountProcedures({
    workspaceId,
    uow,
    logger,
    signInOf,
    connectAccount,
    removeAccount: new RemoveAccount({
      uow,
      secrets,
      clock,
      revoker: { revoke: async () => ok(undefined) },
    }),
    available: offered(() => true),
    passwords: {
      preset: presetOf,
      server: async ({ address }) => ({ ...presetOf(address), server: null }),
    },
    startScan: scanStarter(app),
    awaitsChoice: app.awaitsChoice,
    deliverEvents: app.deliverEvents,
    forgetTokens: () => undefined,
    stopScans: app.stopScans,
    forgetAccount: app.forgetAccount,
    emit: app.emitAppEvent,
    // The demo shows no page outside the app.
    openBrowser: async () => undefined,
    emailApps: { hasMailApp: async () => true, open: async () => true },
    messageLink: async () => ok({ messageId: null }),
    webmailOf: () => undefined,
  });
  let stale = deps.signedOut ? seeded.at(-1)?.id : undefined;
  const appState = app.handlers.procedures["app.state"];
  return {
    ...procedures,
    "app.state": async (input) => {
      const state = await appState?.(input);
      if (state === undefined) throw new Error("app.state has no handler");
      const expired = (await connected()).find((account) => account.id === stale);
      return {
        ...state,
        demo: true,
        ...(expired === undefined
          ? {}
          : {
              needsReauth: [
                { accountId: expired.id, provider: expired.provider, reason: "auth-expired" },
              ],
            }),
      };
    },
    "accounts.reconnect": async (input) => {
      expected = (await connected()).find(({ id }) => id === input.accountId)?.address;
      try {
        const outcome = await procedures["accounts.reconnect"]?.(input);
        if (outcome === undefined) throw new Error("accounts.reconnect has no handler");
        if (outcome.status === "reconnected" && input.accountId === stale) stale = undefined;
        return outcome;
      } finally {
        expected = undefined;
      }
    },
  };
}
