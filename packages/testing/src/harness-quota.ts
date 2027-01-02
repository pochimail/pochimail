import type { Sleep } from "@pochimail/net/egress/rate-limit";
import { PROVIDERS } from "@pochimail/providers/registry";
import type { FakeClock } from "./fake-clock.ts";

/** The allowance the app gives a provider. */
export const quotaOf = (id: string) => {
  const quota = PROVIDERS.find((provider) => provider.id === id)?.quota;
  if (quota === undefined) throw new Error(`no quota for ${id}`);
  return quota;
};

/** A wait passes on the fake clock; waits that run side by side pass once, not one after another. */
export const passOn =
  (clock: FakeClock): Sleep =>
  async (ms) => {
    const until = clock.now().getTime() + ms;
    // A later turn, so a request in flight is answered before a wait ends.
    await new Promise((resolve) => setImmediate(resolve));
    clock.advance(Math.max(0, until - clock.now().getTime()));
    return true;
  };
