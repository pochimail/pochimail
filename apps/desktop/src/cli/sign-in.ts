import {
  ANY_SERVER,
  PROVIDERS,
  REGISTRATIONS,
  registrationOf,
  serviceNamed,
} from "@pochimail/providers/registry";
import { z } from "zod";
import { WORDINGS } from "#providers/wordings.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { CONNECT_FAILURES, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { type Account, accountNamed } from "./accounts.ts";
import { answer, type Command, confirm, type Person, Stop, yes } from "./command.ts";

type Reason =
  | (typeof CONNECT_FAILURES)[number]
  | Extract<OutputOf<"accounts.reconnect">, { status: "failed" }>["reason"];
type PasswordProvider = Extract<InputOf<"accounts.connect">, { password: string }>["provider"];
type Server = { host: string; port: number };

const FAILED: Record<Reason, string> = {
  "not-configured": "This build has no sign-in set up for this provider.",
  "no-address": "The provider did not share your email address.",
  "mail-access": "The provider gave no access to your mail.",
  "provider-failed": "The sign-in could not finish. Check your connection and try again.",
  "admin-approval": "A work or school admin must approve Pochimail first.",
  "wrong-password": "The password was refused. Many providers want an app password.",
  unreachable: "The mail server could not be reached.",
  "storage-unavailable": "Pochimail cannot open its storage. Open the app to see why.",
  unknown: "It did not work. Pochimail's log says more.",
  "not-found": "No such account.",
  "wrong-account": "You signed in with another account.",
};

const signsInByBrowser = (id: string): boolean =>
  PROVIDERS.some((entry) => entry.id === id && entry.oauth !== undefined);

const refused = (reason: Reason): Stop => new Stop("failed", `${FAILED[reason]} Nothing changed.`);
const cancelled = (): Stop => new Stop("not-confirmed", "Sign-in was cancelled. Nothing changed.");

/** A terminal asks for no date, so connecting reads the whole mailbox. */
const readAll = (client: RpcClient, accountId: string) => client.call("scan.start", { accountId });

/** Ctrl-C stops the wait, in the app too. */
const inBrowser = async <T>(client: RpcClient, person: Person, signIn: () => Promise<T>) => {
  person.say("Waiting for you to sign in in your browser. Press Ctrl-C to cancel.");
  let giveUp: (stop: Stop) => void = () => undefined;
  const unanswered = new Promise<never>((_resolve, reject) => {
    giveUp = reject;
  });
  const done = person.onInterrupt(() => {
    client.call("accounts.cancelConnect").catch(() => {
      giveUp(
        new Stop("failed", "Pochimail did not answer the cancel. Quit it to stop the sign-in."),
      );
    });
  });
  try {
    return await Promise.race([signIn(), unanswered]);
  } finally {
    done();
  }
};

const typedServer = async (person: Person): Promise<Server> => {
  const host = await answer(person, "Mail server: ");
  const port = Number((await answer(person, "Port [993]: ")) || "993");
  if (!/^[^\s/:@]+$/.test(host) || !Number.isInteger(port) || port < 1 || port > 65535)
    throw new Stop("usage", "That is not a server name and port.");
  return { host, port };
};

/** Shows how to get the password, takes it unseen, and connects. */
const withPassword = async (
  client: RpcClient,
  person: Person,
  choice: { provider: PasswordProvider; address: string; server?: Server | undefined },
) => {
  const service = serviceNamed(choice.provider);
  const words = WORDINGS[choice.provider]?.en;
  for (const step of words?.steps ?? []) person.say(step);
  if (service?.passwordPage !== undefined) {
    person.say(service.passwordPage);
    if (await yes(person, "Open that page in your browser?"))
      await client.call("accounts.openPasswordPage", { provider: service.id });
  }
  const label =
    words?.passwordLabel ??
    (service === undefined || service.ownPassword ? "Password" : "App password");
  const password = await answer(person, `${label}: `, { hidden: true });
  if (password === "") throw new Stop("usage", "No password typed. Nothing changed.");
  const data = await client.call("accounts.connect", { ...choice, password });
  if (data.status === "failed") throw refused(data.reason);
  if (data.status === "cancelled") throw cancelled();
  await readAll(client, data.accountId);
  return data;
};

