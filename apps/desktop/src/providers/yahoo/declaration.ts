import type { MailService } from "#providers/declaration-types.ts";

export const yahoo = {
  id: "yahoo",
  name: "Yahoo Mail",
  menuName: "Yahoo",
  accountName: "Yahoo Mail",
  wantsAppPassword: true,
  webmail: "https://mail.yahoo.com/",
  passwordPage: "https://login.yahoo.com/account/security",
} as const satisfies MailService;
