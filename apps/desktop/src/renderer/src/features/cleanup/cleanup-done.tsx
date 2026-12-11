import { buttonVariants } from "@pochimail/ui/components/button";
import { Mascot } from "@pochimail/ui/components/mascot";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearch } from "@tanstack/react-router";
import type { Cleanup } from "#renderer/lib/moves.ts";
import { carryAccount, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { activityQuery } from "#renderer/lib/query/activity-query.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { MailBar } from "./mail-bar.tsx";

export const isDone = (cleanup: Cleanup) => cleanup.moves.length === 0 && cleanup.unsaved === 0;

export function CleanupDone({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
  const { account } = useSearch({ strict: false });
  const activity = useInfiniteQuery(activityQuery(useWorkerClient(), account, undefined));
  const cleared = (activity.data?.pages[0]?.days ?? []).reduce((sum, day) => sum + day.emails, 0);
  return (
    <section aria-labelledby="done-title" className="flex flex-col items-center gap-6 pt-6">
      <div className="flex max-w-130 flex-col items-center gap-2 text-center">
        <Mascot pose="happy" size="md" />
        <h2
          id="done-title"
          className="m-0 mt-2 font-display text-section leading-heading text-balance"
        >
          {t("cleanup.done.title")}
        </h2>
        <p className="m-0 text-body text-muted-foreground">
          {t("cleanup.done.detail", { count: cleared })}
        </p>
      </div>
      <div className="flex w-full max-w-190 flex-col gap-4">
        {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} t={t} />}
        <div className="flex flex-wrap justify-center gap-2">
          {cleanup.yourCall && (
            <Link
              to="/type/$typeId"
              params={{ typeId: cleanup.yourCall.type }}
              search={carryAccount}
              hash={YOUR_CALL}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("cleanup.done.call")}
            </Link>
          )}
          <Link
            to="/activity"
            search={carryAccount}
            className={buttonVariants({ variant: "ghost" })}
          >
            {t("cleanup.done.activity")}
          </Link>
        </div>
      </div>
    </section>
  );
}
