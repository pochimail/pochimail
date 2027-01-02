import type { RpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { Command, Person } from "./command.ts";

type Event = EventOf<"app.events"> | EventOf<"scan.progress">;

const sentence = (event: Event): string => {
  if (!("type" in event))
    return `reading: ${event.phase}, ${event.processed}${event.total === null ? "" : ` of ${event.total}`}`;
  const words = event.type.replace(/(?<!^)(?=[A-Z])/g, " ").toLowerCase();
  return "reason" in event ? `${words} (${event.reason})` : words;
};

const listen = (
  client: RpcClient,
  accountIds: readonly string[],
  person: Person,
  on: (event: Event) => void,
) =>
  new Promise<void>((resolve, reject) => {
    const stops = [
      client.subscribe("app.events", undefined, on, reject),
      ...accountIds.map((accountId) =>
        client.subscribe("scan.progress", { accountId }, on, reject),
      ),
    ];
    const done = person.onInterrupt(() => {
      done();
      for (const stop of stops) stop();
      resolve();
    });
  });

const watch: Command = {
  summary: "Print what happens until Ctrl-C",
  run: async (client, _args, person, flags) => {
    const accounts = await client.call("accounts.list");
    await listen(
      client,
      accounts.map(({ id }) => id),
      person,
      (event) => flags.emit?.(event, sentence(event)),
    );
    return { data: { stopped: true }, text: "Stopped." };
  },
};

export const WATCH_COMMANDS: readonly (readonly [string, Command])[] = [["watch", watch]];
