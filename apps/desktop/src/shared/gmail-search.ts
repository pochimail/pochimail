import { z } from "zod";

/** The one web page the app opens besides sign-in: a Gmail search of one account for one sender's domain. */
const HOST = "mail.google.com";
const ADDRESS = /^[^\s@/#?%]+@[^\s@/#?%]+\.[^\s@/#?%]+$/;
const DOMAIN =
  /^(?=.{3,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/** What a search is built from: the Gmail account's address and the sender's domain (never a sender address, ADR 0014). */
export const gmailSearchSchema = z.object({
  account: z.string().max(320).regex(ADDRESS),
  domain: z.string().max(253).toLowerCase().regex(DOMAIN),
});
export type GmailSearch = z.infer<typeof gmailSearchSchema>;

/** `https://mail.google.com/mail/u/<account>/#search/from:<domain>`, each part encoded. */
export const gmailSearchUrl = ({ account, domain }: GmailSearch): string =>
  `https://${HOST}/mail/u/${encodeURIComponent(account)}/#search/${encodeURIComponent(`from:${domain}`)}`;

/** Exactly a URL `gmailSearchUrl` builds from valid parts: no other host, path, port, query or credentials. */
export const isGmailSearchUrl = (raw: string): boolean => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  const path = /^\/mail\/u\/([^/]+)\/$/.exec(url.pathname);
  const hash = /^#search\/from%3A([^/]+)$/.exec(url.hash);
  if (path?.[1] === undefined || hash?.[1] === undefined) return false;
  const parts = gmailSearchSchema.safeParse({
    account: decodeURIComponent(path[1]),
    domain: decodeURIComponent(hash[1]),
  });
  return (
    parts.success &&
    url.protocol === "https:" &&
    url.hostname === HOST &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    gmailSearchUrl(parts.data) === raw
  );
};
