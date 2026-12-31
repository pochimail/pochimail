import { createHash } from "node:crypto";
import type { Account } from "@pochimail/accounts/model/account";
import { ActionId } from "@pochimail/actions/ids";
import type { Action, Command } from "@pochimail/actions/model/action";
import type { AcceptedSender } from "@pochimail/actions/policies/accepted-senders";
import { ApplyAction } from "@pochimail/actions/use-cases/apply-action";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { Clock } from "@pochimail/kernel/clock";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import type { ManageSettings } from "./manage-settings.ts";
import { unwrapOrThrow } from "./unwrap-or-throw.ts";

export interface ApplyProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly uow: WorkflowUnitOfWork;
  readonly providerFor: (account: Account) => MailProvider;
  readonly onQueued: () => void;
  readonly settings: Pick<ManageSettings, "get">;
}

type ApplyInput = Omit<InputOf<"cleanup.apply">, "confirmed"> & { readonly confirmed: boolean };

export const PROTECTED_CATEGORIES: readonly EmailType[] = ["personal"];

async function idempotencyKey(
  deps: ApplyProcedureDeps,
  accountId: string,
  kind: string,
  messageIds: readonly MessageId[],
  label: string | undefined,
): Promise<string> {
  const digest = createHash("sha256")
    .update([...[...messageIds].sort(), label ?? ""].join(","))
    .digest("hex");
  for (let round = 0; ; round += 1) {
    const key = `cleanup:${accountId}:${kind}:${digest}:${round}`;
    const entries = unwrapOrThrow(await deps.uow.reads.actionLog.listForKey(deps.workspaceId, key));
    if (!entries.some((entry) => entry.outcome === "undone")) return key;
  }
}

const commandOf = (input: ApplyInput, messageIds: readonly MessageId[]): Command =>
  input.kind === "label"
    ? {
        kind: "apply-label",
        messageIds: [...messageIds],
        ...(input.label ? { label: input.label } : {}),
      }
    : { kind: input.kind, messageIds: [...messageIds] };

