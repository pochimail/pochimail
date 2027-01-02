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
    const stops: (() => void)[] = [];
    let done: () => void = () => undefined;
    const finish = (end: () => void): void => {
      done();
      for (const stop of stops.splice(0)) stop();
      end();
    };
    const failed = (error: Error): void => finish(() => reject(error));
    done = person.onInterrupt(() => finish(resolve));
    stops.push(
      client.subscribe("app.events", undefined, on, failed),
      ...accountIds.map((accountId) =>
        client.subscribe("scan.progress", { accountId }, on, failed),
      ),
    );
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
    // With --json every line is an event: nothing follows the last one.
    return { data: undefined, text: "Stopped." };
  },
};

export const WATCH_COMMANDS: readonly (readonly [string, Command])[] = [["watch", watch]];
