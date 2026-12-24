import { useQueries, useQuery } from "@tanstack/react-query";
import { CLEANUP_TYPES } from "./cleanup-types.ts";
import { type Cleanup, cleanupOf, type Reading, readingOf, type Sections } from "./moves.ts";
import { useSignedOut } from "./needs-reauth.tsx";
import { digestQuery } from "./query/digest-query.ts";
import { documentKindsQuery } from "./query/document-queries.ts";
import { sectionQuery } from "./query/review-queries.ts";
import { useScanFailure } from "./scan-failure.ts";
import { useScanStatus, useSeenProgress } from "./scan-status.tsx";
import { useSelectedAccounts } from "./use-selected-accounts.ts";
import { useChecking } from "./use-start-scan.ts";
import { useWorkerClient } from "./worker-context.tsx";

export type CleanupMoves =
  | { readonly status: "pending" | "error" | "noAccount" }
  | { readonly status: "ready"; readonly cleanup: Cleanup; readonly accounts: number };

export interface ReadState {
  readonly status: "pending" | "failed" | "settled";
  readonly reading: Reading | null;
  readonly retry: () => void;
}

export function useReading(accountIds: readonly string[]): ReadState {
  const client = useWorkerClient();
  const seen = useSeenProgress();
  const signedOut = useSignedOut(accountIds);
  const tracked = accountIds.filter((id) => !signedOut.includes(id));
  const digests = useQueries({
    queries: tracked.map((accountId) => digestQuery(client, accountId)),
  });
  const unsettled = (state: "isPending" | "isError") =>
    tracked.some(
      (id, index) =>
        seen[id]?.event.phase !== "done" &&
        digests[index]?.[state] === true &&
        digests[index]?.data === undefined,
    );
  const unread = tracked.filter(
    (id, index) =>
      seen[id]?.event.phase !== "done" && digests[index]?.data?.generatedAt === undefined,
  );
  const scan = useScanStatus(unread);
  const failure = useScanFailure();
  const checking = useChecking();
  const reading = readingOf(scan, failure?.afterFirstRead ? undefined : failure, unread.length > 0);
  const unknown =
    unread.length > 0 && !scan.active && failure === undefined && (checking || !scan.known);
  const retry = () => {
    for (const digest of digests) if (digest.isError) void digest.refetch();
  };
  if (unsettled("isError")) return { status: "failed", reading: null, retry };
  if (unsettled("isPending") || unknown) return { status: "pending", reading: null, retry };
  return { status: "settled", reading, retry };
}

export function useSectionTotals(accountIds: readonly string[]) {
  const client = useWorkerClient();
  const reads = useQueries({
    queries: CLEANUP_TYPES.map((type) => sectionQuery(client, type, accountIds)),
  });
  const [notification, newsletter, promotion] = reads;
  const sections: Sections | undefined =
    notification?.data && newsletter?.data && promotion?.data
      ? { notification: notification.data, newsletter: newsletter.data, promotion: promotion.data }
      : undefined;
  const retry = () => {
    for (const each of reads) if (each.isError) void each.refetch();
  };
  return { sections, failed: reads.some((each) => each.isError), retry };
}

export function useCleanupMoves(): CleanupMoves & {
  readonly retry: () => void;
  readonly reading: Reading | null;
} {
  const client = useWorkerClient();
  const { accountIds, loaded } = useSelectedAccounts();
  const read = useReading(accountIds);
  const { reading } = read;
  const enabled = accountIds.length > 0;
  const totals = useSectionTotals(accountIds);
  const documents = useQuery(documentKindsQuery(client, accountIds));
  const retry = () => {
    read.retry();
    totals.retry();
    if (documents.isError) void documents.refetch();
  };
  if (loaded && !enabled) return { status: "noAccount", retry, reading };
  if (read.status === "failed" || totals.failed || documents.isError)
    return { status: "error", retry, reading };
  if (read.status === "pending" || !totals.sections || !documents.data)
    return { status: "pending", retry, reading };
  return {
    status: "ready",
    retry,
    reading,
    accounts: accountIds.length,
    cleanup: cleanupOf(totals.sections, documents.data.kinds),
  };
}
