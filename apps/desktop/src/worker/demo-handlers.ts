import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
import { createDemoAccounts } from "./demo-accounts.ts";
import { createDemoFolderWriter, withDemoOsCalls } from "./demo-os-calls.ts";
import { createFixtureAdapters } from "./fixture-adapters.ts";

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
    firstRun: demoFirstRun(env.POCHIMAIL_DEMO_FIRST_RUN),
    writer: createDemoFolderWriter(home),
    timer,
    logger,
    classifier,
    newJobId: () => crypto.randomUUID(),
    ...(pageDelayMs === undefined ? {} : { pageDelayMs, pageSize: DEMO_PACED_PAGE_SIZE }),
    ...(documents === undefined ? {} : { documents }),
  });
  const app = createWorkerApp({
    ...adapters,
    power,
    activity,
    sendNotification: (message) => postMessage(message),
  });
  const accounts = createDemoAccounts({
    app,
    adapters,
    secrets: adapters.secrets,
    seeded: adapters.seeded,
    signedOut: demoSignedOut(env.POCHIMAIL_DEMO_SIGNED_OUT),
    timer,
    logger,
  });
  const handlers: Handlers = {
    ...app.handlers,
    procedures: {
      ...app.handlers.procedures,
      ...accounts,
      "storage.state": () => ({ damaged: false }),
    },
  };
  return withDemoOsCalls(handlers, home, postMessage);
};
