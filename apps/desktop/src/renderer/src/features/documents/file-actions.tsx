import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { toast } from "@pochimail/ui/components/sonner";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { gmailMessageSchema } from "#shared/gmail-message.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

type DocumentFile = OutputOf<"documents.files">["files"][number];

export function FileActions({
  file,
  describedBy,
  t,
}: {
  readonly file: DocumentFile;
  readonly describedBy: string;
  readonly t: T;
}) {
  const { list } = useSelectedAccounts();
  const account = list.find(({ id }) => id === file.accountId);
  const message = gmailMessageSchema.safeParse({
    account: account?.provider === "google" ? account.displayName : undefined,
    messageId: parseDocumentId(file.id)?.messageId,
  });
  const { path } = file;
  if (path === null && !message.success) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {path !== null && (
        <Button
          variant="secondary"
          size="sm"
          aria-describedby={describedBy}
          onClick={() =>
            void window.pochimail.showInFinder(path).catch((error) => {
              logFailure("folder.show", error);
              toast.error(t("documents.file.showFailed"));
            })
          }
        >
          {t("documents.file.show")}
        </Button>
      )}
      {message.success && (
        <Button
          variant="ghost"
          size="sm"
          className="first:-ml-2.5"
          aria-describedby={describedBy}
          onClick={() =>
            void window.pochimail.openGmailMessage(message.data).catch((error) => {
              logFailure("gmail.open", error);
              toast.error(t("section.panel.gmailFailed"));
            })
          }
        >
          {t("section.panel.gmail")}
          <Icon name="ext" className="size-4" />
        </Button>
      )}
    </span>
  );
}
