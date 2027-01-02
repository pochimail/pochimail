import logo from "@pochimail/ui/assets/providers/icloud-mail.png";
import type { Brand } from "#providers/brand-types.ts";
import { icloudWording } from "./wording.ts";

const Badge = () => (
  <img
    alt=""
    className="size-4 shrink-0"
    data-provider="icloud"
    data-slot="provider-icon"
    src={logo}
  />
);

export const icloudBrand: Brand = { logo, Badge, wording: icloudWording };
