import { RecordDigestReady } from "@pochimail/cleanup/use-cases/record-digest-ready";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import { createDigestTally } from "./digest-tally.ts";
import {
  type PendingActionsDeps,
  replayPendingActions,
  resolvePendingActions,
} from "./pending-actions.ts";

export function wireCleanup(deps: {
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly flush: () => Promise<void>;
  readonly settings: PendingActionsDeps["settings"];
  readonly adapters: Omit<PendingActionsDeps, "settings">;
}) {
  const { bus, flush } = deps;
  const adapters = { ...deps.adapters, settings: deps.settings };
  const tally = createDigestTally();
  const recordDigest = new RecordDigestReady({ tally });
  bus.subscribe("DigestReady", (event) => recordDigest.execute(event));
  const recovery = resolvePendingActions(adapters).then(flush);
  return {
    tally,
    recovery,
    replay: async () => {
      const report = await replayPendingActions(adapters);
      await flush();
      return report;
    },
  };
}
