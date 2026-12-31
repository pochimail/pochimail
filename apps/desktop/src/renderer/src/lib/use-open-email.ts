import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { gmailMessageSchema } from "#shared/gmail-message.ts";
import { logFailure } from "./log-failure.ts";
import { useSelectedAccounts } from "./use-selected-accounts.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** Shows one email in the web mail of its account. */
export interface OpenEmail {
  readonly label: MessageKey;
  readonly open: () => void;
}

export function useOpenEmail(): (
  accountId: string,
  messageId: string | undefined,
) => OpenEmail | null {
  const t = useT();
  const client = useWorkerClient();
  const { list } = useSelectedAccounts();
  const failed = (operation: string, problem: MessageKey) => (error: unknown) => {
    logFailure(operation, error);
    toast.error(t(problem));
  };
  return (accountId, messageId) => {
    const account = list.find(({ id }) => id === accountId);
    if (account === undefined || messageId === undefined) return null;
    if (account.provider === "microsoft") {
      const report = failed("accounts.openEmail", "section.panel.outlookFailed");
      return {
        label: "section.panel.outlook",
        open: () =>
          void client
            .call("accounts.openEmail", { accountId, messageId })
            .then(({ opened }) => {
              if (!opened) report(new Error("not opened"));
            })
            .catch(report),
      };
    }
    const message = gmailMessageSchema.safeParse({
      account: account.provider === "google" ? account.displayName : undefined,
      messageId,
    });
    if (!message.success) return null;
    return {
      label: "section.panel.gmail",
      open: () =>
        void window.pochimail
          .openGmailMessage(message.data)
          .catch(failed("gmail.open", "section.panel.gmailFailed")),
    };
  };
}
