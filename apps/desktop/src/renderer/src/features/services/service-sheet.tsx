import type { ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import { BarChart } from "@pochimail/ui/components/bar-chart";
import { Button } from "@pochimail/ui/components/button";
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
import { monthLabel } from "#renderer/lib/month-label.ts";
import { openGmailSearch } from "#renderer/lib/open-gmail-search.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type Service = OutputOf<"services.list">["services"][number];

const DOCUMENTS = ["payslip", "id", "contract", "invoice", "ticket"] as const;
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
    ["why", t(`services.why.${level}`)],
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

export function ServiceSheet({
  level,
  service,
  name,
  onClose,
}: {
  readonly level: ServiceLevel;
  readonly service: Service;
  readonly name: string;
  readonly onClose: () => void;
}) {
  const t = useT();
  const { list: accounts } = useSelectedAccounts();
  const account = accounts.find((each) => each.id === service.accountId);
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="flex-row items-start gap-3">
          <Monogram issuer={name} />
          <div className="flex min-w-0 flex-col gap-1">
            <SheetTitle className="m-0 break-words">{name}</SheetTitle>
            <SheetDescription className="m-0 break-all">
              {t("services.sheet.written", { domain: service.domain })}
            </SheetDescription>
          </div>
        </SheetHeader>
        <Facts level={level} service={service} />
        <Months months={service.months} />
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
