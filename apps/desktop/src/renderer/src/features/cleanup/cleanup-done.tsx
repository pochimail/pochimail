import { buttonVariants } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { Cleanup } from "#renderer/lib/moves.ts";
import { carryAccount, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { MailBar } from "./mail-bar.tsx";

export const isDone = (cleanup: Cleanup) => cleanup.moves.length === 0 && cleanup.unsaved === 0;

export function CleanupDone({
  cleanup,
  moved,
  t,
}: {
  readonly cleanup: Cleanup;
  readonly moved: boolean;
  readonly t: T;
}) {
  const [call] = cleanup.yourCalls;
  const stays = cleanup.emails > 0 || call !== undefined || moved;
  return (
    <div className="flex flex-col gap-6">
      <EmptyState
        role="status"
        size="panel"
        object="pigeonholes"
        title={t("cleanup.done.empty")}
        description={t("cleanup.done.empty.detail")}
      />
      {stays && (
        <section aria-labelledby="stays-title" className="flex flex-col gap-4">
          <h2 id="stays-title" className={SECTION_TITLE_CLASS}>
            {t("cleanup.done.stays")}
          </h2>
          {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} t={t} />}
          <div className="flex flex-wrap gap-2">
            {call && (
              <Link
                to="/type/$typeId"
                params={{ typeId: call.type }}
                search={carryAccount}
                hash={YOUR_CALL}
                className={buttonVariants({ variant: "secondary" })}
              >
                {t("cleanup.done.call")}
              </Link>
            )}
            {moved && (
              <Link
                to="/activity"
                search={carryAccount}
                className={buttonVariants({ variant: "ghost" })}
              >
                {t("cleanup.done.activity")}
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
