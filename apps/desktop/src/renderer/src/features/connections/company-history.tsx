import { Button } from "@pochimail/ui/components/button";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { LinkRow, takeFocus } from "#renderer/lib/link-row.tsx";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

const SHOWN = 20;

/** The emails that show the account with a company, a screenful at a time. */
export function CompanyHistory({
  proofs,
}: {
  readonly proofs: OutputOf<"connections.history">["proofs"];
}) {
  const t = useT();
  const locale = useLocale();
  const openEmail = useOpenEmail();
  const [shown, setShown] = useState(SHOWN);
  const [added, setAdded] = useState((): number | undefined => undefined);
  if (proofs.length === 0) return null;
  return (
    <>
      <section className="flex shrink-0 flex-col gap-1">
        <SectionTitle className="m-0">{t("connections.history.title")}</SectionTitle>
        <ol className="m-0 list-none divide-y border-y p-0">
          {proofs.slice(0, shown).map((proof, index) => (
            <LinkRow
              key={`${proof.accountId} ${proof.messageId}`}
              title={t(`connections.event.${proof.kind}`)}
              line={longMonthLabel(proof.receivedAt, locale)}
              email={openEmail(proof.accountId, proof.messageId)}
              ref={index === added ? takeFocus : undefined}
            />
          ))}
        </ol>
      </section>
      {proofs.length > shown && (
        <Button
          variant="ghost"
          className="shrink-0 self-start"
          onClick={() => {
            setAdded(shown);
            setShown(shown + SHOWN);
          }}
        >
          {t("review.list.more")}
        </Button>
      )}
    </>
  );
}