const chosen = async (client: RpcClient, person: Person, named: string | undefined) => {
  const { available } = await client.call("accounts.providers");
  const offered = available.map((id) => registrationOf(id));
  const menu = offered.map((entry, index) => `${index + 1}. ${entry.menuName ?? entry.name}`);
  if (named === undefined) person.say(menu.join("\n"));
  const typed = (named ?? (await answer(person, "Provider number: "))).toLowerCase();
  const found = /^\d+$/.test(typed)
    ? offered[Number(typed) - 1]
    : offered.find((entry) =>
        [entry.id, entry.name, entry.menuName].some((each) => each?.toLowerCase() === typed),
      );
  if (found === undefined)
    throw new Stop("usage", `No such provider. Offered:\n${menu.join("\n")}`);
  return { entry: found, available };
};

const addWithPassword = async (
  client: RpcClient,
  person: Person,
  picked: string,
  available: readonly string[],
) => {
  const address = await answer(person, "Email address: ");
  if (!z.email().max(320).safeParse(address).success)
    throw new Stop("usage", "That is not an email address.");
  let provider = picked;
  if (provider === ANY_SERVER.id) {
    const owner = REGISTRATIONS.find((each) => each.addresses?.test(address));
    if (owner !== undefined && available.includes(owner.id))
      person.say(`This address can sign in on its own page: pochi accounts add ${owner.id}`);
    const preset = await client.call("accounts.passwordPreset", { address });
    provider = preset.provider ?? provider;
  }
  const server = provider === ANY_SERVER.id ? await typedServer(person) : undefined;
  await confirm(person, `Connect ${address}?`);
  const data = await withPassword(client, person, { provider, address, server });
  const already = data.status === "already-connected";
  return {
    data,
    text: already ? "Already connected: the new password was saved." : "Connected.",
  };
};

const add: Command = {
  params: "[provider]",
  summary: "Connect an account",
  run: async (client, [named], person) => {
    const { entry, available } = await chosen(client, person, named);
    if (signsInByBrowser(entry.id)) {
      await confirm(person, `Open ${entry.vendor ?? entry.name}'s sign-in page in your browser?`);
      const data = await inBrowser(client, person, () =>
        client.call("accounts.connect", { provider: entry.id }),
      );
      if (data.status === "failed") throw refused(data.reason);
      if (data.status === "cancelled") throw cancelled();
      await readAll(client, data.accountId);
      const already = data.status === "already-connected";
      return { data, text: already ? "This account is already connected." : "Connected." };
    }
    return addWithPassword(client, person, entry.id, available);
  },
};

const passwordAgain = async (client: RpcClient, person: Person, account: Account) => {
  const known = await client.call("accounts.passwordServer", { accountId: account.id });
  const provider: string = known.provider ?? ANY_SERVER.id;
  const server =
    provider === ANY_SERVER.id ? (known.server ?? (await typedServer(person))) : undefined;
  return withPassword(client, person, { provider, address: account.displayName, server });
};

const reconnect: Command = {
  params: "<account>",
  summary: "Sign an account in again",
  run: async (client, [name = ""], person) => {
    const account = await accountNamed(client, name);
    await confirm(person, `Sign in to ${account.displayName} again?`);
    const start = () => client.call("accounts.reconnect", { accountId: account.id });
    const data = signsInByBrowser(account.provider)
      ? await inBrowser(client, person, start)
      : await start();
    if (data.status === "failed") throw refused(data.reason);
    if (data.status === "cancelled") throw cancelled();
    const done =
      data.status === "password-needed" ? await passwordAgain(client, person, account) : data;
    return { data: done, text: `Signed in to ${account.displayName} again.` };
  },
};

export const SIGN_IN_COMMANDS: readonly (readonly [string, Command])[] = [
  ["accounts add", add],
  ["accounts reconnect", reconnect],
];
