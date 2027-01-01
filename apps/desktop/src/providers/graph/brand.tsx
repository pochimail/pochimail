import logo from "@pochimail/ui/assets/providers/outlook.svg";
import type { Brand } from "#providers/brand-types.ts";

const Badge = () => (
  <svg
    aria-hidden="true"
    className="size-4 shrink-0"
    data-provider="graph"
    data-slot="provider-icon"
    focusable="false"
    viewBox="0 0 23 23"
  >
    <rect fill="var(--provider-microsoft-red)" height="10" width="10" x="1" y="1" />
    <rect fill="var(--provider-microsoft-green)" height="10" width="10" x="12" y="1" />
    <rect fill="var(--provider-microsoft-blue)" height="10" width="10" x="1" y="12" />
    <rect fill="var(--provider-microsoft-yellow)" height="10" width="10" x="12" y="12" />
  </svg>
);

export const graphBrand: Brand = { logo, Badge, dot: "var(--provider-microsoft-blue)" };
