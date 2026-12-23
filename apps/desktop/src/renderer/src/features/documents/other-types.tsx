import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { OTHER_TYPES, type OtherType } from "@pochimail/documents/ports/attachment-catalog";
import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import {
  ArchiveIcon,
  FileIcon,
  FileTextIcon,
  ImageIcon,
  type LucideIcon,
  ShapesIcon,
  TableIcon,
} from "lucide-react";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { useDocuments } from "./use-documents.ts";

type OtherTypeCounts = OutputOf<"documents.otherTypes">;

const ICONS: Record<OtherType, LucideIcon> = {
  "small-picture": ShapesIcon,
  pdf: FileTextIcon,
  image: ImageIcon,
  spreadsheet: TableIcon,
  archive: ArchiveIcon,
  other: FileIcon,
};

function OtherTypes({
  found,
  busy,
  onHide,
  t,
}: {
  readonly found: OtherTypeCounts;
  readonly busy: boolean;
  readonly onHide: () => void;
  readonly t: T;
}) {
  const locale = useLocale();
  const shown = OTHER_TYPES.filter((type) => found.counts[type] > 0);
  return (
    <section aria-labelledby="other-types-title" className="flex min-w-0 flex-col">
      <h2 id="other-types-title" className={cn(SECTION_TITLE_CLASS, "mb-2")}>
        {t("documents.other.title")}
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {shown.map((type) => {
          const Icon = ICONS[type];
          const small = type === "small-picture";
          return (
            <li
              key={type}
              className="-mx-2 grid grid-cols-[2.125rem_minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-xl border-t border-border px-2 py-3"
            >
              <span
                className={cn(
                  "grid size-8.5 place-items-center rounded-xl",
                  small ? "bg-pick-soft text-pick-ink" : "bg-ink-5 text-ink-2",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-body font-medium">
                  {t(`documents.other.type.${type}`)}
                </span>
                <span className="truncate text-ui text-muted-foreground">
                  {t(`documents.other.about.${type}`)}
                </span>
              </span>
              <span className="text-ui text-muted-foreground tabular-nums">
                {found.counts[type].toLocaleString(locale)}
              </span>
              {small ? (
                <Button variant="pick" size="sm" disabled={busy} onClick={onHide}>
                  {t("documents.other.hideRow")}
                </Button>
              ) : (
                <span />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HiddenPictures({
  lastHide,
  busy,
  failed,
  mailbox,
  onShow,
  t,
}: {
  readonly lastHide: OtherTypeCounts["lastHide"];
  readonly busy: boolean;
  readonly failed: boolean;
  readonly mailbox: string;
  readonly onShow: (at: string) => void;
  readonly t: T;
}) {
  return (
    <aside
      aria-labelledby="hidden-pictures-title"
      className="flex min-w-0 flex-col gap-3 self-start rounded-2xl border border-border p-5 shadow-(--paper-shadow)"
    >
      <h2 id="hidden-pictures-title" className={SECTION_TITLE_CLASS}>
        {t("documents.other.kept.title")}
      </h2>
      <p className="m-0 text-ui text-muted-foreground">
        {t("documents.other.kept.body", { mailbox })}
      </p>
      {lastHide !== null && (
        <p role="status" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-2 text-ui">
          {t("documents.other.hidden", { count: lastHide.count })}
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => onShow(lastHide.at)}>
            {t("documents.other.show")}
          </Button>
        </p>
      )}
      {failed && (
        <p role="alert" className="m-0 text-ui">
          {t("documents.other.failed")}
        </p>
      )}
    </aside>
  );
}

export function OtherArea({
  shown,
  d,
  mailbox,
  onHide,
  t,
}: {
  readonly shown: DocumentKind | undefined;
  readonly d: Pick<ReturnType<typeof useDocuments>, "otherTypes" | "hide" | "show">;
  readonly mailbox: string;
  readonly onHide: () => void;
  readonly t: T;
}) {
  const types = d.otherTypes.data;
  if (types === undefined) return null;
  const busy = d.hide.isPending || d.show.isPending;
  const card = (
    <HiddenPictures
      lastHide={types.lastHide}
      busy={busy}
      failed={d.hide.isError || d.show.isError}
      mailbox={mailbox}
      onShow={(at) => d.show.mutate(at)}
      t={t}
    />
  );
  if (shown !== "other") return types.lastHide === null ? null : card;
  return (
    <div className="grid gap-8 @min-desktop:grid-cols-[minmax(0,1fr)_20rem]">
      <OtherTypes found={types} busy={busy} onHide={onHide} t={t} />
      {card}
    </div>
  );
}
