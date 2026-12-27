import { z } from "zod";

export const GMAIL_HOST = "mail.google.com";
const ADDRESS = /^[^\s@/#?%]+@[^\s@/#?%]+\.[^\s@/#?%]+$/;
const DOMAIN =
  /^(?=.{3,253}$)[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_-]*[\p{L}\p{M}\p{N}_])?(?:\.[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_-]*[\p{L}\p{M}\p{N}_])?)+$/u;

export const gmailAccountSchema = z.string().max(320).regex(ADDRESS);

export const gmailSearchSchema = z.object({
  account: gmailAccountSchema,
  domain: z.string().max(253).toLowerCase().regex(DOMAIN),
});
export type GmailSearch = z.infer<typeof gmailSearchSchema>;

export const gmailSearchUrl = ({ account, domain }: GmailSearch): string =>
  `https://${GMAIL_HOST}/mail/u/${encodeURIComponent(account)}/#search/${encodeURIComponent(`from:${domain}`)}`;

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
  let account: string;
  let domain: string;
  try {
    account = decodeURIComponent(path[1]);
    domain = decodeURIComponent(hash[1]);
  } catch {
    return false;
  }
  const parts = gmailSearchSchema.safeParse({ account, domain });
  return (
    parts.success &&
    url.protocol === "https:" &&
    url.hostname === GMAIL_HOST &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    gmailSearchUrl(parts.data) === raw
  );
};
