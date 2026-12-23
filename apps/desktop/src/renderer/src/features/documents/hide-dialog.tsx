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

export function HideDialog({
  count,
  mailbox,
  hiding,
  onHide,
  onCancel,
  t,
}: {
  readonly count: number;
  readonly mailbox: string;
  readonly hiding: boolean;
  readonly onHide: () => void;
  readonly onCancel: () => void;
  readonly t: T;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("documents.other.confirm.title", { count })}</DialogTitle>
        </DialogHeader>
        <DialogDescription className="m-0 text-ui text-muted-foreground">
          {t("documents.other.confirm.note", { mailbox })}
        </DialogDescription>
        <DialogFooter>
          <Button variant="secondary" disabled={hiding} onClick={onCancel}>
            {t("documents.confirm.cancel")}
          </Button>
          <Button variant="pick" disabled={hiding} onClick={onHide}>
            {t("documents.other.hide", { count })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
