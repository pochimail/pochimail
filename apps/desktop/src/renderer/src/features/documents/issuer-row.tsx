import { Button } from "@pochimail/ui/components/button";
import { Monogram } from "@pochimail/ui/components/monogram";
import { MonthStrip, MonthStripMark } from "@pochimail/ui/components/month-strip";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ChevronRightIcon } from "lucide-react";
import { useId } from "react";
import { markText } from "./documents-copy.ts";
import { type IssuerRow as Issuer, monthsOf } from "./documents-view.ts";

export const ISSUER_COLUMNS =
  "grid-cols-[2rem_minmax(10rem,1fr)_minmax(0,18.5rem)_6rem_1rem] @max-compact:grid-cols-[2rem_minmax(0,1fr)_auto_1rem]";

export const MONTH_COLUMNS = "gap-0.75 @max-compact:hidden";

export function IssuerRow({
  issuer,
  name,
  year,
  mailbox,
  selected,
  reading,
  gone,
  saving,
  onSelect,
  onSave,
  t,
}: {
  readonly issuer: Issuer;
  readonly name: string;
  readonly year: string;
  readonly mailbox: string;
  readonly selected: boolean;
  readonly reading: boolean;
  readonly gone: boolean;
  readonly saving: boolean;
  readonly onSelect: () => void;
  readonly onSave: () => void;
  readonly t: T;
}) {
  const locale = useLocale();
  const months = monthsOf(issuer.months);
  const missing = issuer.count - issuer.saved;
  const id = useId();
  return (
    <li
      className={`relative -mx-2.5 grid items-center gap-x-3.5 rounded-xl p-2.5 transition-colors hover:bg-muted has-[[aria-pressed=true]]:bg-muted motion-reduce:transition-none ${ISSUER_COLUMNS}`}
    >
      <Monogram issuer={name} />
      <button
        id={id}
        type="button"
        aria-pressed={selected}
        aria-label={t("documents.issuer.pick", { issuer: name })}
        onClick={onSelect}
        className="flex min-w-0 flex-col gap-0.5 text-left outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        <span className="truncate text-body font-medium" title={name}>
          {name}
        </span>
        <span className="text-ui text-muted-foreground">
          {t("documents.issuer.meta", { count: issuer.count })}
          {missing > 0 && ` · ${t("documents.issuer.onlyIn", { count: missing, mailbox })}`}
        </span>
      </button>
      <label htmlFor={id} className="relative cursor-pointer @max-compact:hidden">
        <MonthStrip
          role="group"
          className={MONTH_COLUMNS}
          aria-label={t("documents.months.header", { year })}
        >
          {months.map((month) => {
            const text = markText(t, locale, year, mailbox, month);
            return (
              <MonthStripMark
                key={month.month}
                state={month.state}
                aria-label={text}
                title={text}
              />
            );
          })}
        </MonthStrip>
      </label>
      <IssuerAction
        missing={missing}
        name={name}
        reading={reading}
        gone={gone}
        saving={saving}
        onSave={onSave}
        t={t}
      />
      <ChevronRightIcon aria-hidden="true" className="size-4 text-ink-3" />
    </li>
  );
}

function IssuerAction({
  missing,
  name,
  reading,
  gone,
  saving,
  onSave,
  t,
}: {
  readonly missing: number;
  readonly name: string;
  readonly reading: boolean;
  readonly gone: boolean;
  readonly saving: boolean;
  readonly onSave: () => void;
  readonly t: T;
}) {
  if (reading)
    return (
      <Button variant="secondary" size="sm" className="relative justify-self-end" disabled>
        {t("documents.issuer.wait")}
      </Button>
    );
  if (missing > 0 && gone)
    return (
      <Button variant="secondary" size="sm" className="relative justify-self-end" disabled>
        {t("documents.issuer.waiting", { count: missing })}
      </Button>
    );
  if (missing === 0)
    return (
      <span className="justify-self-end text-ui text-muted-foreground">
        {t("documents.issuer.allSaved")}
      </span>
    );
  return (
    <Button
      variant="secondary"
      size="sm"
      className="relative justify-self-end"
      disabled={saving}
      aria-label={t("documents.issuer.save.for", { count: missing, issuer: name })}
      onClick={onSave}
    >
      {t("documents.issuer.save", { count: missing })}
    </Button>
  );
}
