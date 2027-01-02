import type { Account } from "@pochimail/accounts/model/account";
import { resolvePreset } from "@pochimail/imap/presets";
import { declarationOf, gmail, graph, imap } from "@pochimail/providers/registry";
import type { AccountAdapter, ProviderAdapter } from "#providers/adapter-types.ts";
import { createGmailAdapter } from "#providers/gmail/adapter.ts";
import { createGraphAdapter } from "#providers/graph/adapter.ts";
import { createImapAccounts, type ImapAccountsDeps } from "#providers/imap/adapter.ts";
import { createOAuthWiring, type OAuthWiringDeps } from "#providers/oauth-wiring.ts";

/** The registration that names an account: its service when the app knows it by address. */
export const registrationIdOf = ({ provider, address }: Account): string =>
  (provider === imap.id ? resolvePreset(address)?.provider : undefined) ?? provider;

/** What an account with a password can be asked before and after signing in. */
export type PasswordAccounts = Pick<ReturnType<typeof createImapAccounts>, "preset" | "server">;

/** Every registration's adapter, chosen by the id stored with the account. */
export const createMailAdapters = (deps: OAuthWiringDeps & ImapAccountsDeps) => {
  const oauth = createOAuthWiring(deps);
  const imapAccounts = createImapAccounts(deps);
  const adapters: Readonly<Record<string, ProviderAdapter>> = {
    [gmail.id]: createGmailAdapter(oauth),
    [graph.id]: createGraphAdapter(oauth, deps.httpOf(graph.id)),
    [imap.id]: imapAccounts,
  };
  const adapterFor = (provider: string): ProviderAdapter => {
    const adapter = adapters[declarationOf(provider).id];
    if (adapter === undefined) throw new Error("This provider has no adapter");
    return adapter;
  };
  return {
    of: (account: Account): AccountAdapter => adapterFor(account.provider).of(account),
    forget: (accountId: string): void => {
      oauth.forget(accountId);
      for (const adapter of Object.values(adapters)) adapter.forget(accountId);
    },
    signInOf: (provider: string) => adapterFor(provider).signIn,
    webmail: (account: Account) => adapterFor(account.provider).webmail?.(account),
    passwords: imapAccounts,
  };
};
