import { SERVICE_LEVELS, type ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import { BarChart } from "@pochimail/ui/components/bar-chart";
import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { Icon } from "@pochimail/ui/components/icon";
import { Monogram } from "@pochimail/ui/components/monogram";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { monthLabel } from "#renderer/lib/month-label.ts";
import { openGmailSearch } from "#renderer/lib/open-gmail-search.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { StatusMenu } from "./status-menu.tsx";
import type { ServiceChange } from "./use-service-choice.ts";

export type Service = OutputOf<"services.list">["services"][number];

const DOCUMENTS = ["payslip", "id", "contract", "invoice", "ticket"] as const;
const AUTOMATIC = "automatic";
const MONTHS = Array.from({ length: 12 }, (_, n) => String(n + 1).padStart(2, "0"));

export const documentCounts = (service: Service, t: T): readonly string[] =>
  DOCUMENTS.flatMap((kind) => {
    const count = service.documents[kind];
    return count === undefined ? [] : [t(`services.documents.${kind}`, { count })];
  });

function Facts({ level, service }: { readonly level: ServiceLevel; readonly service: Service }) {
  const t = useT();
  const locale = useLocale();
  const documents = documentCounts(service, t);
  const facts = [
    ["why", service.moved ? t("services.why.chosen") : t(`services.why.${level}`)],
    ["first", monthLabel(service.firstReceivedAt.slice(0, 7), locale)],
    ["last", monthLabel(service.lastReceivedAt.slice(0, 7), locale)],
    [
      "often",
      service.onceAYear
        ? t("services.sheet.yearly", { count: service.emails })
        : t("review.row.emails", { count: service.emails }),
    ],
    ["opens", t("services.sheet.openedOf", { opened: service.opened, total: service.emails })],
    ...(documents.length > 0 ? [["documents", documents.join(t("list.separator"))] as const] : []),
  ] as const;
  return (
    <dl className="m-0 grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-ui">
      {facts.map(([fact, value]) => (
        <div key={fact} className="contents">
          <dt className="text-muted-foreground">{t(`services.sheet.${fact}`)}</dt>
          <dd className="m-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Months({ months }: { readonly months: Service["months"] }) {
  const t = useT();
  const format = new Intl.DateTimeFormat(useLocale(), { month: "short", timeZone: "UTC" });
  const nameOf = (month: string) => format.format(new Date(`2000-${month}-01T00:00:00Z`));
  return (
    <div className="flex w-full max-w-xs flex-col gap-1.5">
      <span aria-hidden className="text-caption text-muted-foreground">
        {t("services.sheet.months")}
      </span>
      <BarChart
        data={MONTHS.map((month) => ({
          id: month,
          label: nameOf(month),
          value: months[month] ?? 0,
          valueLabel: t("review.row.emails", { count: months[month] ?? 0 }),
        }))}
      >
        {t("services.sheet.months")}
      </BarChart>
      <span aria-hidden className="flex justify-between text-caption text-muted-foreground">
        <span>{nameOf("01")}</span>
        <span>{nameOf("12")}</span>
      </span>
    </div>
  );
}

function Choices({
  level,
  service,
  name,
  onChoose,
}: {
  readonly level: ServiceLevel;
  readonly service: Service;
  readonly name: string;
  readonly onChoose: (change: ServiceChange, said: string) => void;
}) {
  const t = useT();
  const { moved, pinned } = service;
  return (
    <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
      <legend className="sr-only">{t("services.choice.legend")}</legend>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="secondary">
            {t(`services.level.${level}`)}
            <Icon name="down" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup
            value={moved ? level : AUTOMATIC}
            onValueChange={(value) => {
              const to = SERVICE_LEVELS.find((each) => each === value) ?? null;
              onChoose(
                { level: to },
                to === null
                  ? t("services.choice.automaticDone")
                  : t("services.choice.moved", { group: t(`services.level.${to}`) }),
              );
            }}
          >
            {SERVICE_LEVELS.map((each) => (
              <DropdownMenuRadioItem key={each} value={each}>
                {t(`services.level.${each}`)}
              </DropdownMenuRadioItem>
            ))}
            <DropdownMenuRadioItem value={AUTOMATIC}>
              {t("services.choice.automatic")}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        size="sm"
        variant="secondary"
        aria-pressed={pinned}
        className="aria-pressed:border-pick aria-pressed:text-pick-ink"
        onClick={() =>
          onChoose(
            { pinned: !pinned },
            t(pinned ? "services.choice.unpinned" : "services.choice.pinned"),
          )
        }
      >
        {t("services.choice.pin")}
      </Button>
      <StatusMenu status={service.status} name={name} onChoose={onChoose} />
      <p className="m-0 w-full text-caption text-muted-foreground">{t("services.status.note")}</p>
    </fieldset>
  );
}

export function ServiceSheet({
  level,
  service,
  name,
  onClose,
  onChoose,
}: {
  readonly level: ServiceLevel;
  readonly service: Service;
  readonly name: string;
  readonly onClose: () => void;
  readonly onChoose: (change: ServiceChange, said: string) => void;
}) {
  const t = useT();
  const { list: accounts } = useSelectedAccounts();
  const account = accounts.find((each) => each.id === service.accountId);
  const named = name !== service.domain;
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent {...(!named && { "aria-describedby": undefined })}>
        <SheetHeader className={cn("flex-row gap-3", named ? "items-start" : "items-center")}>
          <Monogram issuer={name} />
          <div className="flex min-w-0 flex-col gap-1">
            <SheetTitle className="m-0 break-words">{name}</SheetTitle>
            {named && (
              <SheetDescription className="m-0 break-all">
                {t("services.sheet.written", { domain: service.domain })}
              </SheetDescription>
            )}
          </div>
        </SheetHeader>
        <Facts level={level} service={service} />
        <Months months={service.months} />
        <Choices level={level} service={service} name={name} onChoose={onChoose} />
        {account?.provider === "google" && (
          <Button
            variant="secondary"
            className="mt-auto shrink-0 self-start"
            onClick={() =>
              openGmailSearch({ account: account.displayName, domain: service.domain }, t)
            }
          >
            {t("section.panel.gmail")}
            <Icon name="ext" className="size-4" />
          </Button>
        )}
      </SheetContent>
    </Sheet>
  );
}
