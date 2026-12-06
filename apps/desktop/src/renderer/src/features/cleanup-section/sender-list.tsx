import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { CheckIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { useAppLocale } from "#renderer/lib/locale.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { type Decision, rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

/** What a row can do: nothing in a read-only list, else pick, open and confirm a protected pick. */
export interface RowControls {
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly onPick: (row: SectionRow) => void;
  readonly onOpen: (row: SectionRow) => void;
  readonly focused: string | null;
  /** The sender open in the panel. */
  readonly opened: string | null;
  /** The protected sender waiting for its confirm line. */
  readonly confirming: string | null;
  readonly onConfirm: (row: SectionRow) => void;
  readonly onCancel: () => void;
}

const NameSkeleton = () => (
  <span
    aria-hidden="true"
    className="inline-block h-4 w-32 animate-pulse rounded bg-muted align-middle"
  />
);

/** The flags that matter, then emails, opens and size: never a subject or a snippet (ADR 0014). */
function details(row: SectionRow, t: T, locale: string, account: string | undefined): string {
  return [
    account ?? "",
    row.suspicious ? t("review.row.suspicious") : "",
    row.kept ? t(row.senders > 1 ? "section.row.keptSome" : "review.row.kept") : "",
    row.confidence === "protected" ? t("review.row.protected") : "",
    t("review.row.emails", { count: row.emails }),
    row.opened > 0 ? t("section.row.opened", { count: row.opened }) : t("section.row.neverOpened"),
    row.sizeBytes === null ? "" : sizeLabel(row.sizeBytes, t),
    new Date(row.lastAt).toLocaleDateString(locale, { dateStyle: "medium" }),
  ]
    .filter((part) => part !== "")
    .join(" · ");
}

/** The pick of one row: pressed while the plan acts on the sender. */
function PickButton({
  picked,
  label,
  onPick,
}: {
  readonly picked: boolean;
  readonly label: string;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={label}
      onClick={onPick}
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-bar border border-ink-3",
        picked && "border-pick bg-pick-soft text-pick-ink",
      )}
    >
      {picked && <CheckIcon aria-hidden="true" className="size-3.5" />}
    </button>
  );
}

/** A protected sender's confirm line: picking it acts on all its mail (ADR 0012). */
function ProtectedConfirm({
  row,
  controls,
  t,
}: {
  readonly row: SectionRow;
  readonly controls: RowControls;
  readonly t: T;
}) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 px-2 pb-3 pl-10">
      <p className="m-0 min-w-0 flex-1 text-caption">
        {t("section.protected.confirm", { count: row.emails })}
      </p>
      <Button size="sm" variant="secondary" onClick={() => controls.onConfirm(row)}>
        {t("section.protected.pick")}
      </Button>
      <Button size="sm" variant="ghost" onClick={controls.onCancel}>
        {t("review.confirm.cancel")}
      </Button>
    </div>
  );
}

/** One sender: its pick, its name (opens the sender panel), its figures and the plan's decision for it. */
function SenderRow({
  row,
  name,
  controls,
  t,
  locale,
  account,
}: {
  readonly row: SectionRow;
  /** Undefined while the name is on its way. */
  readonly name: string | undefined;
  readonly controls: RowControls | undefined;
  readonly t: T;
  readonly locale: string;
  /** The account the row belongs to, named while several accounts are shown. */
  readonly account: string | undefined;
}) {
  const key = rowKey(row);
  const decision = controls?.decisionOf(row) ?? null;
  const focused = controls?.focused === key;
  const item = useRef<HTMLLIElement>(null);
  // j/k move the focus: the focused sender scrolls into view, as little as needed.
  useEffect(() => {
    if (focused) item.current?.scrollIntoView({ block: "nearest" });
  }, [focused]);
  return (
    <li
      ref={item}
      data-row={key}
      data-focused={focused ? "true" : undefined}
      className="border-b data-[focused=true]:bg-accent"
    >
      <div className="flex min-w-0 items-center gap-3 px-2 py-3">
        {controls && (
          <PickButton
            picked={decision !== null}
            label={t("section.row.pick", { name: name ?? row.senderKey })}
            onPick={() => controls.onPick(row)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {controls ? (
            <button
              type="button"
              aria-current={controls.opened === key ? "true" : undefined}
              onClick={() => controls.onOpen(row)}
              className="min-w-0 truncate text-left text-ui font-semibold hover:underline aria-current:underline"
            >
              {name ?? <NameSkeleton />}
            </button>
          ) : (
            <span className="min-w-0 truncate text-ui font-semibold">
              {name ?? <NameSkeleton />}
            </span>
          )}
          <span className="min-w-0 truncate text-caption text-muted-foreground">
            {details(row, t, locale, account)}
          </span>
        </div>
        {decision !== null && (
          <span className="shrink-0 text-caption font-semibold text-pick-ink">
            {t(`section.decision.${decision}`)}
          </span>
        )}
      </div>
      {controls?.confirming === key && <ProtectedConfirm row={row} controls={controls} t={t} />}
    </li>
  );
}

/** The senders of a group, one row each. A read-only list has no pick. */
export function SenderRows({
  rows,
  controls,
  t,
}: {
  readonly rows: readonly SectionRow[];
  readonly controls?: RowControls | undefined;
  readonly t: T;
}) {
  const locale = useAppLocale();
  const { nameOf, settled } = useRowNames(rows);
  const { list, accountIds } = useSelectedAccounts();
  const accountOf = (row: SectionRow) =>
    accountIds.length > 1 ? list.find((each) => each.id === row.accountId)?.displayName : undefined;
  return (
    <ul className="m-0 flex list-none flex-col border-t p-0">
      {rows.map((row) => (
        <SenderRow
          key={rowKey(row)}
          row={row}
          name={nameOf(row) ?? (settled ? t("review.row.unknownSender") : undefined)}
          controls={controls}
          t={t}
          locale={locale}
          account={accountOf(row)}
        />
      ))}
    </ul>
  );
}

/** One confidence group: its title and count, its one action, its rows and "Show more". */
export function SenderGroup({
  title,
  count,
  action,
  open = true,
  more,
  children,
}: {
  readonly title: string;
  readonly count: string;
  readonly action?: ReactNode;
  readonly open?: boolean;
  readonly more?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="m-0 text-section font-semibold">{title}</h2>
        <span className="text-ui text-muted-foreground">{count}</span>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {open && children}
      {open && more}
    </section>
  );
}
