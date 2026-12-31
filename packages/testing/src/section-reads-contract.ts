import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { senderChecks } from "./sender-mail-contract.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const SECTION = { category: "newsletter", protectingSignals: PROTECTING_SIGNALS } as const;
const id = (n: number) => `msg-${n}` as MessageId;
const indexed = (domain: string) => (g?: { senderHash: string }) =>
  ({ senderHash: g?.senderHash ?? "", domain, accountMail: false }) as const;

const FROM: Record<number, string> = {
  1: "a",
  2: "a",
  3: "b",
  4: "c",
  5: "c",
  6: "d",
  7: "e",
  8: "e",
  9: "f",
};

async function seed(h: H) {
  await write(h, async (tx) => {
    await tx.repositories.messages.upsertMany(
      Object.entries(FROM).map(([n, s]) =>
        makeIncomingMessage(Number(n), {
          from: `${s}@${s}.test`,
          size: 1_000,
          opened: s === "b",
          hasListUnsubscribe: s === "a" || s === "d" || s === "f",
          hasOneClickUnsubscribe: s === "a" || s === "d" || s === "f",
        }),
      ),
    );
    for (const n of Object.keys(FROM).map(Number)) {
      await tx.repositories.messages.setCategory(WS_A, id(n), "newsletter");
      await tx.repositories.derived.save(makeDerived(n, { confidence: n === 4 ? 0.4 : 0.9 }));
    }
    await tx.repositories.signals.replaceForMessages(
      WS_A,
      [id(7)],
      [
        {
          schemaVersion: 1,
          workspaceId: WS_A,
          messageId: id(7),
          kind: "needs-reply",
          confidence: 0.9,
          detectedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    );
  });
  const groups = unwrap(await groupsOf(h));
  await write(h, async (tx) => {
    await tx.repositories.keepRules.save({
      schemaVersion: 1,
      workspaceId: WS_A,
      accountId: ACCOUNT_1,
      senderHash: groups.find((g) => g.latestMessageId === "msg-6")?.senderHash ?? "",
      ruleType: "manual",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  });
  return Object.fromEntries(
    unwrap(await groupsOf(h)).map((g) => [FROM[Number(g.latestMessageId.slice(4))], g]),
  );
}

const groupsOf = (h: H, over: { confidence?: "sure" | "call"; sort?: "volume" } = {}) =>
  h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
    ...SECTION,
    sort: "recent",
    limit: 20,
    offset: 0,
    ...over,
  });

const sectionChecks: readonly Check<H>[] = [
  // Guards: a sender pre-picked although it is protected, kept, opened or holds unsure mail, or a count that is not what an action reaches.
  check(
    "each group has one confidence and counts the mail an action reaches without asking",
    async (h) => {
      const by = await seed(h);
      expect(
        ["a", "b", "c", "d", "e", "f"].map((s) => [
          s,
          by[s]?.confidence,
          by[s]?.opened,
          by[s]?.actionable,
          by[s]?.actionableSize,
        ]),
      ).toEqual([
        ["a", "sure", 0, 2, 2_000],
        ["b", "call", 1, 1, 1_000],
        ["c", "call", 0, 1, 1_000],
        ["d", "kept", 0, 0, null],
        ["e", "protected", 0, 1, 1_000],
        ["f", "sure", 0, 1, 1_000],
      ]);
      const sure = unwrap(await groupsOf(h, { confidence: "sure", sort: "volume" }));
      expect(sure.map((g) => g.count)).toEqual([2, 1]);
    },
  ),
  // Guards: Pochi's line or the plan bar counting another section's senders, or a kept sender as unsubscribable.
  check("confidenceTotals adds up every confidence in one read", async (h) => {
    await seed(h);
    const totals = unwrap(
      await h.uow.reads.mailboxFacts.confidenceTotals(WS_A, [ACCOUNT_1], {
        ...SECTION,
        except: [],
      }),
    );
    expect(totals).toMatchObject({
      sure: { senders: 2, emails: 3, size: 3_000, unsubscribable: 2 },
      call: { senders: 2, emails: 3, size: 3_000, unsubscribable: 0 },
      kept: { senders: 1, emails: 1, size: 1_000, unsubscribable: 0 },
      protected: { senders: 1, emails: 2, size: 2_000, unsubscribable: 0 },
    });
    expect(
      unwrap(await h.uow.reads.mailboxFacts.confidenceTotals(WS_A, [], { ...SECTION, except: [] }))
        .sure.senders,
    ).toBe(0);
  }),
  // Guards: the plan's figures counting a sender the run leaves out.
  check("confidenceTotals leaves out the excepted senders of an account", async (h) => {
    const by = await seed(h);
    const totalsWithout = async (accountId: string) =>
      unwrap(
        await h.uow.reads.mailboxFacts.confidenceTotals(WS_A, [ACCOUNT_1], {
          ...SECTION,
          except: [{ accountId, key: by.f?.key ?? "" }],
        }),
      ).sure;
    expect(await totalsWithout(ACCOUNT_1)).toMatchObject({
      senders: 1,
      emails: 2,
      size: 2_000,
      unsubscribable: 1,
    });
    expect((await totalsWithout("another-account")).senders).toBe(2);
  }),
  // Guards: the plan's figures counting a sender the run leaves out because it sits in a company group.
  check(
    "confidenceTotals leaves out an excepted sender inside a company, as the run does",
    async (h) => {
      const by = await seed(h);
      await write(h, async (tx) => {
        await tx.repositories.senderDomains.record(
          WS_A,
          ACCOUNT_1,
          [by.a, by.f].map(indexed("news.test")),
        );
      });
      const except = `s:${by.f?.senderHash ?? ""}`;
      const facts = h.uow.reads.mailboxFacts;
      const totals = unwrap(
        await facts.confidenceTotals(WS_A, [ACCOUNT_1], {
          ...SECTION,
          except: [{ accountId: ACCOUNT_1, key: except }],
        }),
      );
      expect(totals.sure).toMatchObject({ senders: 1, emails: 2, size: 2_000, unsubscribable: 1 });
      const run = unwrap(
        await facts.messageIdsOfConfidence(WS_A, ACCOUNT_1, {
          ...SECTION,
          confidence: "sure",
          except: [except],
          limit: 100,
        }),
      );
      expect(run).toHaveLength(totals.sure.emails);
    },
  ),
  // Guards: acting on "all sure" reaching a sender the person took out, or mail of another confidence.
  check(
    "messageIdsOfConfidence reaches every sure sender but the excepted, up to the limit",
    async (h) => {
      const by = await seed(h);
      const ofSure = (except: string[], limit = 100) =>
        h.uow.reads.mailboxFacts.messageIdsOfConfidence(WS_A, ACCOUNT_1, {
          ...SECTION,
          confidence: "sure",
          except,
          limit,
        });
      expect([...unwrap(await ofSure([]))].sort()).toEqual(["msg-1", "msg-2", "msg-9"]);
      expect(unwrap(await ofSure([by.f?.key ?? ""]))).toEqual(["msg-2", "msg-1"]);
      expect(unwrap(await ofSure([], 1))).toHaveLength(1);
    },
  ),
  // Guards: an action on a hand-picked sender reaching its unsure or protected mail when only actionable mail was shown.
  check(
    "messageIdsOfSenders with actionableOnly leaves out unsure and protected mail",
    async (h) => {
      const by = await seed(h);
      const ids = (key: string, actionableOnly: boolean) =>
        h.uow.reads.mailboxFacts.messageIdsOfSenders(WS_A, ACCOUNT_1, "newsletter", [key], 100, {
          protectingSignals: PROTECTING_SIGNALS,
          actionableOnly,
        });
      expect(unwrap(await ids(by.c?.key ?? "", true))).toEqual(["msg-5"]);
      expect(unwrap(await ids(by.e?.key ?? "", true))).toEqual(["msg-8"]);
      expect(unwrap(await ids(by.e?.key ?? "", false))).toEqual(["msg-8", "msg-7"]);
    },
  ),
  // Guards: a chart that drops mail, shifts weeks, or reads another sender.
  check("weeklyVolume counts one group's mail per week, oldest first", async (h) => {
    const by = await seed(h);
    const now = new Date(Date.parse(makeIncomingMessage(2).receivedAt) + 8 * 86_400_000);
    const weeks = unwrap(
      await h.uow.reads.mailboxFacts.weeklyVolume(WS_A, ACCOUNT_1, {
        category: "newsletter",
        key: by.a?.key ?? "",
        weeks: 4,
        now,
      }),
    );
    expect(weeks).toEqual([0, 0, 2, 0]);
  }),
  // Guards: a company with one kept sender pre-picked as sure, so "act on all sure" moves the kept sender's mail (ADR 0012, 0013).
  check(
    "a company with one kept sender is kept, and only its other senders' mail is actionable",
    async (h) => {
      const by = await seed(h);
      const facts = h.uow.reads.mailboxFacts;
      await write(h, async (tx) => {
        await tx.repositories.senderDomains.record(
          WS_A,
          ACCOUNT_1,
          [by.a, by.d].map(indexed("acme.test")),
        );
      });
      const acme = unwrap(await groupsOf(h)).find((g) => g.domain === "acme.test");
      expect([acme?.confidence, acme?.count, acme?.actionable]).toEqual(["kept", 3, 2]);
      const sure = unwrap(
        await facts.messageIdsOfConfidence(WS_A, ACCOUNT_1, {
          ...SECTION,
          confidence: "sure",
          except: [],
          limit: 100,
        }),
      );
      expect(sure).toEqual(["msg-9"]);
      const picked = unwrap(
        await facts.messageIdsOfSenders(WS_A, ACCOUNT_1, "newsletter", [acme?.key ?? ""], 100, {
          protectingSignals: PROTECTING_SIGNALS,
          actionableOnly: true,
        }),
      );
      expect(picked).toEqual(["msg-2", "msg-1"]);
    },
  ),
  // Guards: an accepted sender's run reaching another sender, older, protected, unsure, kept or already logged mail.
  check("messageIdsOfAcceptedSender returns only that sender's archivable new mail", async (h) => {
    const groups = await seed(h);
    const receivedAt = (n: number) => makeIncomingMessage(n).receivedAt;
    const of = async (
      sender: string,
      over: Partial<{ since: string; onlyIfWrittenAfter: string; limit: number }> = {},
      exceptCategories: readonly string[] = ["personal"],
    ) =>
      unwrap(
        await h.uow.reads.mailboxFacts.messageIdsOfAcceptedSender(WS_A, ACCOUNT_1, {
          senderHash: groups[sender]?.senderHash ?? "",
          since: receivedAt(0),
          exceptCategories,
          protectingSignals: PROTECTING_SIGNALS,
          limit: 100,
          ...over,
        }),
      );
    expect(await of("a")).toEqual(["msg-2", "msg-1"]);
    expect(await of("a", { since: receivedAt(1) })).toEqual(["msg-2"]);
    expect(await of("a", { limit: 1 })).toEqual(["msg-2"]);
    expect(await of("a", {}, ["newsletter"])).toEqual([]);
    expect(await of("a", { onlyIfWrittenAfter: receivedAt(2) })).toEqual([]);
    expect(await of("a", { onlyIfWrittenAfter: receivedAt(1) })).toEqual(["msg-2", "msg-1"]);
    expect(await of("c")).toEqual(["msg-5"]);
    expect(await of("d")).toEqual([]);
    expect(await of("e")).toEqual(["msg-8"]);
    expect(await of("nobody")).toEqual([]);
    await write(h, async (tx) => {
      await tx.repositories.actionLog.append(makeActionLog(1, { outcome: "applied" }));
    });
    expect(await of("a")).toEqual(["msg-2"]);
  }),
];

export function sectionReadsContract(make: () => H | Promise<H>): void {
  registerContract("Section reads contract", [...sectionChecks, ...senderChecks], make);
}
