import type { Account } from "@pochimail/accounts/model/account";
import type { MailSignIn } from "@pochimail/accounts/ports/mail-sign-in";
import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { AccountAttachments } from "@pochimail/documents/ports/attachment-source";
import type { DomainError } from "@pochimail/kernel/errors";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { MailHistory } from "@pochimail/mailbox/ports/mail-history";
import type { Fetch } from "@pochimail/net/egress/http-client";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import type { FetchLike } from "@pochimail/net/oauth/http";
import type { OAuthProviderConfig } from "@pochimail/net/oauth/providers";
import type { ProviderDeclaration } from "@pochimail/providers/declaration-types";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";

/** One account's mail, as every adapter gives it. */
export interface AccountAdapter
  extends MailProvider,
    DisplayFieldsReader<DomainError>,
    MailHistory<DomainError>,
    AccountAttachments {}

export interface ProviderAdapter {
  of(account: Account): AccountAdapter;
  readonly signIn: MailSignIn;
  /** Drops whatever is kept for the account. */
  forget(accountId: string): void;
  /**
   * Only where an email has no web page of its own: the webmail opened instead of it, if the
   * account's service is known.
   */
  readonly webmail?: (account: Account) => { readonly home: string | undefined };
}

/** What an adapter reached over HTTP with a browser sign-in is built from. */
export interface OAuthAdapterDeps {
  readonly workspaceId: Account["workspaceId"];
  readonly accountId: Account["id"];
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  readonly unsubscribe: OneClickSender;
  readonly sync: { readonly onSkipped: (count: number) => void };
}

/** What tests put in place of the real network. */
export interface ProviderNetworkOverrides {
  /** Sign-in settings that replace a registration's, by provider id. */
  readonly oauthConfigs: Readonly<Record<string, OAuthProviderConfig>>;
  readonly oauthFetch: FetchLike;
  readonly fetch: Fetch;
  /** Allowances that replace a registration's, by provider id: a fake server has none to keep to. */
  readonly quotas?: Readonly<Record<string, ProviderDeclaration["quota"]>>;
}
