import * as React from "react";

export const AnimationsContext = React.createContext(true);

function usePrefersReducedMotion(): boolean {
  const subscribe = React.useCallback((onStoreChange: () => void) => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    media.addEventListener("change", onStoreChange);
    return () => media.removeEventListener("change", onStoreChange);
  }, []);
  const getSnapshot = React.useCallback(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  return React.useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export function useMotionEnabled(local?: boolean): boolean {
  const setting = React.use(AnimationsContext);
  const reduced = usePrefersReducedMotion();
  return (local ?? setting) && !reduced;
}
