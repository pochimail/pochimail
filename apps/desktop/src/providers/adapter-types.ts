import type { Account } from "@pochimail/accounts/model/account";
import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import type { SignInGrant } from "@pochimail/net/oauth/sign-in";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { DisplayReader } from "#worker/review/review-deps.ts";

/** One account's mail, as every adapter gives it. */
export interface AccountAdapter extends MailProvider, DisplayReader {
  listAttachments(
    messageIds: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly AttachmentInfo[], AttachmentSourceError>;
  downloadAttachment(
    messageId: string,
    partId: string,
    signal: CancelSignal,
  ): AsyncResult<Uint8Array, AttachmentSourceError>;
}

export interface ProviderAdapter {
  of(account: Account): AccountAdapter;
  /** Drops whatever is kept for the account. */
  forget(accountId: string): void;
  /** Reads the mailbox's address after a sign-in whose answer carries none. */
  readonly addressOf?: (
    grant: SignInGrant,
    signal: CancelSignal,
  ) => AsyncResult<string, MailProviderError>;
  /** The webmail page showing one message. */
  readonly webLink?: (
    account: Account,
    messageId: string,
    signal: CancelSignal,
  ) => AsyncResult<string, MailProviderError>;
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
