import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import type { DisplayFields } from "../ports/display-fields-reader.ts";
import { isAccountMail } from "./account-mail.ts";
import { registrableDomain } from "./registrable-domain.ts";

/** The name a screen shows: a person at a free mail host keeps the whole address. */
export function senderDisplay(name: string, address: string): Omit<DisplayFields, "id"> {
  const host = address.slice(address.lastIndexOf("@") + 1);
  const domain = registrableDomain(host);
  const flags = { domain, accountMail: isAccountMail(address) };
  if (name !== "") return { sender: name, ...flags };
  return { sender: FREE_MAIL_HOSTS.has(domain) ? address : host, ...flags };
}
