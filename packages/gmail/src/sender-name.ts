import { registrableDomain } from "@pochimail/mailbox/policies/registrable-domain";

/** One RFC 2047 encoded word (`=?utf-8?B?...?=`), decoded; anything else is left as it came. */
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

/**
 * What a screen calls a sender: the display name in the From header, else the address's domain. Never the whole
 * address (ADR 0014: shown from a live read, held in memory only).
 */
export function senderName(from: string): string {
  const { name, host } = sender(from);
  return name !== "" ? name : host;
}

/** The sender's registrable domain, read from the From header: never kept as an address. */
export const senderDomain = (from: string): string => registrableDomain(sender(from).host);

function sender(from: string): { name: string; host: string } {
  const open = from.lastIndexOf("<");
  const address = (open === -1 ? from : from.slice(open + 1, from.indexOf(">", open))).trim();
  const name = decodeWords(open === -1 ? "" : from.slice(0, open))
    .replace(/^["'\s]+|["'\s]+$/g, "")
    .trim();
  const at = address.lastIndexOf("@");
  return { name, host: at === -1 ? address : address.slice(at + 1) };
}
