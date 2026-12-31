import type { MailService } from "#providers/declaration-types.ts";

export const icloud = {
  id: "icloud",
  name: "iCloud Mail",
  menuName: "iCloud",
  accountName: "iCloud Mail",
  webmail: "https://www.icloud.com/mail/",
  passwordPage: "https://account.apple.com/",
  // Apple documents both forms of a user name, and some clients only get in with the short one.
  shortUserName: true,
} as const satisfies MailService;
