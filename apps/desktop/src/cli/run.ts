import { parseArgs } from "node:util";
import type { Result } from "@pochimail/kernel/result";
import { causeName } from "#shared/cause-name.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import { ACCOUNT_COMMANDS } from "./accounts.ts";
import { type Command, EXIT, type Person, type Report, Stop } from "./command.ts";
import type { ConnectError, Connection } from "./connect.ts";
import { MARK_COMMANDS } from "./marks.ts";
import { MOVE_COMMANDS } from "./moves.ts";
import { OVERVIEW_COMMANDS } from "./overview.ts";
import { RECORD_COMMANDS } from "./records.ts";
import { SENDER_COMMANDS } from "./senders.ts";
import { SIGN_IN_COMMANDS } from "./sign-in.ts";
import { checkText, scanText, statusText } from "./text.ts";
import { UNDO_COMMANDS } from "./undo.ts";
import { WATCH_COMMANDS } from "./watch.ts";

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
  ...OVERVIEW_COMMANDS,
  ...SENDER_COMMANDS,
  ...RECORD_COMMANDS,
  ...MOVE_COMMANDS,
  ...MARK_COMMANDS,
  ...UNDO_COMMANDS,
  ...WATCH_COMMANDS,
]);

const FAILURES: Record<ConnectError, string> = {
  "no-desktop-session":
    "Pochimail is not running, and cannot be started without a desktop session (SSH, server).",
  "not-answering":
    "Pochimail did not answer. Quit it, open it again, then retry. It may have been updated.",
};

const OPTIONS = {
  account: "[--account <account>]",
  all: "[--all]",
  "include-protected": "[--include-protected]",
} as const;

const usageOf = (name: string, { params }: Command): string =>
  params === undefined ? `pochi ${name}` : `pochi ${name} ${params}`;

const help = (): string => {
  const rows = [...COMMANDS].map(([name, command]) => [usageOf(name, command), command.summary]);
  const width = Math.max(...rows.map(([usage = ""]) => usage.length));
  return [
    "Usage: pochi <command> [--json]",
    "",
    ...rows.map(([usage = "", summary]) => `  ${usage.padEnd(width)}  ${summary}`),
    "",
    "--account reads one account (its number or address); --all goes past the first page.",
  ].join("\n");
};

const helpOf = (name: string, command: Command): string => {
  const options = command.options?.map((each) => ` ${OPTIONS[each]}`).join("") ?? "";
  return `${usageOf(name, command)}${options}\n${command.summary}`;
};

const print = (out: (text: string) => void, json: boolean, { data, text }: Report): void => {
  if (!json) out(printable(text));
  else if (data !== undefined) out(asJson(data, 2));
};

type Request = {
  readonly json: boolean;
  readonly help: boolean;
  readonly name: string;
  readonly args: readonly string[];
  readonly account: string | undefined;
  readonly all: boolean;
  readonly includeProtected: boolean;
};

const parse = (argv: readonly string[]): Request => {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      account: { type: "string" },
      all: { type: "boolean" },
      "include-protected": { type: "boolean" },
    },
  });
  const words = positionals[0] === "help" ? positionals.slice(1) : positionals;
  const length = COMMANDS.has(words.slice(0, 2).join(" ")) ? 2 : 1;
  return {
    json: values.json === true,
    help: values.help === true || positionals[0] === "help" || positionals.length === 0,
    name: words.slice(0, length).join(" "),
    args: words.slice(length),
    account: values.account,
    all: values.all === true,
    includeProtected: values["include-protected"] === true,
  };
};

const takes = ({ params, options = [] }: Command, request: Request): boolean => {
  const all = params?.split(" ") ?? [];
  const needed = all.filter((param) => param.startsWith("<"));
  const { length } = request.args;
  return (
    length >= needed.length &&
    length <= all.length &&
    (request.account === undefined || options.includes("account")) &&
    (!request.all || options.includes("all")) &&
    (!request.includeProtected || options.includes("include-protected"))
  );
};

// Terminals obey control and direction characters, and mail can carry them.
const UNSAFE = /(?!\n)[\p{Cc}\p{Bidi_Control}\u2028\u2029]/gu;
const printable = (text: string): string => text.replace(UNSAFE, "");
/** The same characters as JSON escapes, so a script still reads them. */
const asJson = (data: unknown, indent?: number): string =>
  JSON.stringify(data, null, indent).replace(
    UNSAFE,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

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
    io.out(command === undefined ? help() : helpOf(request.name, command));
    return 0;
  }
  if (command === undefined || !takes(command, request)) return failed("usage", help());
  const connection = await io.connect();
  if (!connection.ok) return failed("unreachable", FAILURES[connection.error]);
  try {
    const report: Report = await command.run(connection.value.client, request.args, io.person, {
      account: request.account,
      all: request.all,
      includeProtected: request.includeProtected,
      emit: (data, text) => io.out(request.json ? asJson(data) : printable(text)),
    });
    print(io.out, request.json, report);
    return report.failed ? EXIT.failed : 0;
  } catch (cause) {
    if (cause instanceof Stop) return failed(cause.code, cause.message);
    return failed("failed", `The command failed (${causeName(cause)}). Pochimail's log says more.`);
  } finally {
    connection.value.close();
  }
};
