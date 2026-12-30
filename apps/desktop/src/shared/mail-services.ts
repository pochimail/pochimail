import type { ImapProviderId } from "@pochimail/imap/presets";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";

interface MailService {
  /** What an account of this provider is called wherever it shows. */
  readonly name: string;
  /** What a refused password says. */
  readonly refused: MessageKey;
}

/** The IMAP providers the app knows by name; an account of any other reads as plain email. */
export const MAIL_SERVICES: Partial<Record<ImapProviderId, MailService>> = {
  yahoo: { name: "Yahoo Mail", refused: "connect.imap.wrongPassword.app" },
};
