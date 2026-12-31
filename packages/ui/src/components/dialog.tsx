import { useReturnFocus } from "@pochimail/ui/hooks/use-return-focus";
import { cn } from "@pochimail/ui/lib/utils";
import { Dialog as DialogPrimitive } from "radix-ui";
import type * as React from "react";
import { usePageLayer } from "./page-layer";

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "absolute inset-0 bg-foreground/18 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  const layer = usePageLayer();
  const focus = useReturnFocus(onOpenAutoFocus, onCloseAutoFocus);
  const onTop = layer === undefined ? "z-50" : undefined;
  return (
    <DialogPortal data-slot="dialog-portal" container={layer}>
      <DialogOverlay className={onTop} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "absolute top-24 left-1/2 flex max-h-[calc(100%-7.5rem)] w-130 max-w-[calc(100%-2.5rem)] -translate-x-1/2 flex-col gap-4 overflow-y-auto rounded-dialog border bg-card px-7 py-6.5 shadow-(--float-shadow) duration-(--duration-panel) outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 [@media(max-height:620px)]:top-6 [@media(max-height:620px)]:max-h-[calc(100%-3rem)]",
          onTop,
          className,
        )}
        {...props}
        {...focus}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "sticky -bottom-6.5 z-10 -my-4 flex shrink-0 flex-col-reverse gap-2 bg-card py-4 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-heading font-semibold break-words", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-ui text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
