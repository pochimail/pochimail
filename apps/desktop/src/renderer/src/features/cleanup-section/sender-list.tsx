import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { type ReactNode, useEffect, useRef } from "react";
import { useAppLocale } from "#renderer/lib/locale.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { ActMenu } from "./act-menu.tsx";
import { type Decision, rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

export interface RowControls {
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly onPick: (row: SectionRow) => void;
  readonly acts: (row: SectionRow) => readonly Decision[];
  readonly onChoose: (row: SectionRow, decision: Decision) => void;
  readonly actOpen: string | null;
  readonly onActOpen: (key: string | null) => void;
  readonly onOpen: (row: SectionRow) => void;
  readonly focused: string | null;
  readonly opened: string | null;
  readonly confirming: string | null;
  readonly onConfirm: (row: SectionRow) => void;
  readonly onCancel: () => void;
}

const NamePending = () => (
  <span aria-hidden="true" className="inline-block h-4 w-32 align-middle" />
);

function details(row: SectionRow, t: T, account: string | undefined): string {
  return [
    account ?? "",
    row.suspicious ? t("review.row.suspicious") : "",
    row.kept ? t(row.senders > 1 ? "section.row.keptSome" : "review.row.kept") : "",
    row.confidence === "protected" ? t("review.row.protected") : "",
    t("review.row.emails", { count: row.emails }),
    row.opened > 0 ? t("section.row.opened", { count: row.opened }) : t("section.row.neverOpened"),
  ]
    .filter((part) => part !== "")
    .join(t("list.separator"));
}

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
        "relative z-10 flex size-5 shrink-0 items-center justify-center rounded-bar border border-ink-3",
        picked && "border-pick bg-pick-soft text-pick-ink",
      )}
    >
      {picked && <Icon name="check" className="size-3.5" />}
    </button>
  );
}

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

function SenderRow({
  row,
  name,
  controls,
  t,
  locale,
  account,
}: {
  readonly row: SectionRow;
  readonly name: string | undefined;
  readonly controls: RowControls | undefined;
  readonly t: T;
  readonly locale: string;
  readonly account: string | undefined;
}) {
  const key = rowKey(row);
  const decision = controls?.decisionOf(row) ?? null;
  const focused = controls?.focused === key;
  const item = useRef<HTMLLIElement>(null);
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
      <div
        className={cn(
          "relative flex min-w-0 items-center gap-3 px-2 py-3",
          controls && "hover:bg-accent",
        )}
      >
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
              className={cn(
                "min-w-0 text-left text-ui font-semibold aria-current:underline",
                ROW_ACTION,
              )}
            >
              <span className="block truncate">{name ?? <NamePending />}</span>
            </button>
          ) : (
            <span className="min-w-0 truncate text-ui font-semibold">
              {name ?? <NamePending />}
            </span>
          )}
          <span className="flex min-w-0 gap-1 text-caption text-muted-foreground">
            <span className="min-w-0 truncate">{details(row, t, account)}</span>
            <span className="shrink-0">
              {new Date(row.lastAt).toLocaleDateString(locale, { dateStyle: "medium" })}
            </span>
          </span>
        </div>
        {controls && (
          <ActMenu
            name={name ?? row.senderKey}
            decision={decision}
            acts={controls.acts(row)}
            open={controls.actOpen === key}
            onOpenChange={(open) => controls.onActOpen(open ? key : null)}
            onChoose={(chosen) => controls.onChoose(row, chosen)}
            t={t}
          />
        )}
        {controls && <Icon name="chev" className="size-4 text-muted-foreground" />}
      </div>
      {controls?.confirming === key && <ProtectedConfirm row={row} controls={controls} t={t} />}
    </li>
  );
}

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
