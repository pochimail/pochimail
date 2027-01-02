// Guards: a large mailbox that cannot be read to the end, or that loses or repeats mail on the way.
// CI reads 1,000 and 20,000; run `POCHIMAIL_SCALE=100000 pnpm --filter @pochimail/testing test provider-scale` by hand.

import { describe, expect, it } from "vitest";
import { mailbox, PROVIDERS, walk } from "./provider-box.ts";

const SIZES = process.env.POCHIMAIL_SCALE
  ? [Number(process.env.POCHIMAIL_SCALE)]
  : [1_000, 20_000];
const TIMEOUT_MS = 1_800_000;

describe.each(Object.entries(PROVIDERS))("%s", (name, make) => {
  it.each(SIZES)(
    "reads %i messages, each one once",
    async (size) => {
      const box = await make();
      box.deliver(mailbox(size));
      const started = performance.now();
      const read = await walk(box.provider);
      const seconds = ((performance.now() - started) / 1_000).toFixed(1);
      process.stdout.write(`${name}: ${size} messages in ${seconds} s\n`);
      box.close();
      expect(read.failed).toBeUndefined();
      expect(read.messages).toHaveLength(size);
      expect(new Set(read.messages.map((m) => m.id)).size).toBe(size);
    },
    TIMEOUT_MS,
  );
});
