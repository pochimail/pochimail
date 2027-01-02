import type { EmailType } from "@pochimail/classification/model/email-type";
import { CLEANUP_TYPES, type CleanupType, moveOf, possible } from "#shared/cleanup-moves.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import { planRunner, type SectionRow } from "#shared/plan-runner.ts";
import {
  type Command,
  confirm,
  confirmTyped,
  type Person,
  type Report,
  Stop,
  yes,
} from "./command.ts";
import {
  accountLabel,
  emails,
  idsOf,
  lines,
  oneLine,
  readAccounts,
  senderNames,
} from "./reading.ts";
import { domainRows } from "./sender-rows.ts";

type Accounts = Awaited<ReturnType<typeof readAccounts>>;
type Act = "archive" | "trash" | "unsubscribe";
type Runner = ReturnType<typeof planRunner>;
type Name = (row: SectionRow) => string;

const cleanupTypeNamed = (name: string): CleanupType => {
  const type = CLEANUP_TYPES.find((each) => each === name);
  if (type === undefined)
    throw new Stop("usage", `Clean up moves one of: ${CLEANUP_TYPES.join(", ")}`);
  return type;
};

const senderCount = (count: number): string => `${count} ${count === 1 ? "sender" : "senders"}`;

const outcome = ({ tally }: Runner, act: Act, name: Name): Report => {
  const { moved, waiting, unsubscribed, notUnsubscribed, left, batchIds } = tally;
  const said = [
    unsubscribed > 0 ? `Unsubscribed from ${senderCount(unsubscribed)}.` : undefined,
    notUnsubscribed.length > 0
      ? `Not unsubscribed: ${notUnsubscribed.map(name).join(", ")}.`
      : undefined,
    `${act === "trash" ? "Moved to Trash" : "Archived"}: ${emails(moved)}.`,
    waiting > 0 ? `${emails(waiting)} waiting for the connection.` : undefined,
    left > 0 ? `${emails(left)} left where they were (protected, or the move failed).` : undefined,
    batchIds.length > 0 ? "To undo the move: pochi activity, then pochi undo <number>" : undefined,
  ];
  return {
    data: {
      moved,
      waiting,
      unsubscribed,
      notUnsubscribed: notUnsubscribed.map(({ accountId, domain }) => ({ accountId, domain })),
      left,
      batchIds,
    },
    text: lines(
      said.filter((each) => each !== undefined),
      "",
    ),
    failed: notUnsubscribed.length > 0,
  };
};

/** Runs the move, and says what was done even when it stops half way. */
const run = async (
  client: RpcClient,
  type: CleanupType,
  act: Act,
  name: Name,
  steps: (runner: Runner) => Promise<void>,
): Promise<Report> => {
  const runner = planRunner(client, type, () => undefined);
  try {
    await steps(runner);
  } catch {
    throw new Stop("failed", `The move stopped.\n${outcome(runner, act, name).text}`);
  }
  return outcome(runner, act, name);
};

/** One type's whole move, over the senders Pochimail is sure of: what Clean up's button does. */
const moveAll = async (
  client: RpcClient,
  accountIds: string[],
  type: CleanupType,
  act: Act,
  person: Person,
): Promise<Report> => {
  const move = moveOf(type, await client.call("review.section", { accountIds, type }));
  if (act !== move.act)
    throw new Stop(
      "usage",
      `Without a domain, ${type} is moved with: pochi ${move.act} ${type}. Or name a domain.`,
    );
  if (move.emails === 0 && (act !== "unsubscribe" || move.unsubscribable === 0))
    return { data: { moved: 0 }, text: "Nothing to move." };
  if (act === "unsubscribe")
    await confirmTyped(
      person,
      `Unsubscribe from ${senderCount(move.unsubscribable)} (cannot be undone) and archive ${emails(move.emails)}.`,
      "unsubscribe",
    );
  else
    await confirm(
      person,
      `${act === "trash" ? "Move to Trash" : "Archive"} ${emails(move.emails)} from ${senderCount(move.senders)}?`,
    );
  return run(
    client,
    type,
    act,
    (row) => oneLine(row.domain ?? "unknown sender"),
    async (runner) => {
      for (const accountId of accountIds) await runner.bulk(accountId, act, []);
    },
  );
};

const emailsOf = (row: SectionRow, act: Act): number => {
  if (row.confidence !== "protected")
    return act === "trash" ? row.actionableEmails : row.archivableEmails;
  return act === "trash" ? row.emails : row.archivableEmails;
};

