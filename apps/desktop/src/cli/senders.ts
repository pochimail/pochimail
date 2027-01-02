import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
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
  size,
} from "./reading.ts";

type Row = OutputOf<"review.senders">["items"][number];

const emailTypeNamed = (name: string): EmailType => {
  const type = EMAIL_TYPES.find((each) => each === name);
  if (type === undefined)
    throw new Stop("usage", `No such type. One of: ${EMAIL_TYPES.join(", ")}`);
  return type;
};

const senderRows = async (
  client: RpcClient,
  query: { accountIds: string[]; type: EmailType; domain?: string },
  all: boolean,
) => {
  const pages = await everyPage(
    (cursor) =>
      client.call("review.senders", { ...query, ...(cursor === undefined ? {} : { cursor }) }),
    all,
  );
  return { total: pages[0]?.total ?? 0, items: pages.flatMap((page) => page.items) };
};

const marks = (row: Row): string =>
  [
    row.confidence === "call" ? "your call" : row.confidence,
    row.suspicious ? "suspicious" : undefined,
    row.canUnsubscribe ? "can unsubscribe" : undefined,
  ]
    .filter((each) => each !== undefined)
    .join(", ");

const figures = (row: Row): string => {
  const bytes = row.sizeBytes === null ? "" : `, ${size(row.sizeBytes)}`;
  return `${emails(row.emails)}${bytes}, ${day(row.firstAt)} to ${day(row.lastAt)} (${marks(row)})`;
};

const senders: Command = {
  params: "<type>",
  summary: "Who sends one type of email",
  options: ["account", "all"],
  run: async (client, [type = ""], _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const query = { accountIds: idsOf(accounts), type: emailTypeNamed(type) };
    const data = await senderRows(client, query, flags.all);
    const name = await senderNames(client, data.items);
    const rows = data.items.map(
      (row) => `${name(row)}: ${figures(row)}${accountLabel(accounts, row.accountId)}`,
    );
    const more = data.total > rows.length ? [`${data.total} in all: add --all.`] : [];
    return { data, text: lines([...rows, ...more], "Nobody.") };
  },
};

const sender: Command = {
  params: "<domain>",
  summary: "One company's senders, type by type",
  options: ["account"],
  run: async (client, [domain = ""], _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const data: (Row & { type: EmailType; weeks: number[] })[] = [];
    for (const type of EMAIL_TYPES) {
      const query = { accountIds: idsOf(accounts), type, domain };
      for (const row of (await senderRows(client, query, true)).items) {
        const { accountId, senderKey } = row;
        const volume = await client.call("review.senderVolume", { accountId, type, senderKey });
        data.push({ ...row, type, weeks: volume.weeks });
      }
    }
    const name = await senderNames(client, data);
    const rows = data.flatMap((row) => [
      `${name(row)} · ${row.type}${accountLabel(accounts, row.accountId)}`,
      `  ${figures(row)}`,
      `  per week, oldest first: ${row.weeks.join(" ")}`,
    ]);
    return { data, text: lines(rows, "Nothing from this domain.") };
  },
};

const mail: Command = {
  params: "<domain>",
  summary: "A company's emails, subjects read as you ask",
  options: ["account", "all"],
  run: async (client, [domain = ""], _person, flags) => {
    const accounts = await readAccounts(client, flags);
    const pages = await everyPage(
      (cursor) =>
        client.call("mail.fromSender", {
          accountIds: idsOf(accounts),
          domain,
          ...(cursor === undefined ? {} : { cursor }),
        }),
      flags.all,
    );
    const data = pages.flatMap((page) => page.emails);
    // Numbered as `pochi accounts` does, whichever accounts were read.
    const every = idsOf(await client.call("accounts.list"));
    const rows = data.map(
      (each) =>
        `${day(each.receivedAt)}  ${oneLine(each.subject)}${accountLabel(accounts, each.accountId)}\n            pochi open ${every.indexOf(each.accountId) + 1} ${each.messageId}`,
    );
    const more = pages.at(-1)?.nextCursor ? ["There is more: add --all."] : [];
    return { data, text: lines([...rows, ...more], "No email.") };
  },
};

const open: Command = {
  params: "<account> <email>",
  summary: "Open one email in its mail app or on the web",
  run: async (client, [account = "", messageId = ""]) => {
    const [found] = await readAccounts(client, { account, all: false });
    const data = await client.call("accounts.openEmail", {
      accountId: found?.id ?? "",
      messageId,
    });
    if (!data.opened) throw new Stop("failed", "The email could not be opened.");
    return { data, text: "Opened." };
  },
};

export const SENDER_COMMANDS: readonly (readonly [string, Command])[] = [
  ["senders", senders],
  ["sender", sender],
  ["mail", mail],
  ["open", open],
];
