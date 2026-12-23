import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type ReactNode, useState } from "react";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { DetailsEmpty, DetailsPane, IssuerDetails } from "./details-pane.tsx";
import type { IssuerRow, Kinds } from "./documents-view.ts";
import { IssuerSection } from "./issuer-section.tsx";
import { KindCards } from "./kind-cards.tsx";
import type { Selection } from "./save-batches.ts";
import { useDocumentIssuers } from "./use-document-issuers.ts";

export function Library({
  found,
  accountIds,
  shown,
  year,
  mailbox,
  meanwhile,
  other,
  gone,
  saving,
  onScope,
  onSave,
  onChangeFolder,
  t,
}: {
  readonly found: Kinds;
  readonly accountIds: readonly string[];
  readonly shown: DocumentKind | undefined;
  readonly year: string | undefined;
  readonly mailbox: string;
  readonly meanwhile: ReactNode;
  readonly other: ReactNode;
  readonly gone: boolean;
  readonly saving: boolean;
  readonly onScope: (scope: { kind?: DocumentKind; year?: string }) => void;
  readonly onSave: (selection: Omit<Selection, "accountIds">) => void;
  readonly onChangeFolder: (kind: DocumentKind) => void;
  readonly t: T;
}) {
  const issuers = useDocumentIssuers({ accountIds, kind: shown, year });
  const names = useSenderNames(issuers.issuers.map((issuer) => issuer.newest));
  const [picked, setPicked] = useState<string>();
  const current = issuers.issuers.find((issuer) => issuer.domain === picked) ?? issuers.issuers[0];

  const unknown = names.settled ? t("review.row.unknownSender") : "\u00a0";
  const nameOf = (issuer: IssuerRow) =>
    names.nameOf(issuer.newest.accountId, issuer.newest.messageId) ??
    (issuer.domain === "" ? unknown : issuer.domain);
  const selectionOf = (issuer: IssuerRow) => ({
    ...(shown === undefined ? {} : { kind: shown }),
    domain: issuer.domain,
    ...(issuers.year === undefined ? {} : { datePrefix: issuers.year }),
  });
  const kindRow = found.kinds.find((row) => row.kind === shown);

  return (
    <>
      <KindCards
        kinds={found.kinds}
        shown={shown}
        onShow={(kind) => onScope({ kind })}
        onChange={onChangeFolder}
        t={t}
      />
      {other}
      {shown !== undefined && (
        <div className="grid gap-8 @min-desktop:grid-cols-[minmax(0,1fr)_20rem]">
          <IssuerSection
            kind={shown}
            years={issuers.years}
            year={issuers.year}
            issuers={issuers.issuers}
            nameOf={nameOf}
            selected={meanwhile === undefined ? current : undefined}
            mailbox={mailbox}
            reading={meanwhile !== undefined}
            gone={gone}
            loading={issuers.query.isPending}
            failed={issuers.query.isError}
            hasMore={issuers.query.hasNextPage}
            loadingMore={issuers.query.isFetchingNextPage}
            saving={saving}
            onYear={(next) => onScope({ kind: shown, year: next })}
            onSelect={(issuer) => setPicked(issuer.domain)}
            onSave={(issuer) => onSave(selectionOf(issuer))}
            onMore={() => void issuers.query.fetchNextPage()}
            onRetry={() => void issuers.query.refetch()}
            t={t}
          />
          {meanwhile ?? (
            <DetailsPane>
              {current === undefined ? (
                <DetailsEmpty t={t} />
              ) : (
                <IssuerDetails
                  accountIds={accountIds}
                  issuer={current}
                  name={nameOf(current)}
                  kind={shown}
                  year={issuers.year}
                  destination={kindRow?.destination ?? null}
                  mailbox={mailbox}
                  saving={saving}
                  gone={gone}
                  onSave={() => onSave(selectionOf(current))}
                  t={t}
                />
              )}
            </DetailsPane>
          )}
        </div>
      )}
    </>
  );
}
