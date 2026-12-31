import type { MailService } from "#providers/declaration-types.ts";

export const yahoo: MailService = {
  name: "Yahoo Mail",
  refused: "connect.imap.wrongPassword.app",
  webmail: "https://mail.yahoo.com/",
  passwordPage: "https://login.yahoo.com/account/security",
};
