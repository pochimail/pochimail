import { DialogDescription } from "@pochimail/ui/components/dialog";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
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
    <ConfirmDialog
      title={t("ai.delete.title", { name: model.name })}
      cancel={t("ai.delete.cancel")}
      confirm={t("ai.delete.confirm")}
      onCancel={onClose}
      onConfirm={() => {
        onConfirm();
        onClose();
      }}
    >
      <DialogDescription>
        {t(model.inUse ? "ai.delete.body.inUse" : "ai.delete.body.spare", { size })}
        <span className="block">{t("action.final")}</span>
      </DialogDescription>
    </ConfirmDialog>
  );
}
