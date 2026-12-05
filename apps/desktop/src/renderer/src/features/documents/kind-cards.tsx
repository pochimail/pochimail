import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { KindIcon } from "@pochimail/ui/components/doc-glyph";
import {
  KindCard,
  KindCardBar,
  KindCardDestination,
  KindCardSelect,
} from "@pochimail/ui/components/kind-card";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { FolderIcon } from "lucide-react";
import type { KindRow } from "./documents-view.ts";

function destinationText(t: T, destination: KindRow["destination"]): string {
  if (destination === null) return t("documents.default.none");
  if (destination.own) return t("documents.folder.current", { folder: destination.folder });
  return t("documents.folder.default");
}

/** The six kinds as cards: count, how many are saved, where each goes and Change; the shown kind is pressed and says Showing. */
export function KindCards({
  kinds,
  shown,
  onShow,
  onChange,
  t,
}: {
  readonly kinds: readonly KindRow[];
  readonly shown: DocumentKind | undefined;
  readonly onShow: (kind: DocumentKind) => void;
  readonly onChange: (kind: DocumentKind) => void;
  readonly t: T;
}) {
  const locale = useLocale();
  return (
    <ul className="m-0 grid list-none grid-cols-6 @max-desktop:grid-cols-3 gap-3 p-0 @max-compact:grid-cols-1 @max-compact:gap-0 @max-compact:divide-y @max-compact:divide-border">
      {kinds.map((row) => {
        const name = t(`documents.kind.${row.kind}`);
        return (
          <li key={row.kind} className="flex">
            <KindCard className="flex-1">
              <KindCardSelect
                aria-pressed={shown === row.kind}
                disabled={row.count === 0}
                onClick={() => onShow(row.kind)}
              >
                <KindIcon kind={row.kind} className="size-4 shrink-0 text-ink-2" />
                <span className="min-w-0 flex-1 truncate font-medium">{name}</span>{" "}
                <span className="font-display text-section tabular-nums @max-compact:order-last">
                  {row.count.toLocaleString(locale)}
                </span>
              </KindCardSelect>
              <KindCardBar value={row.saved} max={row.count} />
              <p className="m-0 flex flex-wrap justify-between gap-x-2 text-caption text-muted-foreground @max-compact:hidden">
                <span>
                  {row.count === 0
                    ? t("documents.kind.none")
                    : t("documents.progress", { saved: row.saved, count: row.count })}
                </span>
                {shown === row.kind && (
                  <span className="font-medium text-foreground">{t("documents.kind.showing")}</span>
                )}
              </p>
              <KindCardDestination>
                <span className="inline-flex min-w-0 items-start gap-1.5">
                  <FolderIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  <span className="min-w-0 break-words">{destinationText(t, row.destination)}</span>
                </span>
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto min-h-0 p-0 text-caption"
                  aria-label={t("documents.change.for", { kind: name })}
                  onClick={() => onChange(row.kind)}
                >
                  {t("documents.change")}
                </Button>
              </KindCardDestination>
            </KindCard>
          </li>
        );
      })}
    </ul>
  );
}
