import type { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { ServiceChoice, ServiceChoiceRepository } from "../ports/service-choice-repository.ts";
import { ACCOUNT_1, WS_A, WS_B } from "./samples.ts";

const ACCOUNT_2 = "acc-2" as AccountId;

const choice = (over: Partial<ServiceChoice> = {}): ServiceChoice => ({
  accountId: ACCOUNT_1,
  domain: "acme.example",
  level: "money",
  pinned: false,
  status: null,
  ...over,
});

const checks: readonly Check<ServiceChoiceRepository>[] = [
  check(
    "replaces the choice of one account and domain, and reads only what was asked for (guards a second row, or another account's choice showing)",
    async (repository) => {
      unwrap(await repository.save(WS_A, choice()));
      unwrap(await repository.save(WS_A, choice({ level: null, pinned: true, status: "close" })));
      unwrap(await repository.save(WS_A, choice({ accountId: ACCOUNT_2 })));
      unwrap(await repository.save(WS_B, choice({ domain: "other.example" })));
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_1]))).toEqual([
        choice({ level: null, pinned: true, status: "close" }),
      ]);
      expect(unwrap(await repository.list(WS_A, []))).toEqual([]);
    },
  ),
  check(
    "removes one choice and no other (guards an undo that wipes them all)",
    async (repository) => {
      unwrap(await repository.save(WS_A, choice()));
      unwrap(await repository.save(WS_A, choice({ domain: "bulk.example" })));
      unwrap(await repository.remove(WS_A, ACCOUNT_1, "acme.example"));
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_1]))).toEqual([
        choice({ domain: "bulk.example" }),
      ]);
    },
  ),
];

export function serviceChoiceRepositoryContract(make: () => ServiceChoiceRepository): void {
  registerContract("Service choice repository", checks, make);
}
