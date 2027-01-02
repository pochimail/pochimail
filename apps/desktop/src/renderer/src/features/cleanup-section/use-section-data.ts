import type { EmailType } from "@pochimail/classification/model/email-type";
import { useQuery } from "@tanstack/react-query";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { sectionQuery } from "#renderer/lib/query/review-queries.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";
import type { SectionTotals } from "./section-plan.ts";

export function useSectionData(type: CleanupType) {
  const client = useWorkerClient();
  const { accountIds, list, loaded } = useSelectedAccounts();
  const totals = useQuery(sectionQuery(client, type, accountIds));
  return {
    accountIds,
    accounts: list,
    noAccount: loaded && accountIds.length === 0,
    totals,
  };
}

export function useOutsideTotals(
  type: EmailType,
  accountIds: readonly string[],
  except: InputOf<"review.section">["except"],
  all: SectionTotals | undefined,
) {
  const client = useWorkerClient();
  const narrowed = (except ?? []).length > 0;
  const outside = useQuery({
    queryKey: [...queryKeys.section(type, accountIds), except],
    enabled: accountIds.length > 0 && narrowed,
    placeholderData: (previous) => previous ?? all,
    queryFn: () => client.call("review.section", { accountIds: [...accountIds], type, except }),
  });
  const retry = () => void outside.refetch();
  if (!narrowed) return { sure: all?.sure, fresh: true, failed: false, retry };
  return {
    sure: outside.data?.sure,
    fresh: outside.isSuccess && !outside.isPlaceholderData && !outside.isFetching,
    failed: outside.isError,
    retry,
  };
}

export type OutsideTotals = ReturnType<typeof useOutsideTotals>;
