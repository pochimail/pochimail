// Guards: a per-service or per-message read that makes the Services screen slow to open.
import { unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";
import { servicesOver } from "./services.ts";

describe("services at 100,000 messages", () => {
  it("reads 2,000 services with their documents within budget", {
    timeout: 120_000,
  }, async () => {
    const h = harness();
    await put(
      h,
      Array.from({ length: 100_000 }, (_, n) => mail(n + 1, { from: sender(n % 2000) })),
    );
    h.storage.writer
      .prepare(
        `INSERT INTO attachment (workspace_id, account_id, message_id, part_id, kind, document_kind, mime_type, size, extension)
         SELECT workspace_id, account_id, id, '1', 'pdf', 'invoice', 'application/pdf', 1, 'pdf'
         FROM message WHERE rowid % 5 = 0`,
      )
      .run();
    const services = servicesOver(h.storage.reader);
    const samples: number[] = [];
    let found = 0;
    for (let run = 0; run < 5; run++) {
      const start = performance.now();
      found = unwrap(await services.services(WS_A, [ACCOUNT_1], { exceptDomains: [] })).length;
      samples.push(performance.now() - start);
    }
    const median = samples.sort((a, b) => a - b)[2] as number;
    process.stderr.write(`[scale budgets] services ${median.toFixed(0)} ms\n`);

    expect(found).toBe(2000);
    expect(median).toBeLessThan(2000);
  });
});
