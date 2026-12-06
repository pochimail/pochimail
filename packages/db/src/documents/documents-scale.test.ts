import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";
import { createSqliteAttachmentCatalog } from "./sqlite-attachment-catalog.ts";

const MESSAGES = 100_000;
const SENDERS = 2_000;
const DAY_MS = 86_400_000;
const NOW = Date.parse("2026-12-01T00:00:00.000Z");
const KINDS = ["invoice", "payslip", "id", "contract", "ticket", "other"];
/** The slowest read on a developer machine takes a few tens of milliseconds; the coverage run on CI is slower. */
const CI_LIMIT_MS = 1_500;
/** Seeding 100k messages takes about ten seconds, three times that under coverage. */
const SEED_TIMEOUT_MS = 120_000;

/** 100k messages over three years, each with a document: 2,000 issuers, a third saved, 1,000 still unread. */
async function seedLibrary() {
  const h = harness();
  unwrap(
    await h.uow.run(async (tx) => {
      await tx.repositories.accounts.save(makeAccount());
      return ok(undefined);
    }),
  );
  await put(
    h,
    Array.from({ length: MESSAGES }, (_, i) =>
      mail(i + 1, {
        from: sender(i % SENDERS),
        receivedAt: new Date(NOW - (i % 1_000) * DAY_MS).toISOString(),
      }),
    ),
  );
  const { writer } = h.storage;
  writer.transaction(() => {
    writer
      .prepare(
        `INSERT OR REPLACE INTO sender_domain (workspace_id, account_id, sender_hash, domain)
         SELECT workspace_id, account_id, sender_hash, 'issuer' || row_number() OVER (ORDER BY sender_hash) || '.example'
         FROM (SELECT DISTINCT workspace_id, account_id, sender_hash FROM message WHERE workspace_id = ?)`,
      )
      .run(WS_A);
    writer
      .prepare(
        "INSERT INTO signal (workspace_id, message_id, kind, confidence, detected_at, reason_code) SELECT workspace_id, id, 'has-document', 0.9, ?, '' FROM message WHERE workspace_id = ?",
      )
      .run(new Date(NOW).toISOString(), WS_A);
    writer
      .prepare(
        `INSERT INTO attachment (workspace_id, account_id, message_id, part_id, kind, document_kind, mime_type, size, extension)
         SELECT workspace_id, account_id, id, '1', 'pdf', json_extract(?, '$[' || (rowid % 6) || ']'), 'application/pdf', 1000, 'pdf'
         FROM message WHERE workspace_id = ?`,
      )
      .run(JSON.stringify(KINDS), WS_A);
    writer
      .prepare(
        "INSERT INTO attachment_scan (workspace_id, account_id, message_id) SELECT workspace_id, account_id, id FROM message WHERE workspace_id = ? AND rowid % 100 != 0",
      )
      .run(WS_A);
    writer
      .prepare(
        `INSERT INTO saved_document (workspace_id, account_id, message_id, part_id, sha256, destination, path, saved_at)
         SELECT workspace_id, account_id, id, '1', printf('%064d', rowid), '/docs', 'x/' || id || '.pdf', ?
         FROM message WHERE workspace_id = ? AND rowid % 3 = 0`,
      )
      .run(new Date(NOW).toISOString(), WS_A);
  })();
  return createSqliteAttachmentCatalog(h.storage);
}

const milliseconds = async (run: () => Promise<unknown>) => {
  await run();
  const start = performance.now();
  await run();
  return performance.now() - start;
};

describe("the Documents library on 100k messages with a document each", () => {
  // Guards: a card, a year strip or an issuer page that reads documents one by one instead of one indexed aggregate.
  it("counts kinds and years, pages issuers and lists the unsaved in well under a second each", {
    timeout: SEED_TIMEOUT_MS,
  }, async () => {
    const catalog = await seedLibrary();
    const accountIds = [ACCOUNT_1];
    const query = { accountIds, kind: "invoice", year: "2026" } as const;
    const timings = {
      kinds: await milliseconds(() => catalog.kinds(WS_A, accountIds)),
      years: await milliseconds(() => catalog.years(WS_A, accountIds, "invoice")),
      issuers: await milliseconds(() => catalog.issuers(WS_A, query, { offset: 0, limit: 25 })),
      unsaved: await milliseconds(() =>
        catalog.files(WS_A, { accountIds, unsaved: true }, { offset: 0, limit: 501 }),
      ),
      unread: await milliseconds(() => catalog.unreadCount(WS_A, accountIds)),
      otherTypes: await milliseconds(() => catalog.otherTypes(WS_A, accountIds, 50_000)),
    };
    process.stderr.write(
      `[documents, ${MESSAGES} messages] ${Object.entries(timings)
        .map(([name, ms]) => `${name} ${ms.toFixed(0)} ms`)
        .join("; ")}\n`,
    );

    const kinds = unwrap(await catalog.kinds(WS_A, accountIds));
    expect(kinds).toHaveLength(KINDS.length);
    expect(kinds.reduce((total, k) => total + k.count, 0)).toBe(MESSAGES);
    expect(kinds.reduce((total, k) => total + k.saved, 0)).toBe(Math.floor(MESSAGES / 3));
    expect(unwrap(await catalog.years(WS_A, accountIds, "invoice")).map((y) => y.year)).toEqual([
      "2026",
      "2025",
      "2024",
    ]);
    const page = unwrap(await catalog.issuers(WS_A, query, { offset: 0, limit: 25 }));
    expect(page).toHaveLength(25);
    expect(page.every((issuer) => issuer.months.length === 12)).toBe(true);
    expect(unwrap(await catalog.unreadCount(WS_A, accountIds))).toBe(MESSAGES / 100);
    for (const [name, ms] of Object.entries(timings)) expect(ms, name).toBeLessThan(CI_LIMIT_MS);
  });
});
