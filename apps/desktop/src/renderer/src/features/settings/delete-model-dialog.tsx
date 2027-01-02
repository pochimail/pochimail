import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ConfirmAction, ConfirmCancel, ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import type { ModelInfo } from "#shared/models-status.ts";

export function DeleteModelDialog({
  model,
  onConfirm,
  onClose,
}: {
  model: ModelInfo;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const size = sizeLabel(model.diskBytes, t);
  return (
    <ConfirmDialog onDismiss={onClose}>
      <DialogHeader>
        <DialogTitle>{t("ai.delete.title", { name: model.name })}</DialogTitle>
        <DialogDescription>
          {t("ai.delete.body", { size })}
          <span className="block">{t("action.final")}</span>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <ConfirmCancel onClick={onClose}>{t("ai.delete.cancel")}</ConfirmCancel>
        <ConfirmAction
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {t("ai.delete.confirm")}
        </ConfirmAction>
      </DialogFooter>
    </ConfirmDialog>
  );
}
