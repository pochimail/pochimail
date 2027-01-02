import { fastmailWording } from "#providers/fastmail/wording.ts";
import { gmxWording } from "#providers/gmx/wording.ts";
import { icloudWording } from "#providers/icloud/wording.ts";
import { yahooWording } from "#providers/yahoo/wording.ts";
import type { ProviderWording } from "./wording-types.ts";

/** Each provider's own words about its password, for the screens and the command line. */
export const WORDINGS: Readonly<
  Record<string, ProviderWording> & Record<"fastmail" | "gmx", ProviderWording>
> = {
  yahoo: yahooWording,
  icloud: icloudWording,
  fastmail: fastmailWording,
  gmx: gmxWording,
};
