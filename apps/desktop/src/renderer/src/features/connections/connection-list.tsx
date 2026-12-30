import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import {
  ConnectionCard,
  ConnectionCardLine,
  ConnectionCardMark,
  ConnectionCardName,
} from "./connection-card.tsx";
import { Shelf, ShelfLedge } from "./shelf.tsx";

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
    <Shelf key={shelf}>
      <SectionTitle className="m-0">{titleOf(shelf)}</SectionTitle>
      <ShelfLedge>
        {held.map((connection) => {
          const { domain, closed, mark, proof } = connection;
          const name = nameOf(proof.accountId, proof.messageId) ?? (settled ? domain : "\u00a0");
          const date = longMonthLabel(proof.receivedAt, locale);
          const line =
            proof.kind === "plan-started"
              ? t("connections.started", { date })
              : t("connections.proof", { event: t(`connections.event.${proof.kind}`), date });
          return (
            <ConnectionCard key={domain}>
              <ConnectionCardName
                title={name}
                {...(closed && { className: "font-medium text-muted-foreground" })}
                onClick={() => onOpen(connection, name)}
              >
                {name}
              </ConnectionCardName>
              <ConnectionCardLine title={line}>{line}</ConnectionCardLine>
              {mark !== null && (
                <ConnectionCardMark>{t(`connections.marked.${mark}`)}</ConnectionCardMark>
              )}
            </ConnectionCard>
          );
        })}
      </ShelfLedge>
    </Shelf>
  ));
}
