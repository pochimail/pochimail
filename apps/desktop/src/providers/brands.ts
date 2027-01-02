import { gmailBrand } from "#providers/gmail/brand.tsx";
import { graphBrand } from "#providers/graph/brand.tsx";
import { icloudBrand } from "#providers/icloud/brand.tsx";
import { WORDINGS } from "#providers/wordings.ts";
import { yahooBrand } from "#providers/yahoo/brand.tsx";
import type { Brand } from "./brand-types.ts";

const BRANDS: Readonly<Record<string, Brand>> = {
  gmail: gmailBrand,
  graph: graphBrand,
  yahoo: yahooBrand,
  icloud: icloudBrand,
  fastmail: { wording: WORDINGS.fastmail },
  gmx: { wording: WORDINGS.gmx },
};

export const brandOf = (id: string): Brand => BRANDS[id] ?? {};
