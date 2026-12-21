import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { MOTION } from "@pochimail/ui/lib/motion";
import { once } from "@pochimail/ui/lib/once";
import { cn } from "@pochimail/ui/lib/utils";
import { CircleCheckIcon, InfoIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import * as React from "react";
import { Toaster as Sonner, type ToasterProps, toast } from "sonner";

const LIFTED = "max(24px, var(--toast-lift, 0px))";
const LIFT_GAP = 12;

function useToastLift(): React.RefCallback<HTMLElement> {
  return React.useCallback((element: HTMLElement | null) => {
    if (element === null || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const lift = () =>
      root.style.setProperty(
        "--toast-lift",
        `${innerHeight - element.getBoundingClientRect().top + LIFT_GAP}px`,
      );
    const observer = new ResizeObserver(lift);
    for (let node: HTMLElement | null = element; node !== null; node = node.parentElement)
      observer.observe(node);
    document.addEventListener("scroll", lift, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener("scroll", lift, { capture: true });
      root.style.removeProperty("--toast-lift");
    };
  }, []);
}

function Toaster({ theme = "dark", className, ...props }: ToasterProps) {
  return (
    <Sonner
      data-slot="toaster"
      theme={theme}
      position="bottom-center"
      offset={{ bottom: LIFTED }}
      mobileOffset={{ bottom: LIFTED }}
      className={cn("toaster group dark", className)}
      toastOptions={{
        classNames: {
          toast: "inset-x-0 mx-auto w-fit! max-w-full whitespace-nowrap",
          content: "min-w-0",
          title: "truncate",
        },
      }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-card)",
          "--width": "min(40rem, calc(100vw - 2rem))",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

function UndoLabel() {
  return useT()("action.undo");
}

function undoToast(message: string, onUndo: () => void) {
  return toast(message, {
    duration: MOTION.undoMs,
    action: { label: <UndoLabel />, onClick: once(onUndo) },
  });
}

export { Toaster, toast, undoToast, useToastLift };
