import type { ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import { Monogram } from "@pochimail/ui/components/monogram";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Group = OutputOf<"services.overview">["groups"][number];

const ROW =
  "grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-2 @tablet:grid-cols-[minmax(0,13.75rem)_minmax(0,1fr)_9rem_3.5rem]";

const DASHED: ServiceLevel = "look";
const MUTED: ServiceLevel = "mail";

function Level({
  group: { level, count, samples },
  nameOf,
}: {
  readonly group: Group;
  readonly nameOf: ReturnType<typeof useSenderNames>["nameOf"];
}) {
  const t = useT();
  const locale = useLocale();
  const why = t(`services.why.${level}`);
  const quiet = count === 0 || level === MUTED;
  return (
    <li
      data-level={level}
      className={cn(
        ROW,
        "border-t border-border first:border-t-0",
        level === DASHED &&
          count > 0 &&
          "rounded-xl border border-dashed border-foreground-tertiary",
        quiet && "text-muted-foreground",
      )}
    >
      <h2 className="m-0 truncate text-body font-semibold" title={t(`services.level.${level}`)}>
        {t(`services.level.${level}`)}
      </h2>
      <p
        className="m-0 hidden truncate text-caption text-muted-foreground @tablet:block"
        title={why}
      >
        {why}
      </p>
      <div aria-hidden className="hidden justify-end gap-1 @tablet:flex">
        {samples.map(({ accountId, messageId, domain }) => {
          const name = nameOf(accountId, messageId) ?? domain;
          return <Monogram key={domain} issuer={name} title={name} />;
        })}
      </div>
      <span className="text-right font-display text-heading tabular-nums">
        {count.toLocaleString(locale)}
      </span>
    </li>
  );
}

export function ServiceLevels({ groups }: { readonly groups: readonly Group[] }) {
  const { nameOf } = useSenderNames(groups.flatMap((group) => group.samples));
  return (
    <ul className="m-0 list-none p-0">
      {groups.map((group) => (
        <Level key={group.level} group={group} nameOf={nameOf} />
      ))}
    </ul>
  );
}

export function ServiceLevelsLoading() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      {["a", "b", "c", "d", "e", "f", "g"].map((row) => (
        <Skeleton key={row} className="h-13" />
      ))}
    </div>
  );
}
