import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { ConnectionDismissalRepository } from "../ports/connection-dismissal-repository.ts";
import type { ConnectionMarkRepository } from "../ports/connection-mark-repository.ts";
import type { ConnectionReads } from "../ports/connection-reads.ts";
import type { MailSeed } from "./in-memory-connections.ts";

const WS_A = "ws-a" as WorkspaceId;
const WS_B = "ws-b" as WorkspaceId;
const ACCOUNT_1 = "acc-1" as AccountId;
const ACCOUNT_2 = "acc-2" as AccountId;
const at = (day: number) => `2026-01-0${day}T00:00:00.000Z`;

const seed = (n: number, over: Partial<MailSeed> = {}): MailSeed => ({
  workspaceId: WS_A,
  accountId: ACCOUNT_1,
  messageId: `msg-${n}` as MessageId,
  domain: "acme.example",
  kind: "password-reset",
  receivedAt: at(n),
  ...over,
});

const SEED: readonly MailSeed[] = [
  seed(1, { kind: "account-created" }),
  seed(2, { accountId: ACCOUNT_2 }),
  seed(3, { domain: "shop.example", kind: "order" }),
  seed(4, { domain: "free.example" }),
  seed(5, { workspaceId: WS_B }),
  seed(6, { domain: "shop.example", kind: undefined }),
  seed(7, { domain: "news.example", kind: undefined, opened: true }),
  seed(8, { domain: "news.example", kind: undefined }),
  seed(9, { domain: "news.example", kind: undefined, trashed: true }),
];

const reading: Check<ConnectionReads>[] = [
  check(
    "gives the proofs newest first, without excluded domains (guards another workspace's mail, or a free-mail host listed as a company)",
    async (reads) => {
      const found = unwrap(
        await reads.proofs(WS_A, [ACCOUNT_1, ACCOUNT_2], { exceptDomains: ["free.example"] }),
      );
      expect(found.map((p) => [p.domain, p.kind, p.accountId, p.messageId])).toEqual([
        ["shop.example", "order", ACCOUNT_1, "msg-3"],
        ["acme.example", "password-reset", ACCOUNT_2, "msg-2"],
        ["acme.example", "account-created", ACCOUNT_1, "msg-1"],
      ]);
    },
  ),
  check(
    "reads only the accounts and company asked for (guards one company's history showing another's)",
    async (reads) => {
      const found = unwrap(
        await reads.proofs(WS_A, [ACCOUNT_1], { exceptDomains: [], domain: "acme.example" }),
      );
      expect(found.map((p) => p.messageId)).toEqual(["msg-1"]);
      expect(unwrap(await reads.proofs(WS_A, [], { exceptDomains: [] }))).toEqual([]);
    },
  ),
];

reading.push(
  check(
    "dates each company's last email, proof or not (guards a shop that still writes shown as quiet)",
    async (reads) => {
      const last = unwrap(
        await reads.lastEmails(WS_A, [ACCOUNT_1], ["shop.example", "acme.example"]),
      );
      expect(Object.fromEntries(last)).toEqual({
        "acme.example": at(1),
        "shop.example": at(6),
      });
    },
  ),
);

reading.push(
  check(
    "sums up one company's mail without the trash (guards counting another company's, or mail already thrown away)",
    async (reads) => {
      expect(unwrap(await reads.summary(WS_A, [ACCOUNT_1], "news.example"))).toEqual({
        emails: 2,
        opened: 1,
        lastReceivedAt: at(8),
      });
      expect(unwrap(await reads.summary(WS_A, [ACCOUNT_2], "news.example"))).toEqual({
        emails: 0,
        opened: 0,
        lastReceivedAt: null,
      });
    },
  ),
);

const marking: readonly Check<ConnectionMarkRepository>[] = [
  check(
    "keeps one mark per account and company, and clears it (guards a stale mark after No status)",
    async (repository) => {
      const acme = { accountId: ACCOUNT_1, domain: "acme.example" };
      unwrap(await repository.set(WS_A, { ...acme, mark: "keep" }));
      unwrap(await repository.set(WS_A, { ...acme, mark: "close" }));
      unwrap(await repository.set(WS_A, { ...acme, accountId: ACCOUNT_2, mark: "keep" }));
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_1]))).toEqual([
        { ...acme, mark: "close" },
      ]);
      unwrap(await repository.set(WS_A, { ...acme, mark: null }));
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_1]))).toEqual([]);
    },
  ),
];

export function connectionMarkContract(make: () => ConnectionMarkRepository): void {
  registerContract("Connection mark repository", marking, make);
}

const dismissing: readonly Check<ConnectionDismissalRepository>[] = [
  check(
    "keeps one dismissal per account and company, and removes only that one (guards an undo restoring other companies)",
    async (repository) => {
      const acme = { accountId: ACCOUNT_1, domain: "acme.example" };
      const shop = { accountId: ACCOUNT_1, domain: "shop.example" };
      unwrap(await repository.add(WS_A, acme));
      unwrap(await repository.add(WS_A, acme));
      unwrap(await repository.add(WS_A, shop));
      unwrap(await repository.add(WS_B, acme));
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_1]))).toEqual([acme, shop]);
      unwrap(await repository.remove(WS_A, acme));
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_1]))).toEqual([shop]);
      expect(unwrap(await repository.list(WS_A, [ACCOUNT_2]))).toEqual([]);
    },
  ),
];

export function connectionReadsContract(
  make: (seed: readonly MailSeed[]) => Promise<ConnectionReads>,
): void {
  registerContract("Connection reads", reading, () => make(SEED));
}

export function connectionDismissalContract(make: () => ConnectionDismissalRepository): void {
  registerContract("Connection dismissal repository", dismissing, make);
}
