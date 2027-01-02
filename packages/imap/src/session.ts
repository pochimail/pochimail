import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import {
  AuthExpired,
  Cancelled,
  Offline,
  ProviderFailed,
  RateLimited,
} from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import {
  createImapConnection,
  type ImapConnection,
  type ImapCredentials,
  type ImapEndpoint,
} from "@pochimail/net/egress/imap-connection";
import { z } from "zod";

type ImapAuth =
  | { readonly kind: "password"; readonly secrets: SecretStore; readonly key: string }
  | { readonly kind: "xoauth2"; readonly tokens: OAuthTokenSource };

export interface ImapAccount {
  readonly endpoint: ImapEndpoint;
  readonly user: string;
  readonly auth: ImapAuth;
}

const failureSchema = z.object({
  authenticationFailed: z.boolean().optional(),
  serverResponseCode: z.string().optional(),
  responseStatus: z.string().optional(),
  code: z.string().optional(),
  throttleReset: z.number().optional(),
});

/** Node's socket and DNS codes, then imapflow's: the server was not reached or went away. */
const NETWORK_FAILURES = new Set([
  ...["ECONNREFUSED", "ECONNRESET", "ECONNABORTED", "EPIPE", "ETIMEDOUT", "EADDRNOTAVAIL"],
  ...["ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "EHOSTDOWN", "ENETUNREACH", "ENETDOWN"],
  ...["NoConnection", "EConnectionClosed", "StateLogout", "ETIMEOUT"],
  ...["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT"],
  ...["ClosedAfterConnectText", "ClosedAfterConnectTLS"],
]);

function toProviderError(cause: unknown): MailProviderError {
  const failure = failureSchema.safeParse(cause).data ?? {};
  if (failure.code === "ETHROTTLE")
    return new RateLimited(
      failure.throttleReset === undefined ? {} : { retryAfterMs: failure.throttleReset },
    );
  if (failure.serverResponseCode === "UNAVAILABLE") return new Offline();
  if (failure.authenticationFailed) return new AuthExpired();
  if (failure.responseStatus) return new ProviderFailed("The mail server refused the request");
  if (NETWORK_FAILURES.has(failure.code ?? "")) return new Offline();
  return new ProviderFailed("The connection to the mail server failed");
}

type Run<T> = (connection: ImapConnection) => Promise<Result<T, MailProviderError>>;

async function credentials(
  { user, auth }: ImapAccount,
  renew: boolean,
  signal: CancelSignal,
): AsyncResult<ImapCredentials, MailProviderError> {
  if (auth.kind === "password") {
    const stored = await auth.secrets.get(auth.key);
    if (!stored.ok) return err(new ProviderFailed("The password could not be read"));
    return stored.value === null ? err(new AuthExpired()) : ok({ user, pass: stored.value });
  }
  const access = await (renew ? auth.tokens.refresh(signal) : auth.tokens.token(signal));
  if (access.ok) return ok({ user, accessToken: access.value.token });
  return err(
    access.error.code === "storage.failed"
      ? new ProviderFailed("The token could not be read")
      : (access.error as MailProviderError),
  );
}

async function connectOnce<T>(
  account: ImapAccount,
  renew: boolean,
  signal: CancelSignal,
  run: Run<T>,
): AsyncResult<T, MailProviderError> {
  if (signal.aborted) return err(new Cancelled());
  const auth = await credentials(account, renew, signal);
  if (!auth.ok) return auth;
  let connection: ImapConnection | undefined;
  // Nothing about mail is sent before this, so an earlier failure left the change unsent.
  let connected = false;
  const abort = () => connection?.close();
  signal.addEventListener("abort", abort, { once: true });
  try {
    connection = createImapConnection(account.endpoint, auth.value);
    await connection.connect();
    connected = true;
    const result = await run(connection);
    await connection.logout();
    return signal.aborted ? err(new Cancelled()) : result;
  } catch (cause) {
    if (signal.aborted) return err(new Cancelled());
    const failure = toProviderError(cause);
    return err(failure instanceof Offline && !connected ? new Offline(true) : failure);
  } finally {
    signal.removeEventListener("abort", abort);
    connection?.close();
  }
}

/** One connection per call; an expired access token is renewed once. */
export async function withConnection<T>(
  account: ImapAccount,
  signal: CancelSignal,
  run: Run<T>,
): AsyncResult<T, MailProviderError> {
  const first = await connectOnce(account, false, signal, run);
  const expired = !first.ok && first.error instanceof AuthExpired;
  if (!expired || account.auth.kind !== "xoauth2") return first;
  return connectOnce(account, true, signal, run);
}
