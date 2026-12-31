import type { MailService } from "#providers/declaration-types.ts";

export const icloud: MailService = {
  name: "iCloud Mail",
  label: "connect.imap.appPassword.icloud",
  refused: "connect.imap.wrongPassword.icloud",
  webmail: "https://www.icloud.com/mail/",
  passwordPage: "https://account.apple.com/",
  // Apple documents both forms of a user name, and some clients only get in with the short one.
  shortUserName: true,
};
