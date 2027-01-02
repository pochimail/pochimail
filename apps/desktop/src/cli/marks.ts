import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { accountNamed } from "./accounts.ts";
import { type Command, confirm, confirmTyped, type Flags, Stop } from "./command.ts";
import { emails, idsOf, oneLine, readAccounts, scopeOf, senderNames } from "./reading.ts";
import { domainRows, emailTypeNamed } from "./sender-rows.ts";

const rowsOf = async (client: RpcClient, type: string, domain: string, flags: Flags) =>
  domainRows(client, idsOf(await readAccounts(client, flags)), emailTypeNamed(type), domain);

const keep: Command = {
  params: "<type> <domain>",
  summary: "Keep a company's email where it is",
  options: ["account"],
  run: async (client, [type = "", domain = ""], person, flags) => {
    const rows = (await rowsOf(client, type, domain, flags)).filter((row) => !row.kept);
    if (rows.length === 0) return { data: { kept: 0 }, text: "Already kept." };
    await confirm(person, `Keep ${oneLine(domain)}? Clean up will leave its email alone.`);
    let kept = 0;
    for (const accountId of new Set(rows.map((row) => row.accountId))) {
      const messageIds = rows.filter((row) => row.accountId === accountId).map((r) => r.messageId);
      kept += (await client.call("cleanup.keep", { accountId, messageIds })).kept;
    }
    return { data: { kept }, text: `Kept. To undo: pochi unkeep ${type} ${oneLine(domain)}` };
  },
};

const unkeep: Command = {
  params: "<type> <domain>",
  summary: "Stop keeping a company's email",
  options: ["account"],
  run: async (client, [type = "", domain = ""], person, flags) => {
    const rows = (await rowsOf(client, type, domain, flags)).filter((row) => row.kept);
    if (rows.length === 0) return { data: { unkept: 0 }, text: "Not kept." };
    await confirm(person, `Stop keeping ${oneLine(domain)}?`);
    for (const { accountId, senderKey } of rows)
      await client.call("cleanup.unkeep", { accountId, senderKey });
    return { data: { unkept: rows.length }, text: "Not kept any more." };
  },
};

const retype: Command = {
  params: "<type> <domain> <new-type>",
  summary: "Move a company's email to another type",
  options: ["account"],
  run: async (client, [from = "", domain = "", to = ""], person, flags) => {
    const type = emailTypeNamed(from);
    const target = emailTypeNamed(to);
    if (type === target) throw new Stop("usage", "It already has this type.");
    const accountIds = idsOf(await readAccounts(client, flags));
    const rows = await domainRows(client, accountIds, type, domain);
    const total = rows.reduce((sum, row) => sum + row.emails, 0);
    const there = await client.call("review.senders", { accountIds, type: target, domain });
    await confirm(person, `Move ${emails(total)} from ${oneLine(domain)} to ${target}?`);
    let moved = 0;
    for (const { accountId, senderKey } of rows) {
      for (;;) {
        const { messageIds, more } = await client.call("review.senderMessages", {
          accountId,
          type,
          senderKeys: [senderKey],
        });
        if (messageIds.length === 0) break;
        const answer = await client.call("cleanup.retype", {
          accountId,
          type: target,
          messageIds,
        });
        moved += answer.moved;
        if (answer.moved === 0 || !more) break;
      }
    }
    const back =
      there.total === 0
        ? `To undo: pochi retype ${target} ${oneLine(domain)} ${type}`
        : `${target} already had email from here, so moving back would move that too.`;
    return { data: { moved }, text: `Moved ${emails(moved)}.\n${back}` };
  },
};

const ANSWERS: Record<OutputOf<"cleanup.acceptSender">["status"], string> = {
  unsubscribed: "Unsubscribed.",
  archived: "Archived.",
  failed: "The unsubscribe did not go through.",
  offline: "No connection. Nothing was done.",
  gone: "That question is gone. Nothing was done.",
};

const accept: Command = {
  summary: "Answer yes to the sender Pochi asks about",
  options: ["account"],
  run: async (client, _args, person, flags) => {
    const question = await client.call("overview.ask", await scopeOf(client, flags));
    if (question === null) return { data: null, text: "Pochi has no question right now." };
    const name = (await senderNames(client, [question]))(question);
    const count = emails(question.emails);
    if (question.canUnsubscribe)
      await confirmTyped(
        person,
        `Unsubscribe from ${name} (cannot be undone) and archive ${count}.`,
        "unsubscribe",
      );
    else await confirm(person, `Archive ${count} from ${name}?`);
    const { accountId, senderHash } = question;
    const data = await client.call("cleanup.acceptSender", { accountId, senderHash });
    const waiting = data.waiting === undefined ? "" : ` ${emails(data.waiting)} waiting.`;
    const undo =
      data.batchId !== undefined && data.emails > 0
        ? "\nTo undo the move: pochi activity, then pochi undo <number>"
        : "";
    return {
      data,
      text: `${ANSWERS[data.status]}${waiting}${undo}`,
      failed: data.status === "failed" || data.status === "offline" || data.status === "gone",
    };
  },
};

const stop: Command = {
  params: "<domain>",
  summary: "Stop handling a sender Pochi follows",
  options: ["account"],
  run: async (client, [domain = ""], person, flags) => {
    const accountIds =
      flags.account === undefined
        ? idsOf(await client.call("accounts.list"))
        : [(await accountNamed(client, flags.account)).id];
    const { senders } = await client.call("cleanup.followedSenders", { accountIds });
    const found = senders.filter((each) => each.domain.toLowerCase() === domain.toLowerCase());
    if (found.length === 0) throw new Stop("usage", "Not followed. See: pochi following");
    await confirm(person, `Stop handling ${oneLine(domain)}?`);
    for (const { accountId, senderHash } of found)
      await client.call("cleanup.stopSender", { accountId, senderHash });
    return { data: { stopped: found.length }, text: "Stopped." };
  },
};

export const MARK_COMMANDS: readonly (readonly [string, Command])[] = [
  ["keep", keep],
  ["unkeep", unkeep],
  ["retype", retype],
  ["accept", accept],
  ["following stop", stop],
];
