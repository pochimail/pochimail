import { EmptyState } from "@pochimail/ui/components/empty-state";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { SpaceBar } from "@pochimail/ui/components/space-bar";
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
import type { Act, Cleanup, Move } from "#renderer/lib/moves.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import {
  PAGE_MAIN_CLASS,
  PageHeading,
  SECTION_TITLE_CLASS,
} from "#renderer/lib/screen-heading.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import { MoveDetail, MoveFigure, MoveRow, MoveTitle, moveActionClass } from "./move-row.tsx";

const ACT_ICON: Readonly<Record<Act, LucideIcon>> = {
  archive: ArchiveIcon,
  unsubscribe: MailXIcon,
  trash: Trash2Icon,
};

function moveCopy(move: Move, t: T) {
  const senders = t("section.plan.senders", { count: move.senders });
  const rule = t("cleanup.move.rule");
  switch (move.act) {
    case "archive":
      return {
        title:
          move.type === "newsletter"
            ? t("cleanup.move.archiveNewsletters", { count: move.emails })
            : t("cleanup.move.archive", { count: move.emails }),
        detail: `${senders} · ${rule}`,
      };
    case "unsubscribe":
      return {
        title: t("cleanup.move.unsubscribe", { count: move.unsubscribable }),
        detail: t("cleanup.move.unsubscribeThen", { count: move.emails }),
      };
    case "trash":
      return {
        title: t("cleanup.move.trash", { count: move.emails }),
        detail: [
          senders,
          rule,
          ...(move.sizeBytes
            ? [t("section.plan.frees", { size: sizeLabel(move.sizeBytes, t) })]
            : []),
        ].join(" · "),
      };
  }
}

function Moves({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
  const locale = useLocale();
  const number = (value: number) => value.toLocaleString(locale);
  return (
    <section
      aria-labelledby={cleanup.moves.length > 0 ? "moves-title" : undefined}
      className="flex flex-col gap-2.5"
    >
      {cleanup.moves.length > 0 && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="moves-title" className={SECTION_TITLE_CLASS}>
            {t("cleanup.moves.title", { count: cleanup.moves.length })}
          </h2>
          <p className="m-0 text-caption text-muted-foreground">{t("cleanup.moves.note")}</p>
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {cleanup.moves.map((move, index) => {
          const copy = moveCopy(move, t);
          return (
            <MoveRow key={move.type} edge={move.act} icon={ACT_ICON[move.act]}>
              <MoveTitle>{copy.title}</MoveTitle>
              <MoveDetail>{copy.detail}</MoveDetail>
              <MoveFigure value={number(move.emails)}>
                {t("cleanup.move.emails", { count: move.emails })}
              </MoveFigure>
              <Link
                to="/type/$typeId"
                params={{ typeId: move.type }}
                search={carryAccount}
                className={moveActionClass(index === 0)}
              >
                {t("cleanup.move.review", { count: move.senders })}
              </Link>
            </MoveRow>
          );
        })}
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
          <MoveRow edge="kept" icon={UsersIcon} className="border-dashed border-ink-3">
            <MoveTitle>{t("cleanup.call.title", { count: cleanup.yourCall.emails })}</MoveTitle>
            <MoveDetail>{t("cleanup.call.detail")}</MoveDetail>
            <MoveFigure value={number(cleanup.yourCall.emails)}>
              {t("cleanup.move.emails", { count: cleanup.yourCall.emails })}
            </MoveFigure>
            <Link
              to="/type/$typeId"
              params={{ typeId: cleanup.yourCall.type }}
              search={carryAccount}
              className={moveActionClass(false)}
            >
              {t("cleanup.call.start")}
            </Link>
          </MoveRow>
        )}
      </ul>
    </section>
  );
}

function MailBar({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
  const locale = useLocale();
  return (
    <SpaceBar
      total={cleanup.emails}
      segments={cleanup.bar.map((part) => ({
        id: part.pattern,
        pattern: part.pattern,
        value: part.emails,
        valueLabel: part.emails.toLocaleString(locale),
        label: t(`cleanup.bar.${part.pattern}`),
        note: t(`cleanup.bar.${part.pattern}.note`),
      }))}
    >
      {t("cleanup.bar.summary")}
    </SpaceBar>
  );
}

function PochiSays({ cleanup, t }: { readonly cleanup: Cleanup; readonly t: T }) {
  return (
    <section aria-live="polite" className="flex items-start gap-4">
      <PochiPresence size="sm" className="shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="m-0 font-display text-section leading-heading text-balance">
          {t("cleanup.pochi.title", { count: cleanup.moves.length, emails: cleanup.cleared })}
        </p>
        <p className="m-0 text-body text-muted-foreground">{t("cleanup.pochi.detail")}</p>
      </div>
    </section>
  );
}

export function CleanupPage() {
  const t = useT();
  const navigate = useNavigate();
  const moves = useCleanupMoves();
  const note =
    moves.status === "ready"
      ? [
          t("cleanup.emails", { count: moves.cleanup.emails }),
          ...(moves.accounts > 1 ? [t("cleanup.accounts", { count: moves.accounts })] : []),
        ].join(" · ")
      : undefined;
  return (
    <main className={`${PAGE_MAIN_CLASS} @container`}>
      <PageHeading title={t("nav.cleanUp")} note={note} />
      {moves.status === "noAccount" && (
        <EmptyState
          role="status"
          pose="happy"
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
          title={t("cleanup.error")}
          action={{ label: t("overview.retry"), onClick: moves.retry }}
        />
      )}
      {moves.status === "pending" && (
        <div aria-hidden className="flex flex-col gap-2.5">
          <Skeleton className="h-16" />
          <Skeleton className="h-5" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {moves.status === "ready" && (
        <>
          <div className="flex flex-col gap-5">
            <PochiSays cleanup={moves.cleanup} t={t} />
            {moves.cleanup.emails > 0 && <MailBar cleanup={moves.cleanup} t={t} />}
          </div>
          <Moves cleanup={moves.cleanup} t={t} />
        </>
      )}
    </main>
  );
}
