/** What the sender's own address says about the kind of mail it sends. Read in memory, never stored (ADR 0014). */
export type SenderHint =
  | "transactional"
  | "promotion"
  | "newsletter"
  | "notification"
  | "automated"
  | "person"
  | "unknown";

const words = (list: string) => new Set(list.split(" "));
const TRANSACTIONAL = words(
  "orders order billing invoice invoices receipt receipts payment payments statements statement booking tickets ticket policy documents shipping delivery security",
);
const PROMOTION = words("deals offers offer promo promos promotions marketing sale sales discount");
const NEWSLETTER = words("newsletter newsletters digest letters news weekly daily bulletin");
const NOTIFICATION = words(
  "notifications notification notify alerts alert calendar updates activity mailer-daemon postmaster",
);
const AUTOMATED = words("noreply no-reply donotreply do-not-reply");
const NOTIFYING_DOMAINS = words(
  "github.com gitlab.com linkedin.com facebookmail.com slack.com atlassian.net twitter.com x.com reddit.com",
);
const FREE_MAIL = words(
  "gmail.com googlemail.com outlook.com hotmail.com live.com yahoo.com icloud.com me.com proton.me protonmail.com gmx.com",
);

const parts = (address: string): { local: string; domain: string } => {
  const at = address.lastIndexOf("@");
  return { local: address.slice(0, at).toLowerCase(), domain: address.slice(at + 1).toLowerCase() };
};
const tokens = (local: string): string[] => local.split(/[._+-]/).filter((t) => t.length > 0);
const anyIn = (set: Set<string>, local: string): boolean =>
  set.has(local) || tokens(local).some((t) => set.has(t));

/** The first matching hint wins, most specific first; a person-looking address on a mail provider is a `person`. */
export const senderHint = (address: string): SenderHint => {
  const { local, domain } = parts(address);
  if (anyIn(TRANSACTIONAL, local)) return "transactional";
  if (anyIn(PROMOTION, local)) return "promotion";
  if (anyIn(NEWSLETTER, local)) return "newsletter";
  if (anyIn(AUTOMATED, local)) return "automated";
  if (anyIn(NOTIFICATION, local) || NOTIFYING_DOMAINS.has(domain)) return "notification";
  if (FREE_MAIL.has(domain) || tokens(local).length >= 2) return "person";
  return "unknown";
};
