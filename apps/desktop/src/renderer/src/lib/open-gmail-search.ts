import { toast } from "@pochimail/ui/components/sonner";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { GmailSearch } from "#shared/gmail-search.ts";
import { logFailure } from "./log-failure.ts";

export function openGmailSearch(search: GmailSearch, t: T): void {
  void window.pochimail.openGmailSearch(search).catch((error) => {
    logFailure("gmail.open", error);
    toast.error(t("section.panel.gmailFailed"));
  });
}
