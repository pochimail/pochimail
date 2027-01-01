import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { LedgerCount, LedgerLabel, LedgerRow } from "@pochimail/ui/components/ledger-row";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import type { OpenEmail } from "./use-open-email.ts";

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

/** The way into a company's emails, on the same side of every panel that has it. */
export function AllEmailsButton({ onClick }: { readonly onClick: () => void }) {
  const t = useT();
  return (
    <Button variant="secondary" onClick={onClick}>
      {t("email.all")}
      <Icon name="chev" className="size-4" />
    </Button>
  );
}

/** The foot of a sender's panel: all of the company's emails, and this one. */
export function EmailFoot({
  onAll,
  onOpen,
}: {
  /** Left out for a person at a free mail host, who is no company. */
  readonly onAll: (() => void) | undefined;
  readonly onOpen: OpenEmail | null;
}) {
  const t = useT();
  if (onAll === undefined && onOpen === null) return null;
  return (
    <div className={PANEL_FOOT}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {onAll !== undefined && <AllEmailsButton onClick={onAll} />}
        {onOpen !== null && (
          <Button className="ml-auto" onClick={onOpen}>
            {t("email.open")}
            <Icon name="ext" className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
