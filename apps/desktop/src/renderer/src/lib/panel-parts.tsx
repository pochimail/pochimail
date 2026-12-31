import { LedgerCount, LedgerLabel, LedgerRow } from "@pochimail/ui/components/ledger-row";
import type { ReactNode } from "react";

export const PANEL_FOOT =
  "sticky -bottom-6.5 z-10 -mx-7 mt-auto -mb-6.5 flex flex-col gap-3 border-t bg-card px-7 py-4";

export function Facts({ rows }: { readonly rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <ul className="m-0 flex flex-col p-0">
      {rows.map(([label, value]) => (
        <LedgerRow key={label}>
          <LedgerLabel className="shrink-0">{label}</LedgerLabel>
          <LedgerCount className="min-w-0 shrink text-right wrap-anywhere">{value}</LedgerCount>
        </LedgerRow>
      ))}
    </ul>
  );
}
