import logo from "@pochimail/ui/assets/providers/yahoo-mail.png";
import type { Brand } from "#providers/brand-types.ts";
import { yahooWording } from "./wording.ts";

const Badge = () => (
  <img
    alt=""
    className="size-4 shrink-0"
    data-provider="yahoo"
    data-slot="provider-icon"
    src={logo}
  />
);

export const yahooBrand: Brand = { logo, Badge, wording: yahooWording };
