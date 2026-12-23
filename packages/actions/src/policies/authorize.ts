import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { type PolicyDenialReason, PolicyDenied } from "../errors.ts";
import type { Command } from "../model/action.ts";
import {
  AUTOPILOT_CONFIDENCE_THRESHOLD,
  AUTOPILOT_ELIGIBLE,
  type AutonomyLevel,
  isActionKind,
} from "./autonomy.ts";

export interface AuthorizationContext {
  readonly workspaceId: WorkspaceId;
  readonly autonomy: AutonomyLevel;
  readonly categories: readonly string[];
  readonly protectedCategories: readonly string[];
  readonly confidence: number;
  readonly userConfirmed: boolean;
}

export type Authorization = { readonly mode: "auto" | "confirmed" };

const deny = (reason: PolicyDenialReason) => err(new PolicyDenied(reason));
const hasProtected = (ctx: AuthorizationContext) =>
  ctx.categories.some((c) => ctx.protectedCategories.includes(c));

function autopilotRules(
  command: Command,
  ctx: AuthorizationContext,
): Result<Authorization, PolicyDenied> {
  if (ctx.categories.length === 0) return deny("unknown-category");
  if (!(ctx.confidence >= UNSURE_BELOW)) return deny("unsure-category");
  if (hasProtected(ctx)) return deny("protected-category");
  if (!AUTOPILOT_ELIGIBLE[command.kind]) return deny("not-autopilot-eligible");
  if (!(ctx.confidence >= AUTOPILOT_CONFIDENCE_THRESHOLD))
    return deny("below-confidence-threshold");
  return ok({ mode: "auto" });
}

function autonomyRules(
  command: Command,
  ctx: AuthorizationContext,
): Result<Authorization, PolicyDenied> {
  if (!isActionKind(command.kind)) return deny("unknown-action-kind");

  switch (ctx.autonomy) {
    case "just-look":
      return deny("read-only");
    case "suggest":
      return ctx.userConfirmed ? ok({ mode: "confirmed" }) : deny("needs-confirmation");
    case "autopilot":
      return ctx.userConfirmed ? ok({ mode: "confirmed" }) : autopilotRules(command, ctx);
    default: {
      const unreachable: never = ctx.autonomy;
      return unreachable;
    }
  }
}

function principalMayAct(_ctx: AuthorizationContext): boolean {
  return true;
}

export function authorize(
  command: Command,
  ctx: AuthorizationContext,
): Result<Authorization, PolicyDenied> {
  const decision = autonomyRules(command, ctx);
  if (!decision.ok) return decision;
  return principalMayAct(ctx) ? decision : deny("needs-confirmation");
}
