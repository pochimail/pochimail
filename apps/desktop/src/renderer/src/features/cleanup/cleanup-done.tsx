import { buttonVariants } from "@pochimail/ui/components/button";
import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Cleanup } from "#renderer/lib/moves.ts";
import { carryAccount, withMove, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { MailBar } from "./mail-bar.tsx";

export const isDone = (cleanup: Cleanup) => cleanup.moves.length === 0 && cleanup.unsaved === 0;

/** Mail that stays, or waits on a call, once nothing is left to clear. */
export const holdsMail = (cleanup: Cleanup) => cleanup.emails > 0 || cleanup.yourCalls.length > 0;

export function NothingLeft() {
  const t = useT();
  return (
    <EmptyState object="pigeonholes">
      <EmptyStateTitle>{t("cleanup.done.empty")}</EmptyStateTitle>
    </EmptyState>
  );
}

export function MailStays({
  cleanup,
  children,
}: {
  readonly cleanup: Cleanup;
  /** More ways on, after the one to the waiting calls. */
  readonly children: ReactNode;
}) {
  const t = useT();
  const [call] = cleanup.yourCalls;
  return (
    <section aria-labelledby="stays-title" className="flex flex-col gap-4">
      <SectionTitle id="stays-title">{t("cleanup.done.stays")}</SectionTitle>
      {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} />}
      <div className="flex flex-wrap gap-2">
        {call && (
          <Link
            to="."
            search={withMove(call.type)}
            hash={YOUR_CALL}
            className={buttonVariants({ variant: "secondary" })}
          >
            {t("cleanup.done.call")}
          </Link>
        )}
        {children}
      </div>
    </section>
  );
}

export function ActivityLink() {
  const t = useT();
  return (
    <Link to="/activity" search={carryAccount} className={buttonVariants({ variant: "ghost" })}>
      {t("cleanup.done.activity")}
    </Link>
  );
}
