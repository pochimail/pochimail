import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { toast } from "@pochimail/ui/components/sonner";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { gmailMessageSchema } from "#shared/gmail-message.ts";
import type { DocumentRow } from "./documents-view.ts";

export interface Opening {
  readonly target: "folder" | "email";
  readonly open: () => void;
}

export function useOpenDocument(t: T): (file: DocumentRow) => Opening | null {
  const { list } = useSelectedAccounts();
  return (file) => {
    const { path } = file;
    if (path !== null)
      return {
        target: "folder",
        open: () =>
          void window.pochimail.showInFinder(path).catch((error) => {
            logFailure("folder.show", error);
            toast.error(t("documents.file.showFailed"));
          }),
      };
    const account = list.find(({ id }) => id === file.accountId);
    const message = gmailMessageSchema.safeParse({
      account: account?.provider === "google" ? account.displayName : undefined,
      messageId: parseDocumentId(file.id)?.messageId,
    });
    if (!message.success) return null;
    return {
      target: "email",
      open: () =>
        void window.pochimail.openGmailMessage(message.data).catch((error) => {
          logFailure("gmail.open", error);
          toast.error(t("section.panel.gmailFailed"));
        }),
    };
  };
}
