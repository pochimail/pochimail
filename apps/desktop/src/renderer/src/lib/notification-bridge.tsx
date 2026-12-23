import { useEffect } from "react";
import type { AppRouter } from "#renderer/router.tsx";

export function NotificationBridge({ router }: { router: AppRouter }) {
  useEffect(
    () =>
      window.pochimail?.onOpenScreen(() => {
        void router.navigate({ to: "/overview" });
      }),
    [router],
  );
  return null;
}
