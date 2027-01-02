import { registrationOf } from "@pochimail/providers/registry";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { type Command, confirmTyped, Stop } from "./command.ts";

export type Account = OutputOf<"accounts.list">[number];

/** By its number in `pochi accounts`, or its address. */
export const accountNamed = async (client: RpcClient, name: string): Promise<Account> => {
  const accounts = await client.call("accounts.list");
  const numbered = /^\d+$/.test(name) ? accounts[Number(name) - 1] : undefined;
  if (numbered !== undefined) return numbered;
  const [match, second] = accounts.filter(
    (account) => account.displayName.toLowerCase() === name.toLowerCase(),
  );
  if (match === undefined) throw new Stop("usage", "No such account. See: pochi accounts");
  if (second !== undefined)
    throw new Stop("usage", "Two accounts have this address: use its number from pochi accounts");
  return match;
};

const list: Command = {
  summary: "The connected accounts",
  run: async (client) => {
    const accounts = await client.call("accounts.list");
    const { needsReauth } = await client.call("app.state");
    const lines = accounts.map(({ id, provider, displayName }, index) => {
      const lost = needsReauth.some((each) => each.accountId === id);
      const again = lost ? `: sign in again with pochi accounts reconnect ${index + 1}` : "";
      return `${index + 1}. ${displayName} (${registrationOf(provider).name})${again}`;
    });
    return {
      data: { accounts, needsReauth },
      text:
        lines.length === 0
          ? "No account is connected. Connect one with: pochi accounts add"
          : lines.join("\n"),
    };
  },
};

const remove: Command = {
  params: "<account>",
  summary: "Remove an account from Pochimail (cannot be undone)",
  run: async (client, [name = ""], person) => {
    const account = await accountNamed(client, name);
    await confirmTyped(
      person,
      `Removing ${account.displayName} forgets its sign-in and everything Pochimail found in it. This cannot be undone.`,
      account.displayName,
    );
    const data = await client.call("accounts.remove", { accountId: account.id });
    if (data.status === "failed")
      throw new Stop("failed", `The account was not removed (${data.reason}).`);
    const { oauth, vendor, accessPage } = registrationOf(account.provider);
    // An app password is only ever deleted by hand, in the email account.
    const password = oauth === undefined ? "\nYou can now delete its app password." : "";
    const left =
      data.remoteRevoked || vendor === undefined
        ? ""
        : `\n${vendor} may still list Pochimail's access. Remove it ${accessPage === undefined ? `in your ${vendor} account` : `at ${accessPage}`}.`;
    return { data, text: `Removed ${account.displayName}.${password}${left}` };
  },
};

export const ACCOUNT_COMMANDS: readonly (readonly [string, Command])[] = [
  ["accounts", list],
  ["accounts remove", remove],
];
