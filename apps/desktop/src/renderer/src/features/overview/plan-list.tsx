import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import { StampTag } from "@pochimail/ui/components/stamp-tag";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { CalendarClockIcon, FlagIcon, type LucideIcon, UsersIcon } from "lucide-react";
import { SECTION_DECISION } from "#renderer/lib/cleanup-types.ts";
import { ACT_ICON } from "#renderer/lib/move-copy.ts";
import type { Move } from "#renderer/lib/moves.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import type { CleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { rowCopy, sizeOf } from "./plan-copy.ts";
import type { PlanItem } from "./plan-view.ts";

type PlanProps = {
  readonly items: readonly PlanItem[];
  readonly pick: PlanItem | undefined;
  readonly moves: CleanupMoves;
  readonly t: T;
  readonly onOpen: (item: PlanItem) => void;
};

const ATTENTION_ICON: Readonly<Record<"waiting" | "deadlines" | "important", LucideIcon>> = {
  waiting: UsersIcon,
  deadlines: CalendarClockIcon,
  important: FlagIcon,
};

const moveOf = (item: PlanItem, moves: CleanupMoves) =>
  item.kind === "cleanup" && moves.status === "ready"
    ? moves.cleanup.moves.find((move) => move.type === item.id)
    : undefined;

const iconOf = (item: PlanItem, move: Move | undefined): LucideIcon =>
  item.kind === "cleanup"
    ? ACT_ICON[move?.act ?? SECTION_DECISION[item.id]]
    : ATTENTION_ICON[item.id];

function PlanRows({ items, pick, moves, t, onOpen }: PlanProps) {
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {items.map((item) => {
        const copy = rowCopy(item, t);
        const size = sizeOf(item, t);
        const move = moveOf(item, moves);
        const Icon = iconOf(item, move);
        return (
          <RecommendationRow
            key={item.id}
            icon={<Icon />}
            sentence={
              item === pick ? (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {copy.sentence}
                  <StampTag>{t("overview.plan.pick")}</StampTag>
                </span>
              ) : (
                copy.sentence
              )
            }
            reason={copy.reason}
            {...(size === undefined ? {} : { size })}
            reviewLabel={
              move === undefined || move.senders === 0
                ? copy.action
                : t("cleanup.move.review", { count: move.senders })
            }
            onReview={() => onOpen(item)}
          />
        );
      })}
    </ul>
  );
}

export function PlanList({ items, pick, moves, t, onOpen }: PlanProps) {
  return (
    <section aria-labelledby="plan-title" data-slot="pochi-plan" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="plan-title" className={SECTION_TITLE_CLASS}>
          {t("overview.plan.title")}
        </h2>
        <p className="m-0 text-caption text-muted-foreground">{t("overview.clean.never")}</p>
      </div>
      <PlanRows items={items} pick={pick} moves={moves} t={t} onOpen={onOpen} />
    </section>
  );
}
