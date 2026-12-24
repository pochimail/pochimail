import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { type PolicyDenialReason, PolicyDenied } from "../errors.ts";
import { ACTION_KINDS, type Command } from "../model/action.ts";
import {
  type AcceptedRule,
  RULE_BATCH_LIMIT,
  RULE_CONFIDENCE_THRESHOLD,
  RULE_MIN_AGE_MS,
} from "./accepted-rules.ts";

export interface RuleEvidence {
  readonly rules: readonly AcceptedRule[];
  readonly now: string;
  readonly oldestReceivedAt: string;
  readonly newestReceivedAt: string;
  readonly hasProtectedMail: boolean;
}

export interface AuthorizationContext {
  readonly workspaceId: WorkspaceId;
  readonly categories: readonly string[];
  readonly protectedCategories: readonly string[];
  readonly confidence: number;
  readonly userConfirmed: boolean;
  readonly byRule?: RuleEvidence;
}

export type Authorization = { readonly mode: "auto" | "confirmed" };

const deny = (reason: PolicyDenialReason) => err(new PolicyDenied(reason));
const hasProtected = (ctx: AuthorizationContext) =>
  ctx.categories.some((c) => ctx.protectedCategories.includes(c));

function acceptedRules(
  command: Command,
  ctx: AuthorizationContext,
  evidence: RuleEvidence,
): Result<Authorization, PolicyDenied> {
  const [category, ...others] = ctx.categories;
  if (category === undefined) return deny("unknown-category");
  if (!(ctx.confidence >= UNSURE_BELOW)) return deny("unsure-category");
  if (hasProtected(ctx)) return deny("protected-category");
  if (command.kind !== "archive") return deny("not-autopilot-eligible");
  if (!(ctx.confidence >= RULE_CONFIDENCE_THRESHOLD)) return deny("below-confidence-threshold");
  const rule = evidence.rules.find((r) => r.type === category);
  if (rule === undefined || others.length > 0) return deny("no-accepted-rule");
  if (evidence.hasProtectedMail) return deny("protected-mail");
  if (command.messageIds.length > RULE_BATCH_LIMIT) return deny("over-rule-limit");
  if (!(Date.parse(evidence.oldestReceivedAt) > Date.parse(rule.since)))
    return deny("received-before-rule");
  if (!(Date.parse(evidence.newestReceivedAt) <= Date.parse(evidence.now) - RULE_MIN_AGE_MS))
    return deny("too-recent");
  return ok({ mode: "auto" });
}

function consentRules(
  command: Command,
  ctx: AuthorizationContext,
): Result<Authorization, PolicyDenied> {
  if (!ACTION_KINDS.includes(command.kind)) return deny("unknown-action-kind");
  if (ctx.userConfirmed) return ok({ mode: "confirmed" });
  if (ctx.byRule === undefined) return deny("needs-confirmation");
  return acceptedRules(command, ctx, ctx.byRule);
}

function principalMayAct(_ctx: AuthorizationContext): boolean {
  return true;
}

export function authorize(
  command: Command,
  ctx: AuthorizationContext,
): Result<Authorization, PolicyDenied> {
  const decision = consentRules(command, ctx);
  if (!decision.ok) return decision;
  return principalMayAct(ctx) ? decision : deny("needs-confirmation");
}
