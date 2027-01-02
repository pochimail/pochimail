import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { PickButton } from "@pochimail/ui/components/pick-button";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useEffect, useRef } from "react";
import { ProtectedConfirm } from "#renderer/lib/protected-confirm.tsx";
import { AccountAddress } from "#renderer/lib/provider-icon.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { ActMenu } from "./act-menu.tsx";
import { useSectionControls } from "./section-controls.ts";
import { rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

const NamePending = () => (
  <span aria-hidden="true" className="inline-block h-4 w-32 align-middle" />
);

// Under the "Never opened" heading a row does not say it again.
const openedWords = (row: SectionRow, t: T): string => {
  if (row.opened > 0) return t("section.row.opened", { count: row.opened });
  return row.confidence === "sure" ? "" : t("section.row.neverOpened");
};

function details(row: SectionRow, t: T): string {
  return [
    row.suspicious ? t("review.row.suspicious") : "",
    row.kept ? t(row.senders > 1 ? "section.row.keptSome" : "review.row.kept") : "",
    row.confidence === "protected" ? t("review.row.protected") : "",
    t("review.row.emails", { count: row.emails }),
    openedWords(row, t),
  ]
    .filter((part) => part !== "")
    .join(t("list.separator"));
}

function SenderRow({
  row,
  name,
  account,
}: {
  readonly row: SectionRow;
  readonly name: string | undefined;
  readonly account: { readonly displayName: string; readonly provider: string } | undefined;
}) {
  const t = useT();
  const controls = useSectionControls();
  const key = rowKey(row);
  const decision = controls.decisionOf(row);
  const focused = controls.focused === key;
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
      <div className="relative flex min-w-0 items-center gap-3 px-2 py-3 hover:bg-accent">
        <PickButton
          pressed={decision !== null}
          aria-label={t("section.row.pick", { name: name ?? row.senderKey })}
          onClick={() => controls.onPick(row)}
        />
        <div className="flex min-w-0 flex-1 flex-col">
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
          {account !== undefined && (
            <span className="text-caption text-muted-foreground">
              <AccountAddress provider={account.provider}>{account.displayName}</AccountAddress>
            </span>
          )}
          <span className="text-caption break-words text-muted-foreground">{details(row, t)}</span>
        </div>
        <ActMenu
          name={name ?? row.senderKey}
          decision={decision}
          acts={controls.acts(row)}
          open={controls.actOpen === key}
          onOpenChange={(open) => controls.onActOpen(open ? key : null)}
          onChoose={(chosen) => controls.onChoose(row, chosen)}
        />
        <Icon name="chev" className="size-4 text-muted-foreground" />
      </div>
      {controls.confirming === key && (
        <ProtectedConfirm
          count={row.emails}
          onPick={() => controls.onConfirm(row)}
          className="px-2 pb-3 pl-10"
        >
          <Button size="sm" variant="ghost" onClick={controls.onCancel}>
            {t("review.confirm.cancel")}
          </Button>
        </ProtectedConfirm>
      )}
    </li>
  );
}

export function SenderRows({ rows }: { readonly rows: readonly SectionRow[] }) {
  const t = useT();
  const { nameOf, settled } = useRowNames(rows);
  const { list, accountIds } = useSelectedAccounts();
  const accountOf = (row: SectionRow) =>
    accountIds.length > 1 ? list.find((each) => each.id === row.accountId) : undefined;
  return (
    <ul className="m-0 flex list-none flex-col border-t p-0">
      {rows.map((row) => (
        <SenderRow
          key={rowKey(row)}
          row={row}
          name={nameOf(row) ?? (settled ? t("review.row.unknownSender") : undefined)}
          account={accountOf(row)}
        />
      ))}
    </ul>
  );
}
