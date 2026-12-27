import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { type PolicyDenialReason, PolicyDenied } from "../errors.ts";
import { ACTION_KINDS, type Command } from "../model/action.ts";
import { type AcceptedSender, AUTOMATIC_BATCH_LIMIT } from "./accepted-senders.ts";

export interface SenderEvidence {
  readonly accepted: AcceptedSender;
  readonly senderHashes: readonly string[];
  readonly oldestReceivedAt: string;
  readonly hasProtectedMail: boolean;
}

export interface AuthorizationContext {
  readonly workspaceId: WorkspaceId;
  readonly categories: readonly string[];
  readonly protectedCategories: readonly string[];
  readonly confidence: number;
  readonly userConfirmed: boolean;
  readonly automatic?: SenderEvidence;
}

export type Authorization = { readonly mode: "auto" | "confirmed" };

const deny = (reason: PolicyDenialReason) => err(new PolicyDenied(reason));
const hasProtected = (ctx: AuthorizationContext) =>
  ctx.categories.some((c) => ctx.protectedCategories.includes(c));

function acceptedSender(
  command: Command,
  ctx: AuthorizationContext,
  evidence: SenderEvidence,
): Result<Authorization, PolicyDenied> {
  if (ctx.categories.length === 0) return deny("unknown-category");
  if (!(ctx.confidence >= UNSURE_BELOW)) return deny("unsure-category");
  if (hasProtected(ctx)) return deny("protected-category");
  if (command.kind !== "archive") return deny("not-autopilot-eligible");
  const { senderHash, since, mode } = evidence.accepted;
  if (
    mode === "failed" ||
    senderHash === "" ||
    evidence.senderHashes.length === 0 ||
    evidence.senderHashes.some((hash) => hash !== senderHash)
  )
    return deny("sender-not-accepted");
  if (evidence.hasProtectedMail) return deny("protected-mail");
  if (command.messageIds.length > AUTOMATIC_BATCH_LIMIT) return deny("over-automatic-limit");
  if (!(Date.parse(evidence.oldestReceivedAt) > Date.parse(since)))
    return deny("received-before-accepted");
  return ok({ mode: "auto" });
}

function consentRules(
  command: Command,
  ctx: AuthorizationContext,
): Result<Authorization, PolicyDenied> {
  if (!ACTION_KINDS.includes(command.kind)) return deny("unknown-action-kind");
  if (ctx.userConfirmed) return ok({ mode: "confirmed" });
  if (ctx.automatic === undefined) return deny("needs-confirmation");
  return acceptedSender(command, ctx, ctx.automatic);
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
