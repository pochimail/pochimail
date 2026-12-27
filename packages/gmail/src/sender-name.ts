import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import { isAccountMail } from "@pochimail/mailbox/policies/account-mail";
import { registrableDomain } from "@pochimail/mailbox/policies/registrable-domain";

const decodeWords = (value: string): string =>
  value.replace(/=\?utf-8\?([bq])\?([^?]*)\?=/gi, (_, kind: string, data: string) =>
    kind.toLowerCase() === "b"
      ? Buffer.from(data, "base64").toString("utf8")
      : Buffer.from(
          data
            .replace(/_/g, " ")
            .replace(/=([0-9a-f]{2})/gi, (_m, hex: string) =>
              String.fromCharCode(Number.parseInt(hex, 16)),
            ),
          "latin1",
        ).toString("utf8"),
  );

export function senderName(from: string): string {
  const { name, address, host } = sender(from);
  if (name !== "") return name;
  return FREE_MAIL_HOSTS.has(registrableDomain(host)) ? address : host;
}

export const senderDomain = (from: string): string => registrableDomain(sender(from).host);

export const senderAccountMail = (from: string): boolean => isAccountMail(sender(from).address);

function sender(from: string): { name: string; address: string; host: string } {
  const open = from.lastIndexOf("<");
  const address = (open === -1 ? from : from.slice(open + 1, from.indexOf(">", open))).trim();
  const name = decodeWords(open === -1 ? "" : from.slice(0, open))
    .replace(/^["'\s]+|["'\s]+$/g, "")
    .trim();
  const at = address.lastIndexOf("@");
  return { name, address, host: at === -1 ? address : address.slice(at + 1) };
}
