import { parseArgs } from "node:util";
import type { Result } from "@pochimail/kernel/result";
import { causeName } from "#shared/cause-name.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import { ACCOUNT_COMMANDS } from "./accounts.ts";
import { type Command, EXIT, type Person, type Report, Stop } from "./command.ts";
import type { ConnectError, Connection } from "./connect.ts";
import { SIGN_IN_COMMANDS } from "./sign-in.ts";
import { checkText, scanText, statusText } from "./text.ts";

const accountIds = async (client: RpcClient) =>
  (await client.call("accounts.list")).map((account) => account.id);

const scans = async (client: RpcClient) =>
  client.call("scan.status", { accountIds: await accountIds(client) });

const reportScans = async (client: RpcClient): Promise<Report> => {
  const data = await scans(client);
  return { data, text: scanText(data, await client.call("accounts.list")) };
};

const onScans =
  (procedure: "scan.pause" | "scan.resume", status: "running" | "paused") =>
  async (client: RpcClient) => {
    for (const scan of await scans(client))
      if (scan.status === status) await client.call(procedure, { jobId: scan.jobId });
    return reportScans(client);
  };

const STATUS_COMMANDS: readonly (readonly [string, Command])[] = [
  [
    "status",
    {
      summary: "The app and its accounts",
      run: async (client) => {
        const ids = await accountIds(client);
        const data = {
          app: await client.call("app.state"),
          accounts: await client.call("accounts.list"),
          scans: await client.call("scan.status", { accountIds: ids }),
          sync: await client.call("sync.status", { accountIds: ids }),
        };
        return { data, text: statusText(data) };
      },
    },
  ],
  [
    "check",
    {
      summary: "Look for new email now",
      run: async (client) => {
        const data = await client.call("sync.now", {});
        return { data, text: checkText(data.results, await client.call("accounts.list")) };
      },
    },
  ],
  [
    "scan start",
    {
      summary: "Read the mailboxes",
      run: async (client) => {
        for (const accountId of await accountIds(client))
          await client.call("scan.start", { accountId });
        return reportScans(client);
      },
    },
  ],
  ["scan pause", { summary: "Pause the reading", run: onScans("scan.pause", "running") }],
  ["scan resume", { summary: "Go on with the reading", run: onScans("scan.resume", "paused") }],
];

const COMMANDS: ReadonlyMap<string, Command> = new Map([
  ...STATUS_COMMANDS,
  ...ACCOUNT_COMMANDS,
  ...SIGN_IN_COMMANDS,
]);

const FAILURES: Record<ConnectError, string> = {
  "no-desktop-session":
    "Pochimail is not running, and cannot be started without a desktop session (SSH, server).",
  "not-answering":
    "Pochimail did not answer. Quit it, open it again, then retry. It may have been updated.",
};

const usageOf = (name: string, { params }: Command): string =>
  params === undefined ? `pochi ${name}` : `pochi ${name} ${params}`;

const help = (): string => {
  const rows = [...COMMANDS].map(([name, command]) => [usageOf(name, command), command.summary]);
  const width = Math.max(...rows.map(([usage = ""]) => usage.length));
  return [
    "Usage: pochi <command> [--json]",
    "",
    ...rows.map(([usage = "", summary]) => `  ${usage.padEnd(width)}  ${summary}`),
  ].join("\n");
};

type Request = {
  readonly json: boolean;
  readonly help: boolean;
  readonly name: string;
  readonly args: readonly string[];
};

const parse = (argv: readonly string[]): Request => {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: { json: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  const words = positionals[0] === "help" ? positionals.slice(1) : positionals;
  const length = COMMANDS.has(words.slice(0, 2).join(" ")) ? 2 : 1;
  return {
    json: values.json === true,
    help: values.help === true || positionals[0] === "help" || positionals.length === 0,
    name: words.slice(0, length).join(" "),
    args: words.slice(length),
  };
};

const takes = ({ params }: Command, args: readonly string[]): boolean => {
  const all = params?.split(" ") ?? [];
  const needed = all.filter((param) => param.startsWith("<"));
  return args.length >= needed.length && args.length <= all.length;
};

/** Runs one command: its result on `out`, as text or JSON, a sentence on `fail`, and the exit code. */
export const runCli = async (
  argv: readonly string[],
  io: {
    connect: () => Promise<Result<Connection, ConnectError>>;
    out: (text: string) => void;
    fail: (text: string) => void;
    person: Person;
  },
): Promise<number> => {
  const json = argv.includes("--json");
  const failed = (code: keyof typeof EXIT, message: string): number => {
    io.fail(json ? JSON.stringify({ error: { code, message } }) : message);
    return EXIT[code];
  };
  let request: Request;
  try {
    request = parse(argv);
  } catch {
    return failed("usage", help());
  }
  const command = COMMANDS.get(request.name);
  if (request.help) {
    if (request.name !== "" && command === undefined) return failed("usage", help());
    io.out(
      command === undefined ? help() : `${usageOf(request.name, command)}\n${command.summary}`,
    );
    return 0;
  }
  if (command === undefined || !takes(command, request.args)) return failed("usage", help());
  const connection = await io.connect();
  if (!connection.ok) return failed("unreachable", FAILURES[connection.error]);
  try {
    const report: Report = await command.run(connection.value.client, request.args, io.person);
    io.out(request.json ? JSON.stringify(report.data, null, 2) : report.text);
    return 0;
  } catch (cause) {
    if (cause instanceof Stop) return failed(cause.code, cause.message);
    return failed("failed", `The command failed (${causeName(cause)}). Pochimail's log says more.`);
  } finally {
    connection.value.close();
  }
};
