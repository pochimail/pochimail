import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import {
  AuthExpired,
  Cancelled,
  Offline,
  ProviderFailed,
  RateLimited,
} from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { refusedByStatus } from "@pochimail/mailbox/policies/unreadable-mail";
import {
  type HttpClientError,
  type HttpResponse,
  RequestFailedError,
} from "@pochimail/net/egress/http-client";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { errorSchema, GMAIL_BASE } from "./api.ts";

interface GmailClientDeps {
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  readonly account: { readonly id: AccountId };
}

interface GmailCall {
  readonly method?: "GET" | "POST";
  readonly path: string;
  readonly query?: Readonly<Record<string, string | number | readonly string[]>>;
  readonly body?: unknown;
  readonly cost: number;
  readonly signal: CancelSignal;
}

interface GmailReply {
  readonly status: number;
  readonly json: unknown;
}

function urlOf(call: GmailCall): string {
  const url = new URL(`${GMAIL_BASE}/${call.path}`);
  for (const [key, value] of Object.entries(call.query ?? {})) {
    for (const v of typeof value === "object" ? value : [String(value)]) {
      url.searchParams.append(key, v);
    }
  }
  return url.toString();
}

function transportError(error: HttpClientError | RateLimited): MailProviderError {
  if (error instanceof RateLimited) return error;
  if (error.kind === "cancelled") return new Cancelled();
  if (error.kind === "blocked") return new ProviderFailed("Gmail host is not allowed");
  return new Offline(error instanceof RequestFailedError && error.unsent);
}

export class GmailClient {
  constructor(private readonly deps: GmailClientDeps) {}

  async call(call: GmailCall): AsyncResult<GmailReply, MailProviderError> {
    if (call.signal.aborted) return err(new Cancelled());
    const first = await this.once(call, false);
    if (!first.ok || first.value.status !== 401) return first;
    const second = await this.once(call, true);
    if (second.ok && second.value.status === 401) return err(new AuthExpired());
    return second;
  }

  private async accessToken(
    call: GmailCall,
    refresh: boolean,
  ): AsyncResult<string, MailProviderError> {
    const { tokens } = this.deps;
    const token = refresh ? await tokens.refresh(call.signal) : await tokens.token(call.signal);
    if (token.ok) return ok(token.value.token);
    const error = token.error;
    // Without a token the request is never made.
    if (error instanceof Offline) return err(new Offline(true));
    if (error instanceof AuthExpired) return err(error);
    return err(new ProviderFailed("Could not get an access token"));
  }

  private async once(
    call: GmailCall,
    refresh: boolean,
  ): AsyncResult<GmailReply, MailProviderError> {
    const token = await this.accessToken(call, refresh);
    if (!token.ok) return token;
    const response = await this.deps.http.request({
      url: urlOf(call),
      method: call.method ?? "GET",
      headers: {
        authorization: `Bearer ${token.value}`,
        ...(call.body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(call.body === undefined ? {} : { body: JSON.stringify(call.body) }),
      signal: call.signal as AbortSignal,
      cost: call.cost,
      account: this.deps.account,
    });
    if (!response.ok) return err(transportError(response.error));
    return answer(response.value);
  }
}

const MISSING_SCOPE = new Set(["insufficientPermissions", "ACCESS_TOKEN_SCOPE_INSUFFICIENT"]);
const REASON_CODE = /^[A-Za-z_]{1,64}$/;

function reasonsOf(body: string): string[] {
  try {
    const parsed = errorSchema.safeParse(JSON.parse(body));
    if (!parsed.success) return [];
    const { errors, details } = parsed.data.error;
    return [...errors, ...details].flatMap(({ reason }) =>
      reason !== undefined && REASON_CODE.test(reason) ? [reason] : [],
    );
  } catch {
    return [];
  }
}

function refusal(status: number, body: string): MailProviderError {
  const reasons = reasonsOf(body);
  if (status === 403 && reasons.some((reason) => MISSING_SCOPE.has(reason)))
    return new AuthExpired();
  return refusedByStatus(status, ["Gmail answered", status, ...reasons.slice(0, 1)].join(" "));
}

function answer({ status, body }: HttpResponse): Result<GmailReply, MailProviderError> {
  if (status === 401 || status === 404) return ok({ status, json: null });
  if (status < 200 || status >= 300) return err(refusal(status, body));
  if (body === "") return ok({ status, json: null });
  try {
    return ok({ status, json: JSON.parse(body) as unknown });
  } catch {
    return err(new ProviderFailed("Gmail returned invalid JSON"));
  }
}
