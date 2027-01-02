import { fastmailWording } from "#providers/fastmail/wording.ts";
import { gmailBrand } from "#providers/gmail/brand.tsx";
import { gmxWording } from "#providers/gmx/wording.ts";
import { graphBrand } from "#providers/graph/brand.tsx";
import { icloudBrand } from "#providers/icloud/brand.tsx";
import { yahooBrand } from "#providers/yahoo/brand.tsx";
import type { Brand } from "./brand-types.ts";

const BRANDS: Readonly<Record<string, Brand>> = {
  gmail: gmailBrand,
  graph: graphBrand,
  yahoo: yahooBrand,
  icloud: icloudBrand,
  fastmail: { wording: fastmailWording },
  gmx: { wording: gmxWording },
};

export const brandOf = (id: string): Brand => BRANDS[id] ?? {};
