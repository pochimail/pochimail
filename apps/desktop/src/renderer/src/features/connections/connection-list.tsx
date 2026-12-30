import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type Connection = OutputOf<"connections.list">["connections"][number];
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
    if (kind === "orders") return shelf;
    const quiet = shelf === "quiet" ? "quiet" : "recent";
    return t(`connections.shelf.${kind}.${quiet}`);
  };
}

export function ConnectionList({
  kind,
  connections,
  onOpen,
}: {
  readonly kind: Kind;
  readonly connections: readonly Connection[];
  readonly onOpen: (connection: Connection, name: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const titleOf = useShelfTitle(kind);
  const { nameOf, settled } = useSenderNames(connections.map(({ proof }) => proof));
  return shelvesOf(connections).map(([shelf, held]) => (
    <section key={shelf} className="flex min-w-0 flex-col gap-2">
      <SectionTitle className="m-0">{titleOf(shelf)}</SectionTitle>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2.5 rounded-xs border-b-6 border-ink-4 px-2.5 py-0">
        {held.map((connection) => {
          const { domain, closed, mark, proof } = connection;
          const name = nameOf(proof.accountId, proof.messageId) ?? (settled ? domain : "\u00a0");
          const date = longMonthLabel(proof.receivedAt, locale);
          const line =
            proof.kind === "plan-started"
              ? t("connections.started", { date })
              : t("connections.proof", { event: t(`connections.event.${proof.kind}`), date });
          return (
            <li
              key={domain}
              className="relative flex min-h-18 min-w-0 flex-col rounded-t-xl border border-b-0 bg-card px-3.5 py-3 shadow-(--lift) hover:bg-accent"
            >
              <button
                type="button"
                aria-haspopup="dialog"
                title={name}
                className={cn(
                  "min-w-0 text-left text-body font-semibold",
                  ROW_ACTION,
                  closed && "font-medium text-muted-foreground",
                )}
                onClick={() => onOpen(connection, name)}
              >
                <span className="block truncate">{name}</span>
              </button>
              <span title={line} className="text-caption text-muted-foreground">
                {line}
              </span>
              {mark !== null && (
                <span className="mt-1 text-caption font-medium">
                  {t(`connections.marked.${mark}`)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
