import type { Result } from "@pochimail/kernel/result";
import { causeName } from "#shared/cause-name.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { ConnectError, Connection } from "./connect.ts";
import { checkText, scanText, statusText } from "./text.ts";

/** A command's result, as `--json` prints it and as a person reads it. */
type Report = { readonly data: unknown; readonly text: string };
type Command = (client: RpcClient) => Promise<Report>;

const accountIds = async (client: RpcClient) =>
  (await client.call("accounts.list")).map((account) => account.id);

const scans = async (client: RpcClient) =>
  client.call("scan.status", { accountIds: await accountIds(client) });

const reportScans = async (client: RpcClient): Promise<Report> => {
  const data = await scans(client);
  return { data, text: scanText(data, await client.call("accounts.list")) };
};

const onScans =
  (procedure: "scan.pause" | "scan.resume", status: "running" | "paused"): Command =>
  async (client) => {
    for (const scan of await scans(client))
      if (scan.status === status) await client.call(procedure, { jobId: scan.jobId });
    return reportScans(client);
  };

const COMMANDS: ReadonlyMap<string, Command> = new Map<string, Command>([
  [
    "status",
    async (client) => {
      const ids = await accountIds(client);
      const data = {
        app: await client.call("app.state"),
        accounts: await client.call("accounts.list"),
        scans: await client.call("scan.status", { accountIds: ids }),
        sync: await client.call("sync.status", { accountIds: ids }),
      };
      return { data, text: statusText(data) };
    },
  ],
  [
    "check",
    async (client) => {
      const data = await client.call("sync.now", {});
      return { data, text: checkText(data.results, await client.call("accounts.list")) };
    },
  ],
  [
    "scan start",
    async (client) => {
      for (const accountId of await accountIds(client))
        await client.call("scan.start", { accountId });
      return reportScans(client);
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

const USAGE = `Usage: pochi <${[...COMMANDS.keys()].join(" | ")}> [--json]`;

/** Runs one command: its result on `out`, as text or JSON, a sentence on `fail`, and the exit code. */
export const runCli = async (
  args: readonly string[],
  io: {
    connect: () => Promise<Result<Connection, ConnectError>>;
    out: (text: string) => void;
    fail: (text: string) => void;
  },
): Promise<number> => {
  const command = COMMANDS.get(args.filter((arg) => arg !== "--json").join(" "));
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
    const report = await command(connection.value.client);
    io.out(args.includes("--json") ? JSON.stringify(report.data, null, 2) : report.text);
    return 0;
  } catch (cause) {
    io.fail(`The command failed (${causeName(cause)}). Pochimail's log says more.`);
    return 1;
  } finally {
    connection.value.close();
  }
};