export function createApplyProcedure(deps: ApplyProcedureDeps) {
  const { uow, workspaceId } = deps;
  const appliers = new Map<string, ApplyAction>();
  const applierFor = (account: Account): ApplyAction => {
    let applier = appliers.get(account.id);
    if (applier === undefined) {
      applier = new ApplyAction({
        uow,
        provider: deps.providerFor(account),
        clock: deps.clock,
        ids: deps.ids,
      });
      appliers.set(account.id, applier);
    }
    return applier;
  };

  const isKept = async (accountId: AccountId, senderHash: string): Promise<boolean> =>
    senderHash !== "" &&
    unwrapOrThrow(await uow.reads.keepRules.list(workspaceId, accountId, senderHash)).length > 0;

  const vet = async (
    accountId: AccountId,
    { messageIds: requested, kind, includeProtected }: ApplyInput,
    automatic: boolean,
  ) => {
    const ids: MessageId[] = [];
    const categories = new Set<string>();
    const received: string[] = [];
    const senderHashes = new Set<string>();
    let refused = 0;
    for (const raw of new Set(requested)) {
      const id = MessageId(raw);
      const message = id.ok ? await uow.reads.messages.get(workspaceId, id.value) : undefined;
      const mine = message?.ok === true && message.value.accountId === accountId;
      if (
        !mine ||
        PROTECTED_CATEGORIES.some((c) => c === message.value.category) ||
        ((automatic || kind === "unsubscribe") &&
          (await isKept(accountId, message.value.senderHash)))
      ) {
        refused += 1;
        continue;
      }
      ids.push(message.value.id);
      categories.add(message.value.category);
      received.push(message.value.receivedAt);
      senderHashes.add(message.value.senderHash);
    }
    received.sort();
    const vetted = { categories: [...categories], received, senderHashes: [...senderHashes] };
    if (includeProtected === true) return { ...vetted, allowed: ids, refused };
    const signals = unwrapOrThrow(
      await uow.reads.mailboxFacts.signals(workspaceId, accountId, ids, deps.clock.now()),
    );
    const guarded = new Set(
      signals.filter((s) => PROTECTING_SIGNALS.includes(s.kind)).map((s) => s.messageId),
    );
    const allowed = ids.filter((id) => !guarded.has(id));
    return { ...vetted, allowed, refused: refused + ids.length - allowed.length };
  };

  const senderEvidence = (
    accepted: AcceptedSender | undefined,
    { received, senderHashes }: { received: string[]; senderHashes: string[] },
  ) =>
    accepted === undefined
      ? {}
      : {
          automatic: {
            accepted,
            senderHashes,
            oldestReceivedAt: received[0] ?? "",
            hasProtectedMail: false,
          },
        };

  const appliedBeforeFailure = async (key: string): Promise<number> => {
    const entries = unwrapOrThrow(await uow.reads.actionLog.listForKey(workspaceId, key));
    return entries
      .filter((entry) => entry.outcome === "applied")
      .reduce((sum, entry) => sum + entry.command.messageIds.length, 0);
  };

  /** Why a label cannot be applied yet, on a provider where it would take a folder. */
  const folderConsent = async (
    account: Account,
    kind: ApplyInput["kind"],
  ): Promise<"ask" | "off" | undefined> => {
    if (kind !== "label") return undefined;
    const answer = unwrapOrThrow(await deps.settings.get(workspaceId)).labelFolders[account.id];
    if (answer !== undefined) return answer ? undefined : "off";
    const needed = await deps
      .providerFor(account)
      .needsLabelFolders?.(new AbortController().signal);
    // Unreachable: the label is queued like any change, and refused later if it needs a folder.
    return needed?.ok && needed.value ? "ask" : undefined;
  };

  const heldBack = async (account: Account, input: ApplyInput) => {
    const folders = await folderConsent(account, input.kind);
    if (folders === undefined) return undefined;
    const batchId = input.batchId ?? `batch_${crypto.randomUUID()}`;
    return { batchId, applied: 0, queued: 0, refused: 0, failed: 0, folders };
  };

  const applyTo = async (
    account: Account,
    input: ApplyInput,
    accepted: AcceptedSender | undefined,
  ): Promise<OutputOf<"cleanup.apply">> => {
    const accountId = account.id;
    const vetted = await vet(accountId, input, accepted !== undefined);
    const { allowed, categories, refused } = vetted;
    const batchId = input.batchId ?? `batch_${crypto.randomUUID()}`;
    if (allowed.length === 0) return { batchId, applied: 0, queued: 0, refused, failed: 0 };

    const decisions = unwrapOrThrow(await uow.reads.mailboxFacts.decisions(workspaceId, allowed));
    const confidence =
      decisions.length < allowed.length ? 0 : Math.min(...decisions.map((d) => d.confidence));
    const action: Action = {
      schemaVersion: 1,
      id: unwrap(ActionId(deps.ids.next("act"))),
      workspaceId,
      ...(input.suggestionId === undefined ? {} : { suggestionId: input.suggestionId }),
      idempotencyKey: await idempotencyKey(deps, accountId, input.kind, allowed, input.label),
      command: commandOf(input, allowed),
      createdAt: deps.clock.now().toISOString(),
    };
    const authorization = {
      categories,
      protectedCategories: PROTECTED_CATEGORIES,
      confidence,
      userConfirmed: input.confirmed,
      ...senderEvidence(accepted, vetted),
    };
    const report = await applierFor(account).execute(
      { batchId, items: [{ action, authorization }] },
      new AbortController().signal,
    );
    const outcome = report.outcomes[0];
    if (outcome === undefined || outcome.status === "failed") {
      const applied = await appliedBeforeFailure(action.idempotencyKey);
      return { batchId, applied, queued: 0, refused, failed: allowed.length - applied };
    }
    if (outcome.status === "refused")
      return { batchId, applied: 0, queued: 0, refused: refused + allowed.length, failed: 0 };
    if (outcome.status === "queued") {
      deps.onQueued();
      return { batchId, applied: 0, queued: allowed.length, refused, failed: 0 };
    }
    const first = unwrapOrThrow(await uow.reads.actionLog.get(workspaceId, outcome.logId));
    return {
      batchId: first.batchId ?? batchId,
      applied: allowed.length,
      queued: 0,
      refused,
      failed: 0,
    };
  };

  return async (
    input: ApplyInput,
    accepted?: AcceptedSender,
  ): Promise<OutputOf<"cleanup.apply">> => {
    const accountId = unwrapOrThrow(AccountId(input.accountId));
    const account = unwrapOrThrow(await uow.reads.accounts.get(workspaceId, accountId));
    return (await heldBack(account, input)) ?? applyTo(account, input, accepted);
  };
}
