import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { Command, Flags } from "./command.ts";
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
  size,
} from "./reading.ts";

const oneAccount = async (client: RpcClient, flags: Flags) => {
  const accounts = await readAccounts(client, flags);
  return flags.account === undefined ? {} : { accountId: accounts[0]?.id };
};

const overview: Command = {
  summary: "What Pochimail found",
  options: ["account"],
  run: async (client, _args, _person, flags) => {
    const scope = await oneAccount(client, flags);
    const data = {
      ...(await client.call("overview.get", scope)),
      week: await client.call("overview.week", scope),
      mailbox: await client.call("overview.mailbox", scope),
      ask: await client.call("overview.ask", scope),
    };
    const { week, figures, ask } = data;
    const text = [
      `${emails(data.scanned)} read, ${data.toReview} to review`,
      `Waiting on you: ${data.waiting} (oldest ${data.oldestWaitingDays} days) · deadlines: ${data.deadlines} · important: ${data.important}`,
      `This week: ${week.received} received, ${week.archived} archived (${week.autoArchived} automatically), ${week.trashed} trashed, ${week.unsubscribed} unsubscribed`,
      `So far: ${figures.archived} archived, ${figures.unsubscribed} unsubscribed, ${figures.savedCount} documents saved (${size(figures.savedSize)})`,
      `Mailbox: ${size(figures.mailboxSize)}`,
      ...data.mailbox.types.map(
        (each) => `  ${each.type}: ${emails(each.emails)}, ${each.handled} handled`,
      ),
      ...(ask === null ? [] : [`Pochi asks about ${ask.domain} (${emails(ask.emails)}).`]),
    ].join("\n");
    return { data, text };
  },
};

type Waiting = {
  accountId: string;
  messageId: string;
  domain: string | null;
  emails: number;
  firstAt: string;
};

/** One row per sender of an account, across the types of email. */
const sendersBehind = async (
  client: RpcClient,
  accountIds: readonly string[],
  review: "waiting" | "deadlines" | "important",
) => {
  const bySender = new Map<string, Waiting>();
  for (const accountId of accountIds)
    for (const type of EMAIL_TYPES) {
      const pages = await everyPage((cursor) =>
        client.call("review.senders", {
          accountIds: [accountId],
          type,
          review,
          sort: "oldest",
          ...(cursor === undefined ? {} : { cursor }),
        }),
      );
      for (const item of pages.flatMap((page) => page.items)) {
        const key = `${accountId}|${item.senderKey}`;
        const seen = bySender.get(key);
        const { messageId, domain, firstAt } = item;
        bySender.set(key, {
          accountId,
          messageId,
          domain,
          emails: item.emails + (seen?.emails ?? 0),
          firstAt: seen && seen.firstAt < firstAt ? seen.firstAt : firstAt,
        });
      }
    }
  return bySender;
};

/** The people behind one of Overview's three counts, oldest first. */
const attention = (review: "waiting" | "deadlines" | "important", summary: string): Command => ({
  summary,
  options: ["account"],
  run: async (client, _args, _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const bySender = await sendersBehind(client, idsOf(accounts), review);
    const data = [...bySender.values()].sort((a, b) => a.firstAt.localeCompare(b.firstAt));
    const name = await senderNames(client, data);
    const rows = data.map(
      (row) =>
        `${day(row.firstAt)}  ${name(row)}: ${emails(row.emails)}${accountLabel(accounts, row.accountId)}`,
    );
    return { data, text: lines(rows, "Nobody.") };
  },
});

const counts: Command = {
  summary: "Emails of each type",
  options: ["account"],
  run: async (client, _args, _person, flags) => {
    const accountIds = idsOf(await readAccounts(client, flags));
    const data = {
      types: await client.call("mailbox.types", { accountIds }),
      unsorted: await client.call("mailbox.unclassified", { accountIds }),
    };
    const rows = EMAIL_TYPES.map((type) => `${type}: ${emails(data.types[type] ?? 0)}`);
    return { data, text: [...rows, `not sorted yet: ${emails(data.unsorted)}`].join("\n") };
  },
};

const topics: Command = {
  summary: "What the mail is about",
  options: ["account"],
  run: async (client, _args, _person, flags) => {
    const accountIds = idsOf(await readAccounts(client, flags));
    const data = await client.call("mailbox.topics", { accountIds });
    const rows = data.map((topic) => `${oneLine(topic.name)}: ${emails(topic.count)}`);
    return { data, text: lines(rows, "No topic yet.") };
  },
};

export const OVERVIEW_COMMANDS: readonly (readonly [string, Command])[] = [
  ["overview", overview],
  ["waiting", attention("waiting", "Who waits on you")],
  ["deadlines", attention("deadlines", "Who has a deadline")],
  ["important", attention("important", "Important senders")],
  ["counts", counts],
  ["topics", topics],
];
