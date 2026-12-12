import * as React from "react";

export type MotionLevel = "full" | "reduced" | "still";

export const AnimationsContext = React.createContext<MotionLevel>("full");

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

function useMotionLevel(local?: boolean): MotionLevel {
  const setting = React.use(AnimationsContext);
  const reduced = usePrefersReducedMotion();
  if (local === false || setting === "still") return "still";
  if (local === true || setting === "full") return reduced ? "reduced" : "full";
  return setting;
}

export function useMotionEnabled(local?: boolean): boolean {
  return useMotionLevel(local) === "full";
}

export function useLoopsEnabled(local?: boolean): boolean {
  return useMotionLevel(local) !== "still";
}
