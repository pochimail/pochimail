import { Icon } from "@pochimail/ui/components/icon";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type Connection = OutputOf<"connections.list">["connections"][number];
export type CompanyCounts = OutputOf<"connections.counts">["companies"][number];
type Kind = keyof OutputOf<"connections.list">["counts"];

const shelvesOf = (connections: readonly Connection[]) => {
  const shelves = new Map<string, Connection[]>();
  for (const connection of connections) {
    const shelf = shelves.get(connection.shelf);
    if (shelf === undefined) shelves.set(connection.shelf, [connection]);
    else shelf.push(connection);
  }
  return [...shelves];
};

function useShelfTitle(kind: Kind) {
  const t = useT();
  return (shelf: string) => {
    if (shelf === "closed") return t("connections.shelf.closed");
    if (shelf === "unread") return t("connections.shelf.unread");
    if (kind === "orders") return shelf;
    const quiet = shelf === "quiet" ? "quiet" : "recent";
    return t(`connections.shelf.${kind}.${quiet}`);
  };
}

function Matter({
  icon,
  children,
}: {
  readonly icon: "unsub" | "clip";
  readonly children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon name={icon} className="size-3.5 shrink-0 text-ink-2" />
      {children}
    </span>
  );
}

function CompanyName({
  domain,
  sender,
  closed,
  onOpen,
}: {
  readonly domain: string;
  readonly sender: string | undefined;
  readonly closed: boolean;
  readonly onOpen: (name: string) => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      title={sender}
      aria-label={sender === undefined ? domain : undefined}
      className={cn(
        "min-w-0 text-left text-body font-semibold",
        ROW_ACTION,
        closed && "font-medium text-muted-foreground",
      )}
      onClick={() => onOpen(sender ?? domain)}
    >
      <span className="block truncate">{sender ?? "\u00a0"}</span>
    </button>
  );
}

export function ConnectionList({
  kind,
  connections,
  companies,
  opened,
  onOpen,
}: {
  readonly kind: Kind;
  readonly connections: readonly Connection[];
  readonly companies: readonly CompanyCounts[];
  readonly opened: string | undefined;
  readonly onOpen: (connection: Connection, name: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const titleOf = useShelfTitle(kind);
  const sentBy = new Map(companies.map((each) => [each.domain, each]));
  const { nameOf, settled } = useSenderNames(connections.map(({ proof }) => proof));
  return shelvesOf(connections).map(([shelf, held]) => (
    <section key={shelf} className="flex min-w-0 flex-col gap-2">
      <SectionTitle className="m-0">{titleOf(shelf)}</SectionTitle>
      <ul className="m-0 flex list-none flex-col divide-y border-y p-0">
        {held.map((connection) => {
          const { domain, closed, mark, proof } = connection;
          const { newsletters = 0, documents = 0 } = sentBy.get(domain) ?? {};
          const sender = nameOf(proof.accountId, proof.messageId) ?? (settled ? domain : undefined);
          return (
            <li
              key={domain}
              className={cn(
                "relative grid min-h-14 grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-3.5 px-2 py-1.5 hover:bg-accent @tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_8.5rem_1rem]",
                opened === domain && "bg-accent",
              )}
            >
              <div className="flex min-w-0 flex-col">
                <CompanyName
                  domain={domain}
                  sender={sender}
                  closed={closed}
                  onOpen={(name) => onOpen(connection, name)}
                />
                <span className="text-caption text-muted-foreground">
                  {t(`connections.event.${proof.kind}`)}
                </span>
              </div>
              <span className="col-start-1 row-start-2 min-w-0 text-caption font-medium @tablet:col-start-2 @tablet:row-start-1">
                {newsletters > 0 ? (
                  <Matter icon="unsub">
                    {t("connections.row.newsletters", { count: newsletters })}
                  </Matter>
                ) : (
                  documents > 0 && (
                    <Matter icon="clip">
                      {t("connections.row.documents", { count: documents })}
                    </Matter>
                  )
                )}
                {mark !== null && <span className="block">{t(`connections.marked.${mark}`)}</span>}
              </span>
              <time
                dateTime={proof.receivedAt}
                className="col-start-2 row-start-1 text-caption text-muted-foreground tabular-nums @tablet:col-start-3"
              >
                {longMonthLabel(proof.receivedAt, locale)}
              </time>
              <Icon
                name="chev"
                className="col-start-3 row-start-1 size-4 text-ink-2 @tablet:col-start-4"
              />
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
