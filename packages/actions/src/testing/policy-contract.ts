import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import type { Result } from "@pochimail/kernel/result";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { PolicyDenied } from "../errors.ts";
import { ACTION_KINDS, type Command } from "../model/action.ts";
import {
  type AcceptedRule,
  RULE_BATCH_LIMIT,
  RULE_CONFIDENCE_THRESHOLD,
  RULE_MIN_AGE_MS,
} from "../policies/accepted-rules.ts";
import type { Authorization, AuthorizationContext, RuleEvidence } from "../policies/authorize.ts";

type Authorize = (
  command: Command,
  ctx: AuthorizationContext,
) => Result<Authorization, PolicyDenied>;

const workspaceId = unwrap(WorkspaceId("w-1"));
const NOW = Date.parse("2026-12-01T00:00:00.000Z");
const SINCE = NOW - 4 * RULE_MIN_AGE_MS;
const iso = (at: number) => new Date(at).toISOString();
const CONFIDENCES = [0, 0.5, RULE_CONFIDENCE_THRESHOLD - 0.001, RULE_CONFIDENCE_THRESHOLD, 1];
const cmd = (kind: string, messages = 1): Command => ({
  kind: kind as Command["kind"],
  messageIds: Array.from({ length: messages }, (_, n) => unwrap(MessageId(`m-${n}`))),
});

export interface PolicyLabels {
  readonly categories: readonly string[];
  readonly protectedCategories: readonly string[];
}

export function authorizeContract(authorize: Authorize, labels: PolicyLabels): void {
  const { categories: CATEGORIES, protectedCategories } = labels;
  const protectedLabel = protectedCategories[0] ?? "personal";
  const open = CATEGORIES.filter((c) => !protectedCategories.includes(c));
  const ruled = open[0] ?? "promotion";
  const unruled = open[1] ?? "newsletter";
  const rules = [{ type: ruled as AcceptedRule["type"], since: iso(SINCE) }];
  const evidence: RuleEvidence = {
    rules,
    now: iso(NOW),
    oldestReceivedAt: iso(SINCE + 1),
    newestReceivedAt: iso(NOW - RULE_MIN_AGE_MS),
    hasProtectedMail: false,
  };
  const confirmed: AuthorizationContext = {
    workspaceId,
    categories: [ruled],
    protectedCategories,
    confidence: 1,
    userConfirmed: true,
  };
  const byRule: AuthorizationContext = { ...confirmed, userConfirmed: false, byRule: evidence };
  const withEvidence = (patch: Partial<RuleEvidence>): AuthorizationContext => ({
    ...byRule,
    byRule: { ...evidence, ...patch },
  });
  const reasonFor = (ctx: AuthorizationContext, command = cmd("archive")) => {
    const decision = authorize(command, ctx);
    return decision.ok ? "allowed" : decision.error.reason;
  };

  describe("authorize contract", () => {
    it("never authorizes a delete, confirmed or by rule", () => {
      expect(reasonFor(confirmed, cmd("delete"))).toBe("unknown-action-kind");
      expect(reasonFor(byRule, cmd("delete"))).toBe("unknown-action-kind");
    });

    it("allows every kind the user confirmed, protected mail and no confidence included", () => {
      for (const kind of ACTION_KINDS)
        for (const category of CATEGORIES)
          expect(
            reasonFor({ ...confirmed, categories: [category], confidence: 0 }, cmd(kind)),
          ).toBe("allowed");
    });

    it("applies nothing unconfirmed without the evidence of a rule", () => {
      for (const kind of ACTION_KINDS)
        expect(reasonFor({ ...confirmed, userConfirmed: false }, cmd(kind))).toBe(
          "needs-confirmation",
        );
    });

    it("allows an archive an accepted rule covers", () => {
      expect(authorize(cmd("archive"), byRule)).toMatchObject({ value: { mode: "auto" } });
      expect(reasonFor(byRule, cmd("archive", RULE_BATCH_LIMIT))).toBe("allowed");
    });

    it("lets a rule archive and nothing else", () => {
      for (const kind of ACTION_KINDS.filter((k) => k !== "archive"))
        expect(reasonFor(byRule, cmd(kind))).toBe("not-autopilot-eligible");
    });

    it("refuses mail no accepted rule covers, alone or mixed into a covered batch", () => {
      expect(reasonFor(withEvidence({ rules: [] }))).toBe("no-accepted-rule");
      expect(reasonFor({ ...byRule, categories: [unruled] })).toBe("no-accepted-rule");
      expect(reasonFor({ ...byRule, categories: [ruled, unruled] })).toBe("no-accepted-rule");
    });

    it("refuses protected categories by rule, even with a rule naming one", () => {
      const named = withEvidence({
        rules: [{ type: protectedLabel as AcceptedRule["type"], since: iso(SINCE) }],
      });
      expect(reasonFor({ ...named, categories: [protectedLabel] })).toBe("protected-category");
      expect(reasonFor({ ...byRule, categories: [ruled, protectedLabel] })).toBe(
        "protected-category",
      );
      expect(reasonFor({ ...byRule, categories: [] })).toBe("unknown-category");
    });

    it("refuses a batch holding protected or kept mail", () => {
      expect(reasonFor(withEvidence({ hasProtectedMail: true }))).toBe("protected-mail");
    });

    it("applies by rule only at or above the threshold", () => {
      for (const confidence of CONFIDENCES)
        expect(reasonFor({ ...byRule, confidence }) === "allowed").toBe(
          confidence >= RULE_CONFIDENCE_THRESHOLD,
        );
    });

    it("refuses an unsure or undecided answer by rule (ADR 0012)", () => {
      for (const confidence of [0, UNSURE_BELOW - 0.01, Number.NaN])
        expect(reasonFor({ ...byRule, confidence })).toBe("unsure-category");
    });

    it("refuses more mail in one batch than a rule may move", () => {
      expect(reasonFor(byRule, cmd("archive", RULE_BATCH_LIMIT + 1))).toBe("over-rule-limit");
    });

    it("refuses mail received before the rule was accepted, or at an unreadable time", () => {
      for (const oldestReceivedAt of [iso(SINCE - 1), iso(SINCE), ""])
        expect(reasonFor(withEvidence({ oldestReceivedAt }))).toBe("received-before-rule");
    });

    it("refuses mail younger than the minimum age, or at an unreadable time", () => {
      for (const newestReceivedAt of [iso(NOW - RULE_MIN_AGE_MS + 1), ""])
        expect(reasonFor(withEvidence({ newestReceivedAt }))).toBe("too-recent");
    });
  });
}
