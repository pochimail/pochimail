// Guards: a change under All accounts that copies one account's choice onto another, or an Undo that does not bring each one back.
import { AccountId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";
import { createInMemoryCleanup } from "../testing/in-memory-cleanup.ts";
import { WS_A } from "../testing/samples.ts";
import { ChooseService } from "./choose-service.ts";
import { RestoreServiceChoices } from "./restore-service-choices.ts";

const DOMAIN = "bank.example";
const [ONE, TWO, WITHOUT] = ["acc-1", "acc-2", "acc-3"].map((id) => unwrap(AccountId(id))) as [
  AccountId,
  AccountId,
  AccountId,
];

// ONE and TWO have the service, WITHOUT does not.
const holding = (uow: CleanupUnitOfWork): CleanupUnitOfWork => ({
  reads: uow.reads,
  run: (work, signal) =>
    uow.run(
      (tx) =>
        work({
          ...tx,
          repositories: {
            ...tx.repositories,
            senderDomains: {
              ...tx.repositories.senderDomains,
              hashesOf: async (_ws, accountId) => ok(accountId === WITHOUT ? [] : ["hash"]),
            },
          },
        }),
      signal,
    ),
});

describe("choosing a service under several accounts", () => {
  it("changes only what was chosen, only where the service is, and gives each account back its own", async () => {
    const uow = holding(createInMemoryCleanup().uow);
    const choose = new ChooseService({ uow });
    const stored = async () =>
      unwrap(await uow.reads.serviceChoices.list(WS_A, [ONE, TWO, WITHOUT]));
    unwrap(await choose.execute(WS_A, [ONE], DOMAIN, { level: "money" }));
    const before = await stored();

    const was = unwrap(
      await choose.execute(WS_A, [ONE, TWO, WITHOUT], DOMAIN, { pinned: true, status: "change" }),
    );

    expect(await stored()).toEqual([
      { accountId: ONE, domain: DOMAIN, level: "money", pinned: true, status: "change" },
      { accountId: TWO, domain: DOMAIN, level: null, pinned: true, status: "change" },
    ]);
    unwrap(await new RestoreServiceChoices({ uow }).execute(WS_A, DOMAIN, was));
    expect(await stored()).toEqual(before);
  });

  it("undoes one change and keeps a later one", async () => {
    const uow = holding(createInMemoryCleanup().uow);
    const choose = new ChooseService({ uow });
    const pinned = unwrap(await choose.execute(WS_A, [ONE], DOMAIN, { pinned: true }));
    unwrap(await choose.execute(WS_A, [ONE], DOMAIN, { level: "paid" }));

    unwrap(await new RestoreServiceChoices({ uow }).execute(WS_A, DOMAIN, pinned));

    expect(unwrap(await uow.reads.serviceChoices.list(WS_A, [ONE]))).toEqual([
      { accountId: ONE, domain: DOMAIN, level: "paid", pinned: false, status: null },
    ]);
  });
});
