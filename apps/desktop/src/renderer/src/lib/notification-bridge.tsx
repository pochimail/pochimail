import { useEffect } from "react";
import type { AppRouter } from "#renderer/router.tsx";

/** Opens the screen a clicked notification names. Outside the app shell (tests, stories) there is no preload and nothing to do. */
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
