// Guards: a decision stored without its reason, a signal that churns or leaks a body, a lost or duplicated event, and a classifier that answers off-contract.
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { AiUnavailable } from "./errors.ts";
import type { EmailType } from "./model/email-type.ts";
import { DEFAULT_SIGNAL_SETTINGS, signalSettingsSchema } from "./model/signal-settings.ts";
import { type RuleInput, signalRules, UNSURE_CONFIDENCE } from "./policies/signal-rules.ts";
import { suspiciousDomainFlag, suspiciousRules } from "./policies/suspicious-rules.ts";
import {
  classifierContract,
  embedderContract,
  jsonLlmProviderContract,
  llmProviderContract,
  topicDiscovererContract,
} from "./testing/ai-contract.ts";
import { derivedContract } from "./testing/derived-contract.ts";
import {
  createFakeClassifier,
  createFakeEmbedder,
  createFakeLlmProvider,
  createFakeTopicDiscoverer,
} from "./testing/fake-ai.ts";
import { createGroundTruthClassifier } from "./testing/ground-truth-classifier.ts";
import { createInMemoryClassification } from "./testing/in-memory-classification.ts";
import { refreshSignalsContract } from "./testing/refresh-signals-contract.ts";
import { ACCOUNT_1, live, WS_A } from "./testing/samples.ts";
import { signalRepositoryContract } from "./testing/signal-repository-contract.ts";
import { signalsContract } from "./testing/signals-contract.ts";
import { signalsSafetyContract } from "./testing/signals-safety-contract.ts";
import { ClassifyBatch } from "./use-cases/classify-batch.ts";
import { CountTypes } from "./use-cases/count-types.ts";

const fakeClock = () => {
  let at = Date.parse("2026-01-01T00:00:00.000Z");
  return {
    now: () => new Date(at),
    advance: (ms: number) => {
      at += ms;
    },
  };
};

derivedContract(() => createInMemoryClassification());
signalRepositoryContract(() => createInMemoryClassification());
const signalsHarness = () => {
  const labels = new Map<string, EmailType>();
  return {
    ...createInMemoryClassification(),
    clock: fakeClock(),
    classifier: createGroundTruthClassifier(labels),
    labels,
  };
};
signalsContract(signalsHarness);
refreshSignalsContract(signalsHarness);
signalsSafetyContract(signalsHarness);
classifierContract(createFakeClassifier);
embedderContract(() => createFakeEmbedder(8));
llmProviderContract(createFakeLlmProvider);
jsonLlmProviderContract(() => {
  const llm = createFakeLlmProvider();
  llm.reply('{"answer":"yes"}');
  return llm;
});
topicDiscovererContract(createFakeTopicDiscoverer);

describe("classification", () => {
  it("the fake classifier reports AiUnavailable on demand (guards untested model-missing handling)", async () => {
    const classifier = createFakeClassifier();
    classifier.makeUnavailable();
    const r = await classifier.classify([], live());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("ai.unavailable");
  });

  it("counts every category, zero when empty (guards a sidebar missing a category)", async () => {
    const c = createInMemoryClassification();
    await c.seed({ 1: { category: "personal" }, 2: { category: "personal" }, 3: {} });
    const counts = unwrap(await new CountTypes({ uow: c.uow }).execute(WS_A, [ACCOUNT_1]));
    expect(counts.personal).toBe(2);
    expect(counts.notification).toBe(1);
    expect(counts.promotion).toBe(0);
  });

  it("an unavailable classifier fails with AiUnavailable and stores nothing (guards a half-classified batch)", async () => {
    const c = createInMemoryClassification();
    await c.seed({ 1: {} });
    const classifier = createFakeClassifier();
    classifier.makeUnavailable();
    const r = await new ClassifyBatch({
      uow: c.uow,
      classifier,
      clock: fakeClock(),
    }).execute({ workspaceId: WS_A, messageIds: ["msg-1" as never] }, live());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBeInstanceOf(AiUnavailable);
    expect(c.committedEvents()).toEqual([]);
  });
});

describe("suspicious domain flag", () => {
  it("flags lookalike and punycode domains and spares legitimate ones, digit domains included (guards phishing missed and real mail flagged)", () => {
    for (const a of ["a@id-examp1e-verify.example.net", "a@xn--pypal-4ve.example.net"])
      expect(suspiciousDomainFlag(a)?.confidence).toBeGreaterThan(0);
    for (const a of [
      "a@account.example.net",
      "a@web3.example.net",
      "a@s3-notify.example.net",
      "a@x",
      "",
    ])
      expect(suspiciousDomainFlag(a)).toBeUndefined();
  });

  it("flags a domain written in non-ASCII characters (guards a look-alike such as a Cyrillic a in apple.com)", () => {
    for (const a of ["a@\u0430pple.com", "a@mail.\u0430pple.com", "a@пример.example"])
      expect(suspiciousDomainFlag(a)?.reasons, a).toEqual(["punycode-domain"]);
    expect(suspiciousDomainFlag("josé@example.com")).toBeUndefined();
  });

  it("a stored flag is not shown for a VIP or a sender you replied to (guards warning about a friend)", () => {
    const flag = suspiciousDomainFlag("a@examp1e-mail.example.net");
    expect(suspiciousRules({ flag, senderVip: false, senderRepliedCount: 0 })).toEqual(flag);
    expect(suspiciousRules({ flag, senderVip: true, senderRepliedCount: 0 })).toBeUndefined();
    expect(suspiciousRules({ flag, senderVip: false, senderRepliedCount: 1 })).toBeUndefined();
  });
});

describe("signal rules", () => {
  const input: RuleInput = {
    fromOwner: false,
    receivedAt: "2026-01-01T00:00:00.000Z",
    opened: true,
    category: "personal",
    confidence: 0.9,
    now: new Date("2026-01-02T00:00:00.000Z"),
    lastInThread: true,
    important: false,
    flagged: false,
    hasListUnsubscribe: false,
    attachmentCount: 0,
    settings: DEFAULT_SIGNAL_SETTINGS,
  };

  it("flagged mail is kept, and so is mail whose flag was never read (guards a starred email cleaned up)", () => {
    const of = (flagged: boolean | undefined) =>
      signalRules({ ...input, flagged }).find((h) => h.kind === "provider-flagged");
    expect(of(true)?.confidence).toBe(1);
    expect(of(undefined)?.confidence).toBe(UNSURE_CONFIDENCE);
    expect(of(false)).toBeUndefined();
  });

  it("an unreadable sender or date still protects at reduced confidence (guards a silent rule on missing facts, ADR 0012)", () => {
    for (const unreadable of [{ fromOwner: undefined }, { receivedAt: "not a date" }]) {
      const hit = signalRules({ ...input, ...unreadable }).find((h) => h.kind === "needs-reply");
      expect(hit?.confidence).toBe(UNSURE_CONFIDENCE);
    }
    expect(signalRules(input).find((h) => h.kind === "needs-reply")?.confidence).toBeGreaterThan(
      UNSURE_CONFIDENCE,
    );
  });

  it("settings reject a waiting age beyond the recent window (guards a window that can never match)", () => {
    expect(signalSettingsSchema.safeParse({ recentDays: 3, waitingAfterDays: 7 }).success).toBe(
      false,
    );
    expect(signalSettingsSchema.safeParse({ recentDays: 0, waitingAfterDays: 0 }).success).toBe(
      false,
    );
  });
});
