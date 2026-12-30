import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import type { DocumentRow } from "./documents-view.ts";

export interface Opening {
  readonly target: "folder" | "email";
  readonly open: () => void;
}

export function useOpenDocument(): (file: DocumentRow) => Opening | null {
  const t = useT();
  const openEmail = useOpenEmail();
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
    const open = openEmail(file.accountId, parseDocumentId(file.id)?.messageId);
    return open && { target: "email", open };
  };
}
