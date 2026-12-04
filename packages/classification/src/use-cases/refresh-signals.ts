import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { SignalDetected } from "../events.ts";
import type { StoredSignal } from "../model/signal.ts";
import type { SignalSettings } from "../model/signal-settings.ts";
import type { ClassificationUnitOfWork } from "../ports/unit-of-work.ts";
import type { DetectSignalsError } from "./detect-signals.ts";
import { EvaluateSignals } from "./evaluate-signals.ts";

const PAGE = 500;

export interface RefreshSignalsRequest {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId;
}

const shapeOf = (signals: readonly StoredSignal[] = []): string =>
  signals
    .map((s) => `${s.kind}:${s.confidence}`)
    .sort()
    .join(",");

const byMessage = (signals: readonly StoredSignal[]): Map<MessageId, StoredSignal[]> => {
  const grouped = new Map<MessageId, StoredSignal[]>();
  for (const s of signals) grouped.set(s.messageId, [...(grouped.get(s.messageId) ?? []), s]);
  return grouped;
};

/** The messages whose signals differ from what is stored, their new rows, and the rows of kinds they did not carry before. */
function changesOf(
  ids: readonly MessageId[],
  evaluated: readonly StoredSignal[],
  stored: readonly StoredSignal[],
): { stale: MessageId[]; rows: StoredSignal[]; added: StoredSignal[] } {
  const now = byMessage(evaluated);
  const before = byMessage(stored);
  const stale = ids.filter((id) => shapeOf(now.get(id)) !== shapeOf(before.get(id)));
  const firstSeen = new Map(stored.map((s) => [`${s.messageId}:${s.kind}`, s.detectedAt]));
  const rows = stale.flatMap((id) =>
    (now.get(id) ?? []).map((s) => ({
      ...s,
      detectedAt: firstSeen.get(`${s.messageId}:${s.kind}`) ?? s.detectedAt,
    })),
  );
  return { stale, rows, added: rows.filter((s) => !firstSeen.has(`${s.messageId}:${s.kind}`)) };
}

/**
 * Brings the stored signals of an account's decided mail up to date with the clock: the age-based rules change
 * while the mail sits still, and the lists and the Overview read what is stored. Walks the account a page at a time;
 * each page is read, compared and written in one transaction, so a scan's own writes never interleave with it, and
 * only the messages whose signals changed are written. `pause` runs between pages so the caller can let the process
 * breathe. A signal kind the message did not carry before is announced like a detection; one that only changed
 * confidence or went away is not.
 */
export class RefreshSignals {
  constructor(
    private readonly deps: {
      readonly uow: ClassificationUnitOfWork;
      readonly clock: Clock;
      readonly pause: () => Promise<void>;
      readonly settings?: SignalSettings;
    },
  ) {}

  async execute(
    request: RefreshSignalsRequest,
    signal: CancelSignal,
  ): AsyncResult<{ readonly changed: number }, DetectSignalsError> {
    const { uow, pause } = this.deps;
    let after: MessageId | undefined;
    let changed = 0;
    for (;;) {
      if (signal.aborted) return err(new Cancelled());
      const ids = await uow.reads.signalFacts.listDecided(
        request.workspaceId,
        request.accountId,
        after,
        PAGE,
      );
      if (!ids.ok) return ids;
      const last = ids.value.at(-1);
      if (last === undefined) return ok({ changed });
      const page = await this.refreshPage(request, ids.value, signal);
      if (!page.ok) return page;
      changed += page.value;
      after = last;
      await pause();
    }
  }

  private refreshPage(
    request: RefreshSignalsRequest,
    ids: readonly MessageId[],
    signal: CancelSignal,
  ): AsyncResult<number, DetectSignalsError> {
    const { uow, clock } = this.deps;
    const ws = request.workspaceId;
    return uow.run(async (tx) => {
      const evaluated = await new EvaluateSignals({
        ...uow.reads,
        ...(this.deps.settings ? { settings: this.deps.settings } : {}),
      }).execute({ ...request, messageIds: ids }, clock.now());
      if (!evaluated.ok) return evaluated;
      const stored = await uow.reads.signals.listForMessages(ws, ids);
      if (!stored.ok) return stored;
      const changes = changesOf(ids, evaluated.value, stored.value);
      if (changes.stale.length === 0) return ok(0);
      const saved = await tx.repositories.signals.replaceForMessages(
        ws,
        changes.stale,
        changes.rows,
      );
      if (!saved.ok) return saved;
      for (const s of changes.added) {
        const event = {
          id: `signal:${s.messageId}:${s.kind}`,
          type: "SignalDetected",
          version: 1,
          workspaceId: s.workspaceId,
          occurredAt: s.detectedAt,
          payload: { messageId: s.messageId, kind: s.kind, confidence: s.confidence },
        } satisfies SignalDetected;
        const appended = await tx.events.append([event]);
        if (!appended.ok) return appended;
      }
      return ok(changes.stale.length);
    }, signal);
  }
}
