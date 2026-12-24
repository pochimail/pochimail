import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

const isBackShortcut = (event: KeyboardEvent): boolean =>
  (event.key === "[" && (event.metaKey || event.ctrlKey) && !event.getModifierState("AltGraph")) ||
  (event.key === "ArrowLeft" && event.altKey);

const belongsElsewhere = (target: EventTarget | null): boolean =>
  (target instanceof Element &&
    target.closest("input, textarea, select, [contenteditable='true']") !== null) ||
  document.querySelector("[role='dialog'], [role='alertdialog']") !== null;

export function useBackNavigation(): void {
  const router = useRouter();
  useEffect(() => {
    const back = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isBackShortcut(event) || belongsElsewhere(event.target))
        return;
      event.preventDefault();
      if (router.history.canGoBack()) router.history.back();
    };
    window.addEventListener("keydown", back);
    return () => window.removeEventListener("keydown", back);
  }, [router]);
}
