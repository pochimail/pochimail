import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { useWhatsNew } from "#renderer/lib/whats-new-context.tsx";

/** Once per check that ends in this session: off Overview, a quiet toast says how much is new and leads there. Nothing new, nothing shown. */
export function WhatsNewToast() {
  const t = useT();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { news, finishedAt } = useWhatsNew();
  const [told, setTold] = useState<number | null>(null);
  const total = news?.total ?? 0;

  useEffect(() => {
    if (finishedAt === null || finishedAt === told || total === 0) return;
    setTold(finishedAt);
    if (pathname === "/overview") return;
    toast(t("new.toast", { count: total }), {
      action: {
        label: t("new.toastAction"),
        onClick: () => void navigate({ to: "/overview", search: carryAccount }),
      },
    });
  }, [finishedAt, told, total, pathname, t, navigate]);

  return null;
}
