import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { offered } from "#providers/registry.ts";
import {
  DEMO_PACED_PAGE_SIZE,
  type DemoScale,
  demoDocuments,
  demoFirstRun,
  demoScanPaceMs,
  demoSignedOut,
} from "#shared/demo.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { createWorkerApp } from "./app.ts";
import { createDemoFolderWriter, withDemoOsCalls } from "./demo-os-calls.ts";
import { createFixtureAdapters } from "./fixture-adapters.ts";

const withDemoConnect = (demo: Handlers, firstRun: boolean, signedOut: boolean): Handlers => {
  let connected = !firstRun;
  const removed = new Set<string>();
  const list = async (): Promise<
    Awaited<ReturnType<NonNullable<Handlers["procedures"]["accounts.list"]>>>
  > =>
    connected
      ? ((await demo.procedures["accounts.list"]?.(undefined)) ?? []).filter(
          (account) => !removed.has(account.id),
        )
      : [];
  return {
    ...demo,
    procedures: {
      ...demo.procedures,
      "storage.state": () => ({ damaged: false }),
      "accounts.list": list,
      "accounts.providers": () => ({ available: offered(() => true) }),
      "accounts.openPasswordPage": () => undefined,
      "accounts.openableEmail": async () => (await list()).map(({ id }) => id),
      "accounts.openEmail": () => ({ opened: true }),
      "sync.now": async (input) =>
        (await list()).length > 0
          ? ((await demo.procedures["sync.now"]?.(input)) ?? { results: [] })
          : { results: [] },
      "app.state": async () => ({
        status: "ready" as const,
        hasConnectedAccount: (await list()).length > 0,
        needsReauth: signedOut
          ? (await list())
              .slice(-1)
              .map((account) => ({ accountId: account.id, provider: account.provider }))
          : [],
      }),
      "accounts.connect": async () => {
        const status = connected && removed.size === 0 ? "already-connected" : "connected";
        connected = true;
        removed.clear();
        const [first] = await list();
        return first === undefined
          ? { status: "failed" as const, reason: "unknown" as const }
          : { status, accountId: first.id };
      },
      "accounts.remove": async ({ accountId }) => {
        if (!(await list()).some((account) => account.id === accountId))
          return { status: "failed" as const, reason: "not-found" as const };
        removed.add(accountId);
        return { status: "removed" as const, remoteRevoked: true };
      },
    },
  };
};

export type DemoDeps = Pick<
  Parameters<typeof createFixtureAdapters>[0],
  "timer" | "logger" | "classifier"
> &
  Required<Pick<Parameters<typeof createWorkerApp>[0], "power" | "activity">> & {
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly postMessage: (message: unknown) => void;
  };

export const createDemoHandlers = async (scale: DemoScale, deps: DemoDeps): Promise<Handlers> => {
  const { env, timer, logger, classifier, power, activity, postMessage } = deps;
  const pageDelayMs = demoScanPaceMs(env.POCHIMAIL_DEMO_SCAN_PACE_MS);
  const documents = demoDocuments(env.POCHIMAIL_DEMO_DOCUMENTS);
  const home = await mkdtemp(join(tmpdir(), "pochimail-demo-"));
  const adapters = await createFixtureAdapters({
    scale,
    writer: createDemoFolderWriter(home),
    timer,
    logger,
    classifier,
    newJobId: () => crypto.randomUUID(),
    ...(pageDelayMs === undefined ? {} : { pageDelayMs, pageSize: DEMO_PACED_PAGE_SIZE }),
    ...(documents === undefined ? {} : { documents }),
  });
  const app = createWorkerApp({ ...adapters, power, activity });
  const connectable = withDemoConnect(
    app.handlers,
    demoFirstRun(env.POCHIMAIL_DEMO_FIRST_RUN),
    demoSignedOut(env.POCHIMAIL_DEMO_SIGNED_OUT),
  );
  return withDemoOsCalls(connectable, home, postMessage);
};
