import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { MOTION } from "@pochimail/ui/lib/motion";
import { once } from "@pochimail/ui/lib/once";
import { cn } from "@pochimail/ui/lib/utils";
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

const inToaster = (node: EventTarget | null): boolean =>
  node instanceof Element && node.closest("[data-sonner-toaster]") !== null;

/**
 * A modal sheet or dialog pulls focus back inside itself from a listener on `document`.
 * Stopping the event one level below lets the keyboard (Alt+T, then Tab) reach a toast's Undo.
 */
function useReachableToasts() {
  React.useEffect(() => {
    const { body } = document;
    const onFocusIn = (event: FocusEvent) => {
      if (inToaster(event.target)) event.stopPropagation();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (inToaster(event.relatedTarget)) event.stopPropagation();
    };
    body.addEventListener("focusin", onFocusIn);
    body.addEventListener("focusout", onFocusOut);
    return () => {
      body.removeEventListener("focusin", onFocusIn);
      body.removeEventListener("focusout", onFocusOut);
    };
  }, []);
}

function Toaster({ theme = "dark", className, ...props }: ToasterProps) {
  const t = useT();
  useReachableToasts();
  return (
    <Sonner
      data-slot="toaster"
      theme={theme}
      position="bottom-center"
      offset={{ bottom: LIFTED }}
      mobileOffset={{ bottom: LIFTED }}
      containerAriaLabel={t("settings.notifications")}
      className={cn("toaster group dark", className)}
      toastOptions={{
        closeButtonAriaLabel: t("action.close"),
        // A modal sheet turns the pointer off outside itself; a toast's Undo stays clickable.
        style: { pointerEvents: "auto" },
        classNames: {
          toast: "inset-x-0 mx-auto w-fit! max-w-full",
          content: "min-w-0",
          title: "break-words",
        },
      }}
      icons={{ error: <Icon name="warn" /> }}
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
