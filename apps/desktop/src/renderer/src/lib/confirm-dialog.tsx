import { Button } from "@pochimail/ui/components/button";
import { Dialog, DialogContent } from "@pochimail/ui/components/dialog";
import type { ComponentProps, ReactNode } from "react";

type ActProps = Omit<ComponentProps<typeof Button>, "variant">;

/**
 * The one way to ask before something that cannot be undone: a header saying what happens and
 * that it cannot be undone, then a footer with the ways on.
 */
export function ConfirmDialog({
  onDismiss,
  children,
}: {
  /** Escape or a press outside; the dialog closes only if the caller stops showing it. */
  readonly onDismiss: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onDismiss())}>
      <DialogContent>{children}</DialogContent>
    </Dialog>
  );
}

export function ConfirmCancel(props: ActProps) {
  return <Button variant="secondary" {...props} />;
}

/** Repeats the verb of the button that opened the dialog. */
export function ConfirmAction(props: ActProps) {
  return <Button variant="destructive" {...props} />;
}
