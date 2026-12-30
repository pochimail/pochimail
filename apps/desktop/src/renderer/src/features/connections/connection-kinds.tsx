import { CONNECTION_KINDS, type ConnectionKind } from "@pochimail/mailbox/policies/connections";
import { Tabs, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ObjectIcon, type ObjectName } from "@pochimail/ui/illustrations/object-icon";
import type { ComponentProps } from "react";

const OBJECTS = {
  accounts: "key",
  subscriptions: "calendar",
  orders: "parcel",
} as const satisfies Record<ConnectionKind, ObjectName>;

type ConnectionKindsProps = Omit<ComponentProps<typeof Tabs>, "value" | "onValueChange"> & {
  readonly shown: ConnectionKind;
  readonly counts: Readonly<Record<ConnectionKind, number>> | undefined;
  readonly onShow: (kind: ConnectionKind) => void;
};

export function ConnectionKinds({
  shown,
  counts,
  onShow,
  children,
  ...props
}: ConnectionKindsProps) {
  const t = useT();
  const locale = useLocale();
  return (
    <Tabs
      value={shown}
      onValueChange={(value) => {
        const next = CONNECTION_KINDS.find((kind) => kind === value);
        if (next !== undefined) onShow(next);
      }}
      {...props}
    >
      <TabsList
        aria-label={t("connections.kind.label")}
        className="grid w-full grid-cols-3 items-stretch gap-2 rounded-none bg-transparent p-0"
      >
        {CONNECTION_KINDS.map((kind) => (
          <TabsTrigger
            key={kind}
            value={kind}
            title={t(`connections.tip.${kind}`)}
            data-u="linked"
            className="min-w-0 flex-col justify-start gap-0.5 rounded-2xl border-2 bg-(--u-wall) px-1 pt-2.5 pb-2 text-center text-ui font-medium whitespace-normal text-foreground data-[state=active]:border-foreground data-[state=active]:bg-(--u-wall)"
          >
            <ObjectIcon name={OBJECTS[kind]} className="h-15 w-full @max-tablet:h-11" />
            <span className="wrap-anywhere">{t(`connections.kind.${kind}`)}</span>{" "}
            <span className="mt-auto font-display text-title-sm tabular-nums">
              {counts?.[kind].toLocaleString(locale) ?? ""}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
