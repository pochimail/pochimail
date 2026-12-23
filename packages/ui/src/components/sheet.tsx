import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useReturnFocus } from "@pochimail/ui/hooks/use-return-focus";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { Dialog as SheetPrimitive } from "radix-ui";
import type * as React from "react";
import { usePageLayer } from "./page-layer";

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "absolute inset-0 bg-foreground/18 data-[state=closed]:animate-sheet-scrim-out data-[state=open]:animate-sheet-scrim-in",
        className,
      )}
      {...props}
    />
  );
}

const sheetContentClass =
  "absolute inset-y-0 right-0 flex w-130 max-w-full min-w-0 flex-col gap-4 overflow-y-auto border-l bg-card px-7 py-6.5 text-foreground shadow-(--float-shadow) outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in";

type SheetContentProps = React.ComponentProps<typeof SheetPrimitive.Content> & {
  container?: React.ComponentProps<typeof SheetPrimitive.Portal>["container"];
};

function SheetContent({
  className,
  children,
  container,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: SheetContentProps) {
  const t = useT();
  const layer = usePageLayer();
  const target = container ?? layer;
  const focus = useReturnFocus(onOpenAutoFocus, onCloseAutoFocus);
  const onTop = target === undefined ? "z-50" : undefined;
  return (
    <SheetPrimitive.Portal container={target}>
      <SheetOverlay className={onTop} />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(sheetContentClass, onTop, className)}
        {...props}
        {...focus}
      >
        {children}
        <SheetPrimitive.Close asChild>
          <Button
            data-slot="sheet-close-button"
            variant="ghost"
            size="icon"
            className="absolute top-6.5 right-7"
            aria-label={t("action.close")}
          >
            <Icon name="x" />
          </Button>
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-2 pr-8", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "flex flex-col-reverse gap-2 @min-phone:flex-row @min-phone:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-display text-2xl leading-tight font-medium", className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-ui text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  type SheetContentProps,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetTitle,
  SheetTrigger,
};
