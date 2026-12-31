// Guards: mail left unsure by the rules-only pass staying unsure after the models are ready, and sure mail being redone.

import { AiUnavailable } from "@pochimail/classification/errors";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import { RULES_UNSURE_REASON } from "@pochimail/classification/rules/rules-classifier";
import { ClassifyBatch } from "@pochimail/classification/use-cases/classify-batch";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { ReclassifyUnsure } from "@pochimail/workflows/use-cases/reclassify-unsure";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { describe, expect, it } from "vitest";
import { createFakeClock } from "./fake-clock.ts";
import { createFixtureMailProvider } from "./fixture-mailbox/fixture-mail-provider.ts";
import { FIXTURE_NOW, generateMailbox } from "./fixture-mailbox/generator.ts";
import { createInMemoryUnitOfWork } from "./in-memory-store.ts";

const live = () => new AbortController().signal;

const answering = (reason: string, category: "personal" | "newsletter"): Classifier => ({
  classify: async (messages) =>
    ok(messages.map((m) => ({ messageId: m.id, category, confidence: 0.4, reasons: [reason] }))),
});

async function setup() {
  const mailbox = generateMailbox({ seed: 1, scale: "small" });
  const account = mailbox.accounts[0];
  if (!account) throw new Error("fixture");
  const workspaceId = unwrap(WorkspaceId(mailbox.workspaceId));
  const accountId = unwrap(AccountId(account.id));
  const clock = createFakeClock(new Date(FIXTURE_NOW));
  const { uow } = createInMemoryUnitOfWork();
  unwrap(
    await uow.run(
      (tx) =>
        tx.repositories.accounts.save({
          schemaVersion: 1,
          id: accountId,
          workspaceId,
          provider: account.provider,
          address: account.address,
          connectedAt: clock.now().toISOString(),
          grantedScopes: [],
        }),
      live(),
    ),
  );
  const provider = createFixtureMailProvider({
    mbox: account.mbox,
    accountId: account.id,
    workspaceId: mailbox.workspaceId,
  });
  unwrap(
    await new RunIncrementalSync({ uow, provider, clock }).execute(
      { workspaceId, accountId },
      live(),
    ),
  );
  const page = unwrap(await uow.reads.messages.query(workspaceId, { accountId, limit: 40 }));
  const ids = page.items.map((m) => m.id).slice(0, 40);
  const first = (classifier: Classifier) =>
    new ClassifyBatch({ uow, classifier, clock }).execute({ workspaceId, messageIds: ids }, live());
  const reasons = async () =>
    unwrap(await uow.reads.derived.listForMessages(workspaceId, ids)).map((d) => d.reason);
  const redo = (classifier: Classifier) =>
    new ReclassifyUnsure({ uow, classifier, clock, workspaceId, accountId }).execute(live());
  return { first, reasons, redo, count: ids.length };
}

describe("ReclassifyUnsure", () => {
  it("redoes only the unsure mail, with the new classifier", async () => {
    const { first, reasons, redo, count } = await setup();
    unwrap(await first(answering(RULES_UNSURE_REASON, "personal")));
    expect((await reasons()).every((r) => r === RULES_UNSURE_REASON)).toBe(true);
    const report = unwrap(await redo(answering("heads.newsletter", "newsletter")));
    expect(report).toEqual({ retried: count, unavailable: false });
    // Mail you wrote is typed without asking the classifier.
    expect(new Set(await reasons())).toEqual(new Set(["heads.newsletter", "rules.person-sender"]));
    expect(unwrap(await redo(answering("never", "personal"))).retried).toBe(0);
  });

  it("leaves sure mail alone, and an unavailable classifier changes nothing", async () => {
    const { first, reasons, redo } = await setup();
    unwrap(await first(answering("rules.header", "newsletter")));
    expect(unwrap(await redo(answering("x", "personal"))).retried).toBe(0);
    unwrap(await first(answering(RULES_UNSURE_REASON, "personal")));
    const down: Classifier = { classify: async () => err(new AiUnavailable()) };
    expect(unwrap(await redo(down)).unavailable).toBe(true);
    expect((await reasons()).every((r) => r === RULES_UNSURE_REASON)).toBe(true);
  });
});
