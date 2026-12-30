import { Icon } from "@pochimail/ui/components/icon";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CLEANUP_TYPES } from "#renderer/lib/cleanup-types.ts";
import { ACT_ICON, moveCopy } from "#renderer/lib/move-copy.ts";
import type { Cleanup } from "#renderer/lib/moves.ts";
import { carryAccount, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import {
  MoveDetail,
  MoveFigure,
  MoveRow,
  MoveSkeleton,
  MoveTitle,
  moveActionClass,
  waitingMoveClass,
} from "./move-row.tsx";
import { SignedOutMoves } from "./signed-out-moves.tsx";

function Moves({ title, children }: { readonly title?: string; readonly children: ReactNode }) {
  return (
    <section
      aria-labelledby={title === undefined ? undefined : "moves-title"}
      className="flex flex-col gap-2.5"
    >
      {title !== undefined && <SectionTitle id="moves-title">{title}</SectionTitle>}
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{children}</ul>
    </section>
  );
}

function FoundMove({
  move,
  children,
}: {
  readonly move: Cleanup["moves"][number];
  readonly children: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const copy = moveCopy(move, t);
  return (
    <MoveRow swatch={move.act} icon={ACT_ICON[move.act]}>
      <MoveTitle>{copy.title}</MoveTitle>
      {copy.detail !== undefined && <MoveDetail>{copy.detail}</MoveDetail>}
      <MoveFigure value={move.emails.toLocaleString(locale)}>
        {t("cleanup.move.emails", { count: move.emails })}
      </MoveFigure>
      {children}
    </MoveRow>
  );
}

export function ReadyMoves({ cleanup }: { readonly cleanup: Cleanup }) {
  const t = useT();
  const locale = useLocale();
  const number = (value: number) => value.toLocaleString(locale);
  return (
    <Moves
      {...(cleanup.moves.length > 0 && {
        title: t("cleanup.moves.title", { count: cleanup.moves.length }),
      })}
    >
      {cleanup.moves.map((move, index) => (
        <FoundMove key={move.type} move={move}>
          <Link
            to="/type/$typeId"
            params={{ typeId: move.type }}
            search={carryAccount}
            className={moveActionClass(index === 0)}
          >
            {t("cleanup.move.review", { count: move.senders })}
            <Icon name="chev" className="size-4" />
          </Link>
        </FoundMove>
      ))}
      <SignedOutMoves />
      {cleanup.unsaved > 0 && (
        <MoveRow icon="clip">
          <MoveTitle>{t("cleanup.documents.title", { count: cleanup.unsaved })}</MoveTitle>
          <MoveFigure value={number(cleanup.unsaved)}>
            {t("cleanup.documents.unit", { count: cleanup.unsaved })}
          </MoveFigure>
          <Link to="/documents" search={carryAccount} className={moveActionClass(false)}>
            {t("cleanup.documents.open")}
            <Icon name="chev" className="size-4" />
          </Link>
        </MoveRow>
      )}
      {cleanup.yourCalls.map((call) => (
        <MoveRow key={call.type} swatch="call" icon="people" className={waitingMoveClass}>
          <MoveTitle>{t("cleanup.call.title", { count: call.emails })}</MoveTitle>
          <MoveDetail>{t("cleanup.call.detail", { type: t(TYPE_LABELS[call.type]) })}</MoveDetail>
          <MoveFigure value={number(call.emails)}>
            {t("cleanup.move.emails", { count: call.emails })}
          </MoveFigure>
          <Link
            to="/type/$typeId"
            params={{ typeId: call.type }}
            search={carryAccount}
            hash={YOUR_CALL}
            className={moveActionClass(false)}
          >
            {t("cleanup.call.start")}
            <Icon name="chev" className="size-4" />
          </Link>
        </MoveRow>
      ))}
    </Moves>
  );
}

export const moveSkeletons = (found: number) =>
  CLEANUP_TYPES.slice(found).map((type) => <MoveSkeleton key={type} />);

export function WaitingMoves({ cleanup }: { readonly cleanup: Cleanup }) {
  const t = useT();
  return (
    <Moves title={t("cleanup.moves.shaping")}>
      {cleanup.moves.map((move) => (
        <FoundMove key={move.type} move={move}>
          <button type="button" disabled className={moveActionClass(false)}>
            {t("cleanup.move.wait")}
          </button>
        </FoundMove>
      ))}
      {moveSkeletons(cleanup.moves.length)}
    </Moves>
  );
}
