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

/** Asked once per account. Closing it answers nothing, so the next label asks again. */
export function LabelFoldersDialog({
  onAnswer,
  onClose,
}: {
  readonly onAnswer: (allowed: boolean) => void;
  readonly onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("section.folders.title")}</DialogTitle>
          <DialogDescription>
            {t("section.folders.body")}
            <span className="block">{t("section.folders.later")}</span>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onAnswer(false)}>
            {t("section.folders.refuse")}
          </Button>
          <Button onClick={() => onAnswer(true)}>{t("section.folders.allow")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
