import type { ConnectionMark } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { connectionHistoryQuery } from "#renderer/lib/query/overview-queries.ts";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { StatusMenu } from "./status-menu.tsx";

const SHOWN = 20;

export function ConnectionSheet({
  domain,
  name,
  mark,
  onClose,
  onDismiss,
  onMark,
}: {
  readonly domain: string;
  readonly name: string;
  readonly mark: ConnectionMark | null;
  readonly onClose: () => void;
  readonly onDismiss: () => void;
  readonly onMark: (mark: ConnectionMark | null) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const client = useWorkerClient();
  const openEmail = useOpenEmail();
  const { selected } = useSelectedAccounts();
  const [shown, setShown] = useState(SHOWN);
  const history = useQuery(connectionHistoryQuery(client, domain, selected ?? undefined));
  const proofs = history.data?.proofs ?? [];
  const named = name !== domain;
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent {...(!named && { "aria-describedby": undefined })}>
        <SheetHeader className="flex-col items-start gap-1">
          <SheetTitle className="m-0 max-w-full wrap-anywhere">{name}</SheetTitle>
          {named && (
            <SheetDescription className="m-0 max-w-full break-all">{domain}</SheetDescription>
          )}
        </SheetHeader>
        {history.isPending && <Skeleton aria-hidden className="h-36 shrink-0" />}
        {history.isError && (
          <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
            {t("connections.history.error")}
            <Button variant="secondary" size="sm" onClick={() => void history.refetch()}>
              {t("overview.retry")}
            </Button>
          </p>
        )}
        {proofs.length > 0 && (
          <ol className="m-0 list-none divide-y border-y p-0">
            {proofs.slice(0, shown).map((proof) => {
              const open = openEmail(proof.accountId, proof.messageId);
              return (
                <li
                  key={`${proof.accountId} ${proof.messageId}`}
                  className="grid min-h-12 grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2rem] items-center gap-3 text-ui"
                >
                  <time dateTime={proof.receivedAt} className="text-muted-foreground tabular-nums">
                    {longMonthLabel(proof.receivedAt, locale)}
                  </time>
                  <span>{t(`connections.event.${proof.kind}`)}</span>
                  {open !== null && (
                    <Button
                      variant="ghost"
                      size="icon"
                      title={t("connections.open")}
                      aria-label={t("connections.open.of", { name })}
                      onClick={open}
                    >
                      <Icon name="ext" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {proofs.length > shown && (
          <Button
            variant="ghost"
            className="shrink-0 self-start"
            onClick={() => setShown(shown + SHOWN)}
          >
            {t("review.list.more")}
          </Button>
        )}
        <StatusMenu mark={mark} name={name} onMark={onMark} />
        <p className="m-0 text-caption text-muted-foreground">{t("connections.status.note")}</p>
        <Button variant="ghost" className="mt-auto shrink-0 self-start" onClick={onDismiss}>
          {t("connections.notMine")}
        </Button>
      </SheetContent>
    </Sheet>
  );
}
