import { fastmailWording } from "#providers/fastmail/wording.ts";
import { gmailBrand } from "#providers/gmail/brand.tsx";
import { gmxWording } from "#providers/gmx/wording.ts";
import { graphBrand } from "#providers/graph/brand.tsx";
import { icloudWording } from "#providers/icloud/wording.ts";
import { yahooBrand } from "#providers/yahoo/brand.ts";
import type { Brand } from "./brand-types.ts";

const BRANDS: Readonly<Record<string, Brand>> = {
  gmail: gmailBrand,
  graph: graphBrand,
  yahoo: yahooBrand,
  icloud: { wording: icloudWording },
  fastmail: { wording: fastmailWording },
  gmx: { wording: gmxWording },
};

export const brandOf = (id: string): Brand => BRANDS[id] ?? {};
