import { EmptyState } from "@pochimail/ui/components/empty-state";
import { AnimationsContext } from "@pochimail/ui/hooks/use-motion";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArchiveIcon,
  type LucideIcon,
  MailXIcon,
  PaperclipIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { type ReactNode, use } from "react";
import { CLEANUP_TYPES } from "#renderer/lib/cleanup-types.ts";
import { moveCopy } from "#renderer/lib/move-copy.ts";
import { type Act, type Cleanup, holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { carryAccount, YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { useSignedOut } from "#renderer/lib/needs-reauth.tsx";
import { PochiReading, PochiSays } from "#renderer/lib/pochi-reading.tsx";
import {
  PAGE_MAIN_CLASS,
  PageHeading,
  SECTION_TITLE_CLASS,
} from "#renderer/lib/screen-heading.tsx";
import { type CleanupMoves, useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { CleanupDone, isDone } from "./cleanup-done.tsx";
import { MailBar } from "./mail-bar.tsx";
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
  t,
  children,
}: {
  readonly move: Cleanup["moves"][number];
  readonly className?: string;
  readonly t: T;
  readonly children: ReactNode;
}) {
  const locale = useLocale();
  const copy = moveCopy(move, t);
  return (
    <MoveRow edge={move.act} icon={ACT_ICON[move.act]} className={className}>
      <MoveTitle>{copy.title}</MoveTitle>
      <MoveDetail>{copy.detail}</MoveDetail>
      <MoveFigure value={move.emails.toLocaleString(locale)}>
        {t("cleanup.move.emails", { count: move.emails })}
      </MoveFigure>
      {children}
    </MoveRow>
  );
}

function ReadyMoves({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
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
        <FoundMove key={move.type} move={move} t={t}>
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

const shimmers = (found: number) =>
  CLEANUP_TYPES.slice(found).map((type) => <MoveShimmer key={type} />);

function WaitingMoves({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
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

function Still({ when, children }: { readonly when: boolean; readonly children: ReactNode }) {
  const motion = use(AnimationsContext);
  return <AnimationsContext value={when ? "still" : motion}>{children}</AnimationsContext>;
}

function Ready({
  cleanup,
  reading,
  t,
}: {
  readonly cleanup: Cleanup;
  readonly reading: Reading | null;
  readonly t: T;
}) {
  const signedOut = useSignedOut(useSelectedAccounts().accountIds);
  if (holdsMoves(reading)) {
    return (
      <Still when={reading.state === "paused"}>
        <div className="flex flex-col gap-5">
          <PochiReading reading={reading} t={t} />
          {(cleanup.emails > 0 || reading.toGo !== 0) && (
            <MailBar cleanup={cleanup} toGo={reading.toGo} t={t} />
          )}
        </div>
        <WaitingMoves cleanup={cleanup} t={t} />
      </Still>
    );
  }
  if (reading === null && signedOut.length === 0 && isDone(cleanup)) {
    return <CleanupDone cleanup={cleanup} t={t} />;
  }
  return (
    <>
      <div className="flex flex-col gap-5">
        {reading === null ? (
          <PochiSays
            title={t("cleanup.pochi.title", {
              count: cleanup.moves.length,
              emails: cleanup.cleared,
            })}
            detail={t("cleanup.pochi.detail")}
          />
        ) : (
          <PochiReading reading={reading} t={t} />
        )}
        {cleanup.emails > 0 && <MailBar cleanup={cleanup} toGo={0} t={t} />}
      </div>
      <ReadyMoves cleanup={cleanup} t={t} />
    </>
  );
}

function noteOf(moves: CleanupMoves, t: T): string | undefined {
  if (moves.status !== "ready") return undefined;
  return [
    t("cleanup.emails", { count: moves.cleanup.emails }),
    ...(moves.accounts > 1 ? [t("cleanup.accounts", { count: moves.accounts })] : []),
  ].join(" · ");
}

export function CleanupPage() {
  const t = useT();
  const navigate = useNavigate();
  const moves = useCleanupMoves();
  const { reading } = moves;
  const held = holdsMoves(reading) ? reading : null;
  const note = held === null ? noteOf(moves, t) : t("cleanup.read", { count: held.read });
  return (
    <main className={`${PAGE_MAIN_CLASS} @container`}>
      <PageHeading title={t("nav.cleanUp")} note={note} />
      {moves.status === "noAccount" && (
        <EmptyState
          role="status"
          object="pigeonholes"
          title={t("state.emptyCategory.title")}
          description={t("state.emptyCategory.body")}
          action={{
            label: t("action.backToOverview"),
            onClick: () => void navigate({ to: "/overview" }),
          }}
        />
      )}
      {moves.status === "error" && (
        <EmptyState
          role="alert"
          object="pigeonholes"
          title={t("cleanup.error")}
          action={{ label: t("overview.retry"), onClick: moves.retry }}
        />
      )}
      {moves.status === "pending" && (
        <Still when={held?.state === "paused"}>
          {held !== null && <PochiReading reading={held} t={t} />}
          <ul aria-hidden className="m-0 flex list-none flex-col gap-2.5 p-0">
            {shimmers(0)}
          </ul>
        </Still>
      )}
      {moves.status === "ready" && <Ready cleanup={moves.cleanup} reading={reading} t={t} />}
    </main>
  );
}
