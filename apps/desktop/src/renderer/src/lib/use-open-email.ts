import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { gmailMessageSchema } from "#shared/gmail-message.ts";
import { logFailure } from "./log-failure.ts";
import { useSelectedAccounts } from "./use-selected-accounts.ts";

export function useOpenEmail(): (
  accountId: string,
  messageId: string | undefined,
) => (() => void) | null {
  const t = useT();
  const { list } = useSelectedAccounts();
  return (accountId, messageId) => {
    const account = list.find(({ id }) => id === accountId);
    const message = gmailMessageSchema.safeParse({
      account: account?.provider === "google" ? account.displayName : undefined,
      messageId,
    });
    if (!message.success) return null;
    return () =>
      void window.pochimail.openGmailMessage(message.data).catch((error) => {
        logFailure("gmail.open", error);
        toast.error(t("section.panel.gmailFailed"));
      });
  };
}
