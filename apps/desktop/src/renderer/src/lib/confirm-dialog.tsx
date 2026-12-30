import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import type { ReactNode } from "react";

/** The one way to ask before something that cannot be undone. */
export function ConfirmDialog({
  title,
  cancel,
  confirm,
  busy = false,
  onCancel,
  onConfirm,
  children,
}: {
  readonly title: string;
  readonly cancel: string;
  /** Repeats the verb of the button that opened the dialog. */
  readonly confirm: string;
  readonly busy?: boolean;
  /** Undefined when there is no way back: no Cancel, and the dialog stays open. */
  readonly onCancel: (() => void) | undefined;
  readonly onConfirm: () => void;
  /** A `DialogDescription` saying what happens and that it cannot be undone. */
  readonly children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onCancel?.())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {children}
        </DialogHeader>
        <DialogFooter>
          {onCancel === undefined ? null : (
            <Button variant="secondary" disabled={busy} onClick={onCancel}>
              {cancel}
            </Button>
          )}
          <Button variant="destructive" disabled={busy} onClick={onConfirm}>
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
