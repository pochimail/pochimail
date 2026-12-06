import { OTHER_TYPES, type OtherType } from "@pochimail/documents/ports/attachment-catalog";
import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArchiveIcon,
  FileIcon,
  FileTextIcon,
  ImageIcon,
  type LucideIcon,
  ShapesIcon,
  TableIcon,
} from "lucide-react";
import { useState } from "react";
import { otherTypesQuery } from "#renderer/lib/query/document-queries.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

const ICONS: Record<OtherType, LucideIcon> = {
  "small-picture": ShapesIcon,
  pdf: FileTextIcon,
  image: ImageIcon,
  spreadsheet: TableIcon,
  archive: ArchiveIcon,
  other: FileIcon,
};

/**
 * The documents of kind Other by type. Pochi offers to hide the small pictures, which most likely are logos and
 * signatures, and hides them only once the person confirms; Show them again undoes the newest hide. Closed (another
 * kind is shown because Other has nothing left), only the hide and its Show them again stay.
 */
export function OtherTypes({
  accountIds,
  open,
  t,
}: {
  readonly accountIds: readonly string[];
  readonly open: boolean;
  readonly t: T;
}) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const locale = useLocale();
  const types = useQuery(otherTypesQuery(client, accountIds));
  const [confirming, setConfirming] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.documents() });
  const hide = useMutation({
    mutationFn: () => client.call("documents.hideSmallPictures", { accountIds: [...accountIds] }),
    onSuccess: () => setConfirming(false),
    onSettled: refresh,
  });
  const show = useMutation({
    mutationFn: (at: string) =>
      client.call("documents.showHidden", { accountIds: [...accountIds], at }),
    onSettled: refresh,
  });

  const found = types.data;
  if (found === undefined) return null;
  const small = found.counts["small-picture"];
  const busy = hide.isPending || show.isPending;
  const shown = OTHER_TYPES.filter((type) => found.counts[type] > 0);
  const lastHide = found.lastHide;
  const undo = lastHide !== null && (
    <p role="status" className="m-0 flex flex-wrap items-center gap-x-3 text-ui">
      {t("documents.other.hidden", { count: lastHide.count })}
      <Button
        variant="link"
        size="sm"
        className="h-auto min-h-0 p-0"
        disabled={busy}
        onClick={() => show.mutate(lastHide.at)}
      >
        {t("documents.other.show")}
      </Button>
    </p>
  );
  const failed = (hide.isError || show.isError) && (
    <p role="alert" className="m-0 text-ui">
      {t("documents.other.failed")}
    </p>
  );
  if (!open)
    return undo === false ? null : (
      <div className="flex flex-col gap-2">
        {undo}
        {failed}
      </div>
    );
  return (
    <section aria-labelledby="other-types-title" className="flex min-w-0 flex-col gap-4">
      <h2 id="other-types-title" className={SECTION_TITLE_CLASS}>
        {t("documents.other.title")}
      </h2>
      {small > 0 && !confirming && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="m-0 min-w-0 flex-1 text-body">
            {t("documents.other.offer", { count: small })}
          </p>
          <Button variant="secondary" disabled={busy} onClick={() => setConfirming(true)}>
            {t("documents.other.hide", { count: small })}
          </Button>
        </div>
      )}
      {confirming && (
        <fieldset className="m-0 flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4">
          <legend className="float-left m-0 p-0 text-body font-medium">
            {t("documents.other.confirm.title", { count: small })}
          </legend>
          <p className="m-0 text-ui text-muted-foreground">{t("documents.other.confirm.note")}</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => hide.mutate()}>
              {t("documents.other.hide", { count: small })}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
              {t("documents.confirm.cancel")}
            </Button>
          </div>
        </fieldset>
      )}
      {undo}
      {failed}
      <ul className="m-0 flex list-none flex-col divide-y divide-border border-y border-border p-0">
        {shown.map((type) => {
          const Icon = ICONS[type];
          return (
            <li key={type} className="flex items-center gap-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                <Icon aria-hidden="true" className="size-4 text-ink-2" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-body font-medium">{t(`documents.other.type.${type}`)}</span>
                <span className="text-ui text-muted-foreground">
                  {t(`documents.other.about.${type}`)}
                </span>
              </span>
              <span className="text-body tabular-nums">
                {found.counts[type].toLocaleString(locale)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
