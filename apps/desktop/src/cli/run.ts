import type { Result } from "@pochimail/kernel/result";
import { causeName } from "#shared/cause-name.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { ConnectError, Connection } from "./connect.ts";

type Command = (client: RpcClient) => Promise<unknown>;

const accountIds = async (client: RpcClient) =>
  (await client.call("accounts.list")).map((account) => account.id);

const scans = async (client: RpcClient) =>
  client.call("scan.status", { accountIds: await accountIds(client) });

const onScans =
  (procedure: "scan.pause" | "scan.resume", status: "running" | "paused"): Command =>
  async (client) => {
    for (const scan of await scans(client))
      if (scan.status === status) await client.call(procedure, { jobId: scan.jobId });
    return scans(client);
  };

const COMMANDS: ReadonlyMap<string, Command> = new Map<string, Command>([
  [
    "status",
    async (client) => {
      const ids = await accountIds(client);
      return {
        app: await client.call("app.state"),
        accounts: await client.call("accounts.list"),
        scans: await client.call("scan.status", { accountIds: ids }),
        sync: await client.call("sync.status", { accountIds: ids }),
      };
    },
  ],
  ["check", (client) => client.call("sync.now", {})],
  [
    "scan start",
    async (client) => {
      for (const accountId of await accountIds(client))
        await client.call("scan.start", { accountId });
      return scans(client);
    },
  ],
  ["scan pause", onScans("scan.pause", "running")],
  ["scan resume", onScans("scan.resume", "paused")],
]);

const FAILURES: Record<ConnectError, string> = {
  "no-desktop-session":
    "Pochimail is not running, and cannot be started without a desktop session (SSH, server).",
  "not-answering":
    "Pochimail did not answer. Quit it, open it again, then retry. It may have been updated.",
};

const USAGE = `Usage: pochi <${[...COMMANDS.keys()].join(" | ")}>`;

/** Runs one command: its result as JSON on `out`, a sentence on `fail`, and the exit code. */
export const runCli = async (
  args: readonly string[],
  io: {
    connect: () => Promise<Result<Connection, ConnectError>>;
    out: (text: string) => void;
    fail: (text: string) => void;
  },
): Promise<number> => {
  const command = COMMANDS.get(args.join(" "));
  if (command === undefined) {
    io.fail(USAGE);
    return 2;
  }
  const connection = await io.connect();
  if (!connection.ok) {
    io.fail(FAILURES[connection.error]);
    return 1;
  }
  try {
    io.out(JSON.stringify(await command(connection.value.client), null, 2));
    return 0;
  } catch (cause) {
    io.fail(`The command failed (${causeName(cause)}). Pochimail's log says more.`);
    return 1;
  } finally {
    connection.value.close();
  }
};
