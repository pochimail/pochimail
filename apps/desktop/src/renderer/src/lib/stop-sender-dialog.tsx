import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ConfirmAction, ConfirmCancel, ConfirmDialog } from "./confirm-dialog.tsx";

export function StopSenderDialog({
  sender,
  onCancel,
  onConfirm,
}: {
  readonly sender: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}) {
  const t = useT();
  return (
    <ConfirmDialog onDismiss={onCancel}>
      <DialogHeader>
        <DialogTitle>{t("activity.senders.stop.title", { sender })}</DialogTitle>
        <DialogDescription>
          {t("activity.senders.stop.body")}
          <span className="block">{t("action.final")}</span>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <ConfirmCancel onClick={onCancel}>{t("review.confirm.cancel")}</ConfirmCancel>
        <ConfirmAction onClick={onConfirm}>{t("activity.senders.stop.confirm")}</ConfirmAction>
      </DialogFooter>
    </ConfirmDialog>
  );
}
