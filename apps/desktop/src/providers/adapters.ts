import type { Account } from "@pochimail/accounts/model/account";
import type { CancelSignal } from "@pochimail/kernel/common";
import type { AccountAdapter, ProviderAdapter } from "#providers/adapter-types.ts";
import { createGmailAdapter } from "#providers/gmail/adapter.ts";
import { createGraphAdapter } from "#providers/graph/adapter.ts";
import { createImapAccounts, type ImapAccountsDeps } from "#providers/imap/adapter.ts";
import { createOAuthWiring, type OAuthWiringDeps } from "#providers/oauth-wiring.ts";
import { declarationOf, gmail, graph, imap } from "#providers/registry.ts";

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
    addressOf: (provider: string) => adapterFor(provider).addressOf,
    webLink: async (account: Account, messageId: string, signal: CancelSignal) => {
      const { webLink } = adapterFor(account.provider);
      if (webLink === undefined) throw new Error("This provider has no web link");
      return webLink(account, messageId, signal);
    },
    imap: imapAccounts,
  };
};
