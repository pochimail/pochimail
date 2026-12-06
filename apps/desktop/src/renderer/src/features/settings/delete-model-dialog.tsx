import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import type { ModelInfo } from "#shared/models-status.ts";

/** Says what deleting a model frees and what happens next, before it happens (#314). */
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
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("ai.delete.title", { name: model.name })}</DialogTitle>
          <DialogDescription>
            {t(model.inUse ? "ai.delete.body.inUse" : "ai.delete.body.spare", { size })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t("ai.delete.cancel")}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {t("ai.delete.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
