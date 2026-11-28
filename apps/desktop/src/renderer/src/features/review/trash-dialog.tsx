import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { sizeLabel } from "../overview/overview-figures.ts";

/** One figure of the confirmation, as the design's tiles. */
function Figure({ value, label }: { readonly value: string; readonly label: string }) {
  return (
    <div className="rounded-xl border p-4">
      <dd className="m-0 font-display text-figure font-title tabular-nums">{value}</dd>
      <dt className="text-ui text-muted-foreground">{label}</dt>
    </div>
  );
}

/** The one confirmation before anything moves to the Trash (ADR 0012): the count and the space it frees, from the provider's sizes. */
export function TrashDialog({
  count,
  sizeBytes,
  onConfirm,
  onCancel,
  t,
}: {
  readonly count: number;
  /** Null when the provider reported no size for some of the emails. */
  readonly sizeBytes: number | null;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly t: T;
}) {
  const locale = useLocale();
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("review.confirm.trash.title", { count })}</DialogTitle>
          <DialogDescription>{t("review.confirm.trash.body")}</DialogDescription>
        </DialogHeader>
        <dl className="m-0 grid grid-cols-2 gap-3">
          <Figure
            value={count.toLocaleString(locale)}
            label={t("review.confirm.trash.emails", { count })}
          />
          <Figure
            value={sizeBytes === null ? "–" : sizeLabel(sizeBytes, t)}
            label={t("review.confirm.trash.free")}
          />
        </dl>
        <p className="m-0 text-ui text-muted-foreground">{t("review.confirm.trash.undoNote")}</p>
        <DialogFooter>
          <Button variant="destructive" onClick={onConfirm}>
            {t("review.action.trash")}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            {t("review.confirm.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
