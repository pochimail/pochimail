import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { logFailure } from "./log-failure.ts";
import { openableEmailQuery } from "./query/account-queries.ts";
import { useSelectedAccounts } from "./use-selected-accounts.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** Opens one email outside the app. */
export type OpenEmail = () => void;

/** Null where the email cannot be opened: no web page and no mail app. */
export function useOpenEmail(): (
  accountId: string,
  messageId: string | undefined,
) => OpenEmail | null {
  const t = useT();
  const client = useWorkerClient();
  const { list } = useSelectedAccounts();
  const openable = useQuery(
    openableEmailQuery(
      client,
      list.map(({ id }) => id),
    ),
  ).data;
  return (accountId, messageId) => {
    if (messageId === undefined || openable?.includes(accountId) !== true) return null;
    const failed = (error: unknown) => {
      logFailure("accounts.openEmail", error);
      toast.error(t("email.openFailed"));
    };
    return () =>
      void client
        .call("accounts.openEmail", { accountId, messageId })
        .then(({ opened }) => {
          if (!opened) failed(new Error("not opened"));
        })
        .catch(failed);
  };
}
