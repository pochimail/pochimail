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

/** The one confirmation before an unsubscribe: it says first that it cannot be undone and that the sender learns the address is active (ADR 0013). */
export function UnsubscribeDialog({
  count,
  onConfirm,
  onCancel,
  t,
}: {
  readonly count: number;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly t: T;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("review.confirm.unsubscribe.title", { count })}</DialogTitle>
          <DialogDescription>{t("review.confirm.unsubscribe.body")}</DialogDescription>
        </DialogHeader>
        <p className="m-0 text-ui font-semibold">{t("review.confirm.unsubscribe.final")}</p>
        <DialogFooter>
          <Button variant="destructive" onClick={onConfirm}>
            {t("review.action.unsubscribe")}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            {t("review.confirm.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
