import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { sizeLabel } from "../overview/overview-figures.ts";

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
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("review.confirm.trash.title", { count })}</DialogTitle>
          <DialogDescription>
            {sizeBytes === null
              ? t("review.confirm.trash.sizeUnknown")
              : t("review.confirm.trash.body", { size: sizeLabel(sizeBytes, t) })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel}>
            {t("review.confirm.cancel")}
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {t("review.action.trash")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
