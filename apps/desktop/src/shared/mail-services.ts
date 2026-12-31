import type { ImapProviderId } from "@pochimail/imap/presets";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";

interface MailService {
  /** What an account of this provider is called wherever it shows. */
  readonly name: string;
  /** What the password field is called, where the provider has its own word. */
  readonly label?: MessageKey;
  /** What a refused password says. */
  readonly refused: MessageKey;
  /** The provider's page where an app password is created; the only one the app opens for it. */
  readonly passwordPage?: string;
}

/** The IMAP providers the app knows by name; an account of any other reads as plain email. */
export const MAIL_SERVICES: Record<"icloud" | "yahoo", MailService> &
  Partial<Record<ImapProviderId, MailService>> = {
  icloud: {
    name: "iCloud Mail",
    label: "connect.imap.appPassword.icloud",
    refused: "connect.imap.wrongPassword.icloud",
    passwordPage: "https://account.apple.com/",
  },
  yahoo: {
    name: "Yahoo Mail",
    refused: "connect.imap.wrongPassword.app",
    passwordPage: "https://login.yahoo.com/account/security",
  },
};
