import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { ServiceReads } from "../ports/service-reads.ts";
import { ACCOUNT_1, idOf, WS_A, WS_B } from "./samples.ts";

export interface ServiceMail {
  readonly id: MessageId;
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
  readonly from: string;
  // The registrable domain of `from`, and whether it is an account address.
  readonly domain: string;
  readonly accountMail: boolean;
  readonly category: string;
  readonly receivedAt: string;
  readonly opened?: boolean;
  // Absent: nothing has decided this message yet.
  readonly confidence?: number | undefined;
  readonly documents?: readonly {
    readonly kind: "invoice" | "payslip" | "contract" | "id" | "ticket" | "other";
    readonly hidden?: boolean;
  }[];
}

const ACCOUNT_2 = "acc-2" as AccountId;
const at = (day: number) => `2026-01-0${day}T00:00:00.000Z`;

const mail = (n: number, over: Partial<ServiceMail> = {}): ServiceMail => ({
  id: idOf(n),
  workspaceId: WS_A,
  accountId: ACCOUNT_1,
  from: "news@acme.example",
  domain: "acme.example",
  accountMail: false,
  category: "newsletter",
  receivedAt: at(n),
  confidence: 0.9,
  ...over,
});

const SEED: readonly ServiceMail[] = [
  mail(2, { documents: [{ kind: "invoice" }, { kind: "payslip", hidden: true }] }),
  mail(1, {
    from: "security@acme.example",
    accountMail: true,
    category: "notification",
    documents: [{ kind: "invoice" }, { kind: "other" }],
  }),
  mail(3, { accountId: ACCOUNT_2, opened: true }),
  mail(4, { from: "a@bulk.example", domain: "bulk.example" }),
  mail(5, { from: "a@bulk.example", domain: "bulk.example", confidence: 0.2 }),
  mail(6, { from: "friend@free.example", domain: "free.example" }),
  mail(7, { workspaceId: WS_B, documents: [{ kind: "payslip" }] }),
  mail(8, { from: "a@undecided.example", domain: "undecided.example", confidence: undefined }),
];

type Make = (seed: readonly ServiceMail[]) => Promise<ServiceReads>;

const checks: readonly Check<ServiceReads>[] = [
  check(
    "gives one row per domain across the accounts asked for (guards a service split by sender or account, or another workspace's mail counted)",
    async (reads) => {
      const found = unwrap(
        await reads.services(WS_A, [ACCOUNT_1, ACCOUNT_2], { exceptDomains: ["free.example"] }),
      );
      expect(found).toEqual([
        {
          domain: "acme.example",
          emails: 3,
          opened: 1,
          allSure: true,
          accountMail: true,
          categories: ["newsletter", "notification"],
          documents: { invoice: 2, other: 1 },
          years: { "2026": 3 },
          months: { "01": 3 },
          firstReceivedAt: at(1),
          lastReceivedAt: at(3),
          newest: { accountId: ACCOUNT_2, messageId: idOf(3) },
        },
        {
          domain: "bulk.example",
          emails: 2,
          opened: 0,
          allSure: false,
          accountMail: false,
          categories: ["newsletter"],
          documents: {},
          years: { "2026": 2 },
          months: { "01": 2 },
          firstReceivedAt: at(4),
          lastReceivedAt: at(5),
          newest: { accountId: ACCOUNT_1, messageId: idOf(5) },
        },
        {
          domain: "undecided.example",
          emails: 1,
          opened: 0,
          allSure: false,
          accountMail: false,
          categories: ["newsletter"],
          documents: {},
          years: { "2026": 1 },
          months: { "01": 1 },
          firstReceivedAt: at(8),
          lastReceivedAt: at(8),
          newest: { accountId: ACCOUNT_1, messageId: idOf(8) },
        },
      ]);
    },
  ),
  check(
    "reads only the accounts asked for (guards one account's services showing under another)",
    async (reads) => {
      const found = unwrap(await reads.services(WS_A, [ACCOUNT_2], { exceptDomains: [] }));
      expect(found.map((s) => [s.domain, s.emails, s.accountMail])).toEqual([
        ["acme.example", 1, false],
      ]);
      expect(unwrap(await reads.services(WS_A, [], { exceptDomains: [] }))).toEqual([]);
    },
  ),
];

export function serviceReadsContract(make: Make): void {
  registerContract("Service reads", checks, () => make(SEED));
}
