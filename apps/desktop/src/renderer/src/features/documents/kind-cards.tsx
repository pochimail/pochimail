import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { KindIcon } from "@pochimail/ui/components/doc-glyph";
import {
  KindCard,
  KindCardBar,
  KindCardDestination,
  KindCardSelect,
} from "@pochimail/ui/components/kind-card";
import { StampTag } from "@pochimail/ui/components/stamp-tag";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { FolderIcon } from "lucide-react";
import { destinationText } from "./documents-copy.ts";
import { type KindRow, pickedKind } from "./documents-view.ts";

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
  const picked = pickedKind(kinds);
  return (
    <ul className="m-0 grid list-none grid-cols-6 @max-scene:grid-cols-3 gap-3 p-0 @max-compact:grid-cols-1 @max-compact:gap-0 @max-compact:divide-y @max-compact:divide-border">
      {kinds.map((row) => {
        const name = t(`documents.kind.${row.kind}`);
        const destination = destinationText(t, row.destination);
        return (
          <li key={row.kind} className="flex">
            <KindCard className="flex-1" title={destination}>
              {picked === row.kind && (
                <StampTag className="absolute -top-2.5 left-3 @max-compact:static @max-compact:order-last">
                  {t("overview.plan.pick")}
                </StampTag>
              )}
              <KindCardSelect
                className="flex-wrap @max-compact:flex-nowrap"
                aria-pressed={shown === row.kind}
                disabled={row.count === 0}
                onClick={() => onShow(row.kind)}
              >
                <KindIcon kind={row.kind} className="size-4 shrink-0 text-ink-2" />
                <span className="min-w-0 flex-1 line-clamp-2 font-medium break-words">{name}</span>{" "}
                <span className="basis-full font-display text-section tabular-nums @max-compact:order-last @max-compact:basis-auto">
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
                <span className="flex min-w-0 basis-full items-start gap-1.5 @max-compact:flex-1 @max-compact:basis-0">
                  <FolderIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  <span className="min-w-0 line-clamp-3 wrap-anywhere">{destination}</span>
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
