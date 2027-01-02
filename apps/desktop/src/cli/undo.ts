import type { RpcClient } from "#shared/ipc/client.ts";
import { activityDetailPage, activityTarget, senderKeyOf, undoEntry } from "#shared/undo-entry.ts";
import { type Command, confirm, type Person, Stop } from "./command.ts";
import { emails, idsOf, oneLine, readAccounts } from "./reading.ts";
import { activityEntries } from "./records.ts";

type Entry = Awaited<ReturnType<typeof activityEntries>>["entries"][number];

/** The senders to leave alone so that only the domain's are undone. */
const allBut = async (
  client: RpcClient,
  entry: Entry,
  account: string | undefined,
  domain: string,
): Promise<Set<string>> => {
  const skipped = new Set<string>();
  let picked = 0;
  let cursor: string | undefined;
  do {
    const page = await activityDetailPage(client, activityTarget(entry), account, cursor);
    for (const sender of page.senders)
      if (sender.domain?.toLowerCase() !== domain.toLowerCase()) skipped.add(senderKeyOf(sender));
      else if (sender.undo === "available") picked += 1;
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);
  if (picked === 0) throw new Stop("usage", "Nothing to undo from this domain in that line.");
  return skipped;
};

const cancel = async (client: RpcClient, person: Person, entry: Entry, what: string) => {
  await confirm(person, `Cancel the waiting ${what}?`);
  const data = await client.call("cleanup.cancel", activityTarget(entry));
  const late = data.kept > 0 ? ` ${data.kept} had already left and stay.` : "";
  return { data, text: `Cancelled.${late}`, failed: data.kept > 0 };
};

const undo: Command = {
  params: "<number> [domain]",
  summary: "Undo a line of activity, or one company in it",
  options: ["account"],
  run: async (client, [number = "", domain], person, flags) => {
    const accounts = await readAccounts(client, flags);
    const { entries } = await activityEntries(client, idsOf(accounts), true);
    const entry = entries[Number(number) - 1];
    if (entry === undefined) throw new Stop("usage", "No such line. See: pochi activity");
    const what = `${entry.kind} of ${emails(entry.messageCount)}`;
    if (entry.undo === "cancellable" && domain === undefined)
      return cancel(client, person, entry, what);
    if (entry.undo !== "available") throw new Stop("failed", `This cannot be undone (${what}).`);
    const account = flags.account === undefined ? undefined : accounts[0]?.id;
    const skipped = domain === undefined ? undefined : await allBut(client, entry, account, domain);
    const from = domain === undefined ? "" : ` from ${oneLine(domain)}`;
    await confirm(person, `Undo the ${what}${from}?`);
    const data = await undoEntry(client, entry, account, skipped);
    const final = entry.unsubscribed > 0 ? " Unsubscribing stays." : "";
    const rest = data.failed > 0 ? ` ${emails(data.emailsRemaining)} could not be put back.` : "";
    return {
      data,
      text: `Put back ${emails(data.emailsUndone)}.${rest}${final}`,
      failed: data.failed > 0,
    };
  },
};

export const UNDO_COMMANDS: readonly (readonly [string, Command])[] = [["undo", undo]];
