import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useNeedsReauth } from "#renderer/lib/needs-reauth.tsx";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useLiveScanJobs, useSeenProgress } from "#renderer/lib/scan-status.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export type AccountState =
  | { readonly kind: "signedOut" }
  | { readonly kind: "reading"; readonly read: number }
  | { readonly kind: "ready"; readonly emails: number }
  | { readonly kind: "unread" };

export const accountStateOf = (account: {
  readonly signedOut: boolean;
  readonly reading: boolean;
  readonly read: number;
  readonly emails: number;
}): AccountState => {
  if (account.signedOut) return { kind: "signedOut" };
  if (account.reading) return { kind: "reading", read: account.read };
  if (account.emails > 0) return { kind: "ready", emails: account.emails };
  return { kind: "unread" };
};

export const accountStateWords = (state: AccountState, t: T): string => {
  switch (state.kind) {
    case "signedOut":
      return t("switcher.state.signedOut");
    case "reading":
      return state.read === 0
        ? t("switcher.state.readingStart")
        : t("switcher.state.reading", { count: state.read });
    case "ready":
      return t("switcher.state.ready", { count: state.emails });
    case "unread":
      return t("switcher.state.unread");
    default:
      return state satisfies never;
  }
};

export function useAccountStates(): (accountId: string) => AccountState {
  const client = useWorkerClient();
  const needsReauth = useNeedsReauth();
  const jobs = useLiveScanJobs();
  const progress = useSeenProgress();
  const mailbox = useQuery({
    queryKey: queryKeys.overviewMailbox(),
    queryFn: () => client.call("overview.mailbox", {}),
  });
  return (accountId) => {
    const job = jobs.find((entry) => entry.accountId === accountId);
    return accountStateOf({
      signedOut: needsReauth.some((entry) => entry.accountId === accountId),
      reading: job !== undefined,
      read: progress[accountId]?.event.processed ?? job?.processed ?? 0,
      emails: mailbox.data?.accounts.find((entry) => entry.accountId === accountId)?.emails ?? 0,
    });
  };
}
