import { StampTag } from "@pochimail/ui/components/stamp-tag";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import {
  ArchiveIcon,
  type LucideIcon,
  MailXIcon,
  PaperclipIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { CLEANUP_TYPES } from "#renderer/lib/cleanup-types.ts";
import { moveCopy } from "#renderer/lib/move-copy.ts";
import type { Act, Cleanup } from "#renderer/lib/moves.ts";
import { carryAccount, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import {
  MoveDetail,
  MoveFigure,
  MoveRow,
  MoveShimmer,
  MoveTitle,
  moveActionClass,
  waitingMoveClass,
} from "./move-row.tsx";
import { SignedOutMoves } from "./signed-out-moves.tsx";

const ACT_ICON: Readonly<Record<Act, LucideIcon>> = {
  archive: ArchiveIcon,
  unsubscribe: MailXIcon,
  trash: Trash2Icon,
};

function Moves({
  title,
  note,
  children,
}: {
  readonly title?: string;
  readonly note?: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={title === undefined ? undefined : "moves-title"}
      className="flex flex-col gap-2.5"
    >
      {title !== undefined && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="moves-title" className={SECTION_TITLE_CLASS}>
            {title}
          </h2>
          {note !== undefined && <p className="m-0 text-caption text-muted-foreground">{note}</p>}
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{children}</ul>
    </section>
  );
}

function FoundMove({
  move,
  className,
  tag,
  t,
  children,
}: {
  readonly move: Cleanup["moves"][number];
  readonly className?: string;
  readonly tag?: ReactNode;
  readonly t: T;
  readonly children: ReactNode;
}) {
  const locale = useLocale();
  const copy = moveCopy(move, t);
  return (
    <MoveRow edge={move.act} icon={ACT_ICON[move.act]} className={className}>
      <MoveTitle>
        {tag === undefined ? (
          copy.title
        ) : (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {copy.title}
            {tag}
          </span>
        )}
      </MoveTitle>
      <MoveDetail>{copy.detail}</MoveDetail>
      <MoveFigure value={move.emails.toLocaleString(locale)}>
        {t("cleanup.move.emails", { count: move.emails })}
      </MoveFigure>
      {children}
    </MoveRow>
  );
}

export function ReadyMoves({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
  const locale = useLocale();
  const number = (value: number) => value.toLocaleString(locale);
  return (
    <Moves
      {...(cleanup.moves.length > 0 && {
        title: t("cleanup.moves.title", { count: cleanup.moves.length }),
        note: t("cleanup.moves.note"),
      })}
    >
      {cleanup.moves.map((move, index) => (
        <FoundMove
          key={move.type}
          move={move}
          {...(index === 0 && { tag: <StampTag>{t("overview.plan.pick")}</StampTag> })}
          t={t}
        >
          <Link
            to="/type/$typeId"
            params={{ typeId: move.type }}
            search={carryAccount}
            className={moveActionClass(index === 0)}
          >
            {t("cleanup.move.review", { count: move.senders })}
          </Link>
        </FoundMove>
      ))}
      <SignedOutMoves t={t} />
      {cleanup.unsaved > 0 && (
        <MoveRow edge="kept" icon={PaperclipIcon}>
          <MoveTitle>{t("cleanup.documents.title", { count: cleanup.unsaved })}</MoveTitle>
          <MoveDetail>{t("cleanup.documents.detail")}</MoveDetail>
          <MoveFigure value={number(cleanup.unsaved)}>
            {t("cleanup.documents.unit", { count: cleanup.unsaved })}
          </MoveFigure>
          <Link to="/documents" search={carryAccount} className={moveActionClass(false)}>
            {t("cleanup.documents.open")}
          </Link>
        </MoveRow>
      )}
      {cleanup.yourCall && (
        <MoveRow edge="kept" icon={UsersIcon} className={waitingMoveClass}>
          <MoveTitle>{t("cleanup.call.title", { count: cleanup.yourCall.emails })}</MoveTitle>
          <MoveDetail>{t("cleanup.call.detail")}</MoveDetail>
          <MoveFigure value={number(cleanup.yourCall.emails)}>
            {t("cleanup.move.emails", { count: cleanup.yourCall.emails })}
          </MoveFigure>
          <Link
            to="/type/$typeId"
            params={{ typeId: cleanup.yourCall.type }}
            search={carryAccount}
            hash={YOUR_CALL}
            className={moveActionClass(false)}
          >
            {t("cleanup.call.start")}
          </Link>
        </MoveRow>
      )}
    </Moves>
  );
}

export const shimmers = (found: number) =>
  CLEANUP_TYPES.slice(found).map((type) => <MoveShimmer key={type} />);

export function WaitingMoves({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
  return (
    <Moves title={t("cleanup.moves.shaping")}>
      {cleanup.moves.map((move) => (
        <FoundMove
          key={move.type}
          move={move}
          className="cursor-default hover:bg-transparent"
          t={t}
        >
          <button type="button" disabled className={moveActionClass(false)}>
            {t("cleanup.move.wait")}
          </button>
        </FoundMove>
      ))}
      {shimmers(cleanup.moves.length)}
    </Moves>
  );
}
