import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { Result } from "@pochimail/kernel/result";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { PolicyDenied } from "../errors.ts";
import { ACTION_KINDS, type Command } from "../model/action.ts";
import { type AcceptedSender, AUTOMATIC_BATCH_LIMIT } from "../policies/accepted-senders.ts";
import type { Authorization, AuthorizationContext, SenderEvidence } from "../policies/authorize.ts";

type Authorize = (
  command: Command,
  ctx: AuthorizationContext,
) => Result<Authorization, PolicyDenied>;

const workspaceId = unwrap(WorkspaceId("w-1"));
const SINCE = Date.parse("2026-12-01T00:00:00.000Z");
const iso = (at: number) => new Date(at).toISOString();
const cmd = (kind: string, messages = 1): Command => ({
  kind: kind as Command["kind"],
  messageIds: Array.from({ length: messages }, (_, n) => unwrap(MessageId(`m-${n}`))),
});

interface PolicyLabels {
  readonly categories: readonly string[];
  readonly protectedCategories: readonly string[];
}

export function authorizeContract(authorize: Authorize, labels: PolicyLabels): void {
  const { categories: CATEGORIES, protectedCategories } = labels;
  const protectedLabel = protectedCategories[0] ?? "personal";
  const open = CATEGORIES.filter((c) => !protectedCategories.includes(c));
  const accepted: AcceptedSender = {
    accountId: "acc-1",
    senderHash: "hash-1",
    since: iso(SINCE),
    mode: "archive",
  };
  const evidence: SenderEvidence = {
    accepted,
    senderHashes: [accepted.senderHash],
    oldestReceivedAt: iso(SINCE + 1),
    hasProtectedMail: false,
  };
  const confirmed: AuthorizationContext = {
    workspaceId,
    categories: [open[0] ?? "promotion"],
    protectedCategories,
    confidence: 1,
    userConfirmed: true,
  };
  const bySender: AuthorizationContext = {
    ...confirmed,
    userConfirmed: false,
    automatic: evidence,
  };
  const withEvidence = (patch: Partial<SenderEvidence>): AuthorizationContext => ({
    ...bySender,
    automatic: { ...evidence, ...patch },
  });
  const reasonFor = (ctx: AuthorizationContext, command = cmd("archive")) => {
    const decision = authorize(command, ctx);
    return decision.ok ? "allowed" : decision.error.reason;
  };

  describe("authorize contract", () => {
    it("never authorizes a delete, confirmed or automatic", () => {
      expect(reasonFor(confirmed, cmd("delete"))).toBe("unknown-action-kind");
      expect(reasonFor(bySender, cmd("delete"))).toBe("unknown-action-kind");
    });

    it("allows every kind the user confirmed, protected mail and no confidence included", () => {
      for (const kind of ACTION_KINDS)
        for (const category of CATEGORIES)
          expect(
            reasonFor({ ...confirmed, categories: [category], confidence: 0 }, cmd(kind)),
          ).toBe("allowed");
    });

    it("applies nothing unconfirmed without an accepted sender", () => {
      for (const kind of ACTION_KINDS)
        expect(reasonFor({ ...confirmed, userConfirmed: false }, cmd(kind))).toBe(
          "needs-confirmation",
        );
    });

    it("allows an archive of an accepted sender's mail, whatever its type", () => {
      expect(authorize(cmd("archive"), bySender)).toMatchObject({ value: { mode: "auto" } });
      expect(reasonFor({ ...bySender, categories: open })).toBe("allowed");
      expect(reasonFor(bySender, cmd("archive", AUTOMATIC_BATCH_LIMIT))).toBe("allowed");
    });

    it("archives and nothing else for an accepted sender", () => {
      for (const kind of ACTION_KINDS.filter((k) => k !== "archive"))
        expect(reasonFor(bySender, cmd(kind))).toBe("not-autopilot-eligible");
    });

    it("refuses another sender's mail, alone or mixed in, and an unknown sender", () => {
      for (const senderHashes of [[], ["hash-2"], [accepted.senderHash, "hash-2"]])
        expect(reasonFor(withEvidence({ senderHashes }))).toBe("sender-not-accepted");
      expect(
        reasonFor(withEvidence({ accepted: { ...accepted, senderHash: "" }, senderHashes: [""] })),
      ).toBe("sender-not-accepted");
      expect(reasonFor(withEvidence({ accepted: { ...accepted, mode: "failed" } }))).toBe(
        "sender-not-accepted",
      );
      expect(reasonFor(withEvidence({ accepted: { ...accepted, mode: "watch" } }))).toBe("allowed");
    });

    it("refuses protected categories, even mixed with open ones", () => {
      expect(reasonFor({ ...bySender, categories: [protectedLabel] })).toBe("protected-category");
      expect(reasonFor({ ...bySender, categories: [...open, protectedLabel] })).toBe(
        "protected-category",
      );
      expect(reasonFor({ ...bySender, categories: [] })).toBe("unknown-category");
    });

    it("refuses a batch holding protected or kept mail", () => {
      expect(reasonFor(withEvidence({ hasProtectedMail: true }))).toBe("protected-mail");
    });

    it("refuses an unsure or undecided answer (ADR 0012)", () => {
      for (const confidence of [0, UNSURE_BELOW - 0.01, Number.NaN])
        expect(reasonFor({ ...bySender, confidence })).toBe("unsure-category");
      expect(reasonFor({ ...bySender, confidence: UNSURE_BELOW })).toBe("allowed");
    });

    it("refuses more mail in one batch than the limit", () => {
      expect(reasonFor(bySender, cmd("archive", AUTOMATIC_BATCH_LIMIT + 1))).toBe(
        "over-automatic-limit",
      );
    });

    it("refuses mail received before the sender was accepted, or at an unreadable time", () => {
      for (const oldestReceivedAt of [iso(SINCE - 1), iso(SINCE), ""])
        expect(reasonFor(withEvidence({ oldestReceivedAt }))).toBe("received-before-accepted");
    });
  });
}