const moveDomain = async (
  client: RpcClient,
  accounts: Accounts,
  rows: readonly SectionRow[],
  type: CleanupType,
  act: Act,
  person: Person,
  includeProtected: boolean,
): Promise<Report> => {
  const names = await senderNames(client, rows);
  // A kept sender is left alone until the person stops keeping it.
  const able = rows.filter((row) => !row.kept && possible(row, act) === act);
  const guarded = able.filter((row) => row.confidence === "protected");
  const picked = includeProtected ? able : able.filter((row) => !guarded.includes(row));
  if (picked.length === 0) {
    const why = guarded.length > 0 ? " Protected email: add --include-protected." : "";
    return { data: { moved: 0 }, text: `Nothing to ${act} here.${why}` };
  }
  const total = (some: readonly SectionRow[]) =>
    some.reduce((sum, row) => sum + emailsOf(row, act), 0);
  const line = (row: SectionRow) =>
    `  ${names(row)}: ${emails(emailsOf(row, act))}${accountLabel(accounts, row.accountId)}`;
  const list = picked.map(line).join("\n");
  if (includeProtected && guarded.length > 0)
    await confirmTyped(
      person,
      `${list}\n${emails(total(guarded))} of these are protected (they look like they matter).`,
      String(total(guarded)),
    );
  if (act === "unsubscribe")
    await confirmTyped(
      person,
      `${list}\nUnsubscribe (cannot be undone) and archive ${emails(total(picked))}.`,
      "unsubscribe",
    );
  else
    await confirm(
      person,
      `${list}\n${act === "trash" ? "Move to Trash" : "Archive"} ${emails(total(picked))}?`,
    );
  return run(client, type, act, names, async (runner) => {
    for (const row of picked) await runner.single(row, act);
  });
};

const move = (act: Act, summary: string): Command => ({
  params: "<type> [domain]",
  summary,
  options: ["account", "include-protected"],
  run: async (client, [typed = "", domain], person, flags) => {
    const type = cleanupTypeNamed(typed);
    const accounts = await readAccounts(client, flags);
    const accountIds = idsOf(accounts);
    if (domain === undefined) {
      if (flags.includeProtected) throw new Stop("usage", "--include-protected needs a domain");
      return moveAll(client, accountIds, type, act, person);
    }
    const rows = await domainRows(client, accountIds, type, domain);
    return moveDomain(client, accounts, rows, type, act, person, flags.includeProtected === true);
  },
});

const allowFolders = async (
  client: RpcClient,
  person: Person,
  accountId: string,
): Promise<boolean> => {
  const allowed = await yes(person, "This label needs a folder in your mailbox. Create it?");
  await client.call("settings.update", { labelFolders: { [accountId]: allowed } });
  return allowed;
};

const labelAccount = async (
  client: RpcClient,
  person: Person,
  input: { accountId: string; label: string; batchId: string; messageIds: string[] },
) => {
  const apply = () =>
    client.call("cleanup.apply", { ...input, kind: "label" as const, confirmed: true });
  const answer = await apply();
  if (answer.folders !== "ask") return answer;
  return (await allowFolders(client, person, input.accountId)) ? apply() : answer;
};

const label: Command = {
  params: "<type> <domain> <topic>",
  summary: "Label a company's email with a topic",
  options: ["account"],
  run: async (client, [typed = "", domain = "", topic = ""], person, flags) => {
    const type: EmailType = cleanupTypeNamed(typed);
    const accountIds = idsOf(await readAccounts(client, flags));
    const topics = await client.call("mailbox.topics", { accountIds });
    const name = topics.find((each) => each.name.toLowerCase() === topic.toLowerCase())?.name;
    if (name === undefined) throw new Stop("usage", "No such topic. See: pochi topics");
    const rows = await domainRows(client, accountIds, type, domain);
    const total = rows.reduce((sum, row) => sum + row.emails, 0);
    if (total === 0) return { data: { labelled: 0 }, text: "Nothing to label." };
    await confirm(person, `Label ${emails(total)} from ${oneLine(domain)} ${oneLine(name)}?`);
    const batchId = `batch_${crypto.randomUUID()}`;
    const data = { labelled: 0, waiting: 0, left: 0, off: false };
    for (const accountId of new Set(rows.map((row) => row.accountId))) {
      const senderKeys = rows.filter((row) => row.accountId === accountId).map((r) => r.senderKey);
      const { messageIds } = await client.call("review.senderMessages", {
        accountId,
        type,
        senderKeys,
      });
      if (messageIds.length === 0) continue;
      const answer = await labelAccount(client, person, {
        accountId,
        label: name,
        batchId,
        messageIds,
      });
      data.labelled += answer.applied;
      data.waiting += answer.queued;
      data.left += answer.refused + answer.failed;
      data.off ||= answer.folders !== undefined;
    }
    const said = [
      `Labelled: ${emails(data.labelled)}.`,
      data.waiting > 0 ? `${emails(data.waiting)} waiting for the connection.` : undefined,
      data.left > 0 ? `${emails(data.left)} left (protected, or the label failed).` : undefined,
      data.off ? "Folders are not allowed for an account, so it was not labelled." : undefined,
      data.labelled > 0 ? "To undo: pochi activity, then pochi undo <number>" : undefined,
    ].filter((each) => each !== undefined);
    return { data, text: said.join("\n") };
  },
};

export const MOVE_COMMANDS: readonly (readonly [string, Command])[] = [
  ["archive", move("archive", "Archive a type of email, or one company's")],
  ["trash", move("trash", "Move a type of email, or one company's, to Trash")],
  ["unsubscribe", move("unsubscribe", "Unsubscribe and archive (cannot be undone)")],
  ["label", label],
];
