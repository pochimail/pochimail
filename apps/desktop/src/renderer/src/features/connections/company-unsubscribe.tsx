import { Button } from "@pochimail/ui/components/button";
import { toast } from "@pochimail/ui/components/sonner";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DoneSentence, useNotUnsubscribed } from "#renderer/lib/done-sentence.tsx";
import { takeFocus } from "#renderer/lib/link-row.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import {
  type PlanOutcome,
  planRunner,
  rowKey,
  type SectionRow,
} from "#renderer/lib/plan-runner.ts";
import {
  companySendersQuery,
  invalidateAfterCleanup,
  PLAN_KEY,
  useMoving,
} from "#renderer/lib/query/review-queries.ts";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useUndoBatches } from "#renderer/lib/use-undo-batches.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

/**
 * What a move would reach: in each account where Clean up is sure of every sender of the company,
 * the senders with mail to archive. Nothing when none of them has a list to leave.
 */
const offerOf = (rows: readonly SectionRow[]) => {
  const unsure = new Set(
    rows.filter((row) => row.confidence !== "sure").map((row) => row.accountId),
  );
  const reached = rows.filter((row) => !unsure.has(row.accountId) && row.actionableEmails > 0);
  const lists = reached.filter((row) => row.canUnsubscribe && !row.kept);
  const found = reached.reduce((total, row) => total + row.actionableEmails, 0);
  const emails = reached.reduce((total, row) => total + row.archivableEmails, 0);
  return lists.length === 0 ? undefined : { rows: reached, lists, found, emails };
};

type Offer = NonNullable<ReturnType<typeof offerOf>>;

/** With all their mail archived already, there is only the list to leave. */
export const unsubscribeLabel = ({ emails, lists }: Offer, t: T): string =>
  emails > 0
    ? t("section.act.unsubscribe", { count: emails })
    : t("section.act.unsubscribeOnly", { senders: lists.length });

export const unsubscribeTitle = (offer: Offer, t: T): string =>
  offer.emails > 0
    ? t("section.act.unsubscribe.title", { count: offer.emails, senders: offer.rows.length })
    : unsubscribeLabel(offer, t);

type Outcome = PlanOutcome & { readonly stillOn: readonly SectionRow[] };

export function useCompanyUnsubscribe(domain: string, accountIds: readonly string[]) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const senders = useQuery(companySendersQuery(client, domain, accountIds));
  const busy = useMoving();
  const undo = useUndoBatches();
  const move = useMutation({
    mutationKey: PLAN_KEY,
    mutationFn: async (offer: Offer): Promise<Outcome> => {
      const runner = planRunner(client, "newsletter", () => {});
      const left = new Set<string>();
      let failed = false;
      const release = holdSenderFill(client, queryClient);
      try {
        for (const row of offer.rows) {
          const before = runner.tally.unsubscribed;
          await runner.single(row, "unsubscribe");
          if (runner.tally.unsubscribed > before) left.add(rowKey(row));
        }
      } catch (error) {
        logFailure("cleanup.apply", error);
        failed = true;
      } finally {
        release();
      }
      const stillOn = offer.lists.filter((row) => !left.has(rowKey(row)));
      return { ...runner.tally, notUnsubscribed: [], failed, stillOn };
    },
    onSuccess: ({ failed }) => {
      if (failed) toast.error(t("review.failed"));
    },
    onSettled: () => invalidateAfterCleanup(queryClient),
  });
  return {
    offer: senders.data && offerOf(senders.data),
    busy,
    run: move.mutate,
    running: move.isPending,
    outcome: move.data,
    undone: undo.data,
    undo: (batchIds: readonly string[]) => undo.mutate(batchIds),
  };
}

export function CompanyNewsletters({
  state,
  count,
  confirming,
  focused,
  onAsk,
}: {
  readonly state: ReturnType<typeof useCompanyUnsubscribe>;
  /** Newsletters never opened, when nothing can be left. */
  readonly count: number;
  readonly confirming: boolean;
  /** The confirmation was just cancelled. */
  readonly focused: boolean;
  readonly onAsk: () => void;
}) {
  const t = useT();
  const { offer, outcome, running, busy } = state;
  const stillOn = useNotUnsubscribed(outcome?.stillOn ?? []);
  if (running) {
    return (
      <p role="status" className="m-0 text-body">
        {t("section.pochi.working")}
      </p>
    );
  }
  if (outcome !== undefined) {
    return (
      <section aria-live="polite" className="flex flex-col gap-1 text-body">
        {outcome.moved + outcome.unsubscribed + outcome.waiting > 0 && (
          <p className="m-0">
            <DoneSentence
              outcome={outcome}
              undo={state.undone}
              onUndo={() => state.undo(outcome.batchIds)}
            />
          </p>
        )}
        {stillOn !== "" && <p className="m-0 font-medium">{stillOn}</p>}
      </section>
    );
  }
  const found = offer?.found ?? count;
  if (found === 0) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="m-0 text-body font-semibold">
        {t("connections.newsletters.lead", { count: found })}
      </p>
      {offer !== undefined && !confirming && (
        <Button ref={focused ? takeFocus : undefined} disabled={busy} onClick={onAsk}>
          {unsubscribeLabel(offer, t)}
        </Button>
      )}
    </div>
  );
}
