import { DOCUMENT_KINDS } from "@pochimail/documents/model/document-kind";
import { CONNECTION_KINDS } from "@pochimail/mailbox/policies/connections";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { type Command, Stop } from "./command.ts";
import {
  accountLabel,
  day,
  emails,
  everyPage,
  idsOf,
  lines,
  oneLine,
  readAccounts,
  senderNames,
} from "./reading.ts";

const scopeOf = async (client: RpcClient, flags: { account?: string | undefined; all: boolean }) =>
  flags.account === undefined
    ? {}
    : { accountId: (await readAccounts(client, flags))[0]?.id ?? "" };

const named = <T extends string>(what: string, all: readonly T[], name: string): T => {
  const found = all.find((each) => each === name);
  if (found === undefined) throw new Stop("usage", `No such ${what}. One of: ${all.join(", ")}`);
  return found;
};

const connections: Command = {
  params: "<kind> [search]",
  summary: `Companies you have ${CONNECTION_KINDS.join(", ")} with`,
  options: ["account"],
  run: async (client, [kind = "", search], _person, flags) => {
    const query = {
      ...(await scopeOf(client, flags)),
      kind: named("kind", CONNECTION_KINDS, kind),
      ...(search === undefined ? {} : { search }),
    };
    const data: OutputOf<"connections.list">["connections"] = [];
    let page: OutputOf<"connections.list">;
    do {
      // `closed` lists the closed companies along with the others.
      page = await client.call("connections.list", { ...query, closed: true, offset: data.length });
      data.push(...page.connections);
    } while (page.more && page.connections.length > 0);
    const rows = data.map((each) => {
      const state = [each.closed ? "closed" : undefined, each.mark ? `to ${each.mark}` : undefined]
        .filter((part) => part !== undefined)
        .join(", ");
      return `${each.domain}: ${each.proof.kind}, ${day(each.proof.receivedAt)}${state && ` (${state})`}`;
    });
    return { data, text: lines(rows, "No company.") };
  },
};

const connection: Command = {
  params: "<domain>",
  summary: "One company's history",
  options: ["account"],
  run: async (client, [domain = ""], _person, flags) => {
    const data = await client.call("connections.history", {
      ...(await scopeOf(client, flags)),
      domain,
    });
    const { summary } = data;
    const text = [
      `${emails(summary.emails)}, ${summary.opened} opened, ${summary.documents} documents, ${summary.unopenedNewsletters} newsletters never opened`,
      ...data.proofs.map((proof) => `  ${day(proof.receivedAt)}  ${proof.kind}`),
    ].join("\n");
    return { data, text };
  },
};

const documents: Command = {
  params: "[kind]",
  summary: "Documents by kind, or the files of one",
  options: ["account", "all"],
  run: async (client, [kind], _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const accountIds = idsOf(accounts);
    if (kind === undefined) {
      const data = {
        ...(await client.call("documents.kinds", { accountIds })),
        others: await client.call("documents.otherTypes", { accountIds }),
      };
      const rows = data.kinds.map((each) => {
        const folder = each.destination === null ? "" : ` → ${oneLine(each.destination.folder)}`;
        return `${each.kind}: ${each.count}, ${each.saved} saved${folder}`;
      });
      const others = Object.entries(data.others.counts).map(([type, count]) => `${type} ${count}`);
      return {
        data,
        text: lines(
          [...rows, `other files: ${others.join(", ")} (${data.others.hidden} hidden)`],
          "",
        ),
      };
    }
    const query = { accountIds, kind: named("kind", DOCUMENT_KINDS, kind) };
    const data: OutputOf<"documents.files">["files"] = [];
    let offset: number | null = 0;
    do {
      const page: OutputOf<"documents.files"> = await client.call("documents.files", {
        ...query,
        offset,
      });
      data.push(...page.files);
      offset = page.nextOffset;
    } while (flags.all && offset !== null);
    const rows = data.map((file) => {
      const saved = file.path === null ? "not saved" : oneLine(file.path);
      return `${day(file.receivedAt)}  ${file.domain ?? "unknown sender"}: ${saved}${accountLabel(accounts, file.accountId)}\n            id ${file.id}`;
    });
    const more = offset === null ? [] : ["There is more: add --all."];
    return { data, text: lines([...rows, ...more], "No document.") };
  },
};

/** Activity's rows as `activity` numbers them, newest first. */
const entries = async (client: RpcClient, accountIds: string[], all: boolean) => {
  const pages = await everyPage(
    (cursor) =>
      client.call("activity.list", {
        accountIds,
        ...(cursor === undefined ? {} : { cursor }),
      }),
    all,
  );
  return {
    entries: pages.flatMap((page) => page.entries),
    counts: pages[0]?.counts,
    more: Boolean(pages.at(-1)?.nextCursor),
  };
};

const activity: Command = {
  summary: "What was done, newest first",
  options: ["account", "all"],
  run: async (client, _args, _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const data = await entries(client, idsOf(accounts), flags.all);
    const rows = data.entries.map((entry, index) => {
      const from = entry.senders.first.map((each) => each.domain ?? "unknown sender").join(", ");
      const auto = entry.automatic ? ", automatic" : "";
      return `${index + 1}. ${day(entry.at)}  ${entry.kind} ${emails(entry.messageCount)} from ${from}: ${entry.outcome}${auto}, undo ${entry.undo}`;
    });
    const more = data.more ? ["There is more: add --all."] : [];
    return { data, text: lines([...rows, ...more], "Nothing done yet.") };
  },
};

const show: Command = {
  params: "<number>",
  summary: "The senders behind one line of activity",
  options: ["account"],
  run: async (client, [number = ""], _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const accountIds = idsOf(accounts);
    const entry = (await entries(client, accountIds, true)).entries[Number(number) - 1];
    if (entry === undefined) throw new Stop("usage", "No such line. See: pochi activity");
    const of = entry.batchId ? { batchId: entry.batchId } : { actionId: entry.actionId };
    const pages = await everyPage((cursor) =>
      client.call("activity.detail", {
        ...of,
        accountIds,
        ...(cursor === undefined ? {} : { cursor }),
      }),
    );
    const data = pages.flatMap((page) => page.senders);
    const name = await senderNames(client, data);
    const rows = data.map(
      (row) =>
        `${name(row)}: ${emails(row.emails)}, ${row.undone} undone${row.unsubscribed ? ", unsubscribed" : ""}${accountLabel(accounts, row.accountId)}`,
    );
    return { data, text: lines(rows, "No sender.") };
  },
};

const following: Command = {
  summary: "Senders Pochi handles for you",
  options: ["account"],
  run: async (client, _args, _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const data = await client.call("cleanup.followedSenders", { accountIds: idsOf(accounts) });
    const reason = {
      stillWrites: "still writes",
      noUnsubscribe: "cannot be unsubscribed",
      failed: "unsubscribe failed",
    };
    const rows = data.senders.map(
      (row) => `${row.domain}: ${reason[row.reason]}${accountLabel(accounts, row.accountId)}`,
    );
    return { data, text: lines(rows, "None.") };
  },
};

export const RECORD_COMMANDS: readonly (readonly [string, Command])[] = [
  ["connections", connections],
  ["connection", connection],
  ["documents", documents],
  ["activity", activity],
  ["activity show", show],
  ["following", following],
];
