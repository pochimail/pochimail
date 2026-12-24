import { useEffect } from "react";
import type { AppRouter } from "#renderer/router.tsx";

export function NotificationBridge({ router }: { router: AppRouter }) {
  useEffect(
    () =>
      window.pochimail?.onOpenScreen((screen) => {
        const { pathname } = router.state.location;
        if (screen === "settings" && (pathname === "/connect" || pathname === "/setup")) return;
        void router.navigate({ to: `/${screen}` });
      }),
    [router],
  );
  return null;
}
