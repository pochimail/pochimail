import { DialogDescription } from "@pochimail/ui/components/dialog";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ConfirmDialog } from "./confirm-dialog.tsx";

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
    <ConfirmDialog
      title={t("activity.senders.stop.title", { sender })}
      cancel={t("review.confirm.cancel")}
      confirm={t("activity.senders.stop.confirm")}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <DialogDescription>
        {t("activity.senders.stop.body")}
        <span className="block">{t("action.final")}</span>
      </DialogDescription>
    </ConfirmDialog>
  );
}
