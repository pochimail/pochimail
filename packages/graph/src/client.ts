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
import { RefusedForGood, refusedByStatus } from "@pochimail/mailbox/policies/unreadable-mail";
import {
  type HttpClientError,
  type HttpResponse,
  RequestFailedError,
} from "@pochimail/net/egress/http-client";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { errorSchema, GRAPH_BASE, GRAPH_ROOT, IMMUTABLE_IDS } from "./api.ts";

interface GraphClientDeps {
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  readonly accountId: AccountId;
}

interface GraphCall {
  readonly url: string;
  readonly prefer?: string;
  readonly signal: CancelSignal;
}

/** A call with a body is a POST. */
interface GraphRequest extends GraphCall {
  readonly body?: string;
  readonly cost?: number;
}

/** 404 means the item is gone and 410 that the sync state is, whatever status Graph sent it with. */
interface GraphReply {
  readonly status: number;
  readonly json: unknown;
}

const EXPIRED_STATE = "syncstatenotfound";
// A few at a time, so a long list does not book its whole allowance before the first answer.
const AT_ONCE = 4;

function transportError(error: HttpClientError | RateLimited): MailProviderError {
  if (error instanceof RateLimited) return error;
  if (error.kind === "cancelled") return new Cancelled();
  if (error.kind === "blocked") return new ProviderFailed("Graph host is not allowed");
  return new Offline(error instanceof RequestFailedError && error.unsent);
}

function parsed(body: string): unknown {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

/** Graph will never accept this request, so asking again is no use. */
export class BadRequest extends RefusedForGood {}

function answer({ status, body }: HttpResponse): Result<GraphReply, MailProviderError> {
  if (status >= 200 && status < 300) return ok({ status, json: parsed(body) });
  const code = errorSchema.safeParse(parsed(body)).data?.error.code.toLowerCase();
  if (status === 410 || code === EXPIRED_STATE) return ok({ status: 410, json: null });
  if (status === 401 || status === 404) return ok({ status, json: null });
  const message = `Graph answered ${status}`;
  return err(status === 400 ? new BadRequest(message, status) : refusedByStatus(status, message));
}

export class GraphClient {
  constructor(private readonly deps: GraphClientDeps) {}

  /** One reply per message, in the order of the ids; `rest` follows the message's own URL. */
  async perMessage(
    ids: readonly string[],
    rest: string,
    signal: CancelSignal,
  ): Promise<Result<GraphReply, MailProviderError>[]> {
    const out: Result<GraphReply, MailProviderError>[] = [];
    for (let i = 0; i < ids.length; i += AT_ONCE) {
      const chunk = ids
        .slice(i, i + AT_ONCE)
        .map((id) =>
          this.get({ url: `${GRAPH_BASE}/messages/${encodeURIComponent(id)}${rest}`, signal }),
        );
      out.push(...(await Promise.all(chunk)));
    }
    return out;
  }

  /** One `$batch` call of at most 20 requests; it counts as that many against the rate limit. */
  batch(
    requests: readonly object[],
    signal: CancelSignal,
  ): AsyncResult<GraphReply, MailProviderError> {
    const body = JSON.stringify({ requests });
    return this.call({ url: `${GRAPH_ROOT}/$batch`, body, cost: requests.length, signal });
  }

  get(call: GraphCall): AsyncResult<GraphReply, MailProviderError> {
    return this.call(call);
  }

  private async call(call: GraphRequest): AsyncResult<GraphReply, MailProviderError> {
    if (call.signal.aborted) return err(new Cancelled());
    const first = await this.once(call, false);
    if (!first.ok || first.value.status !== 401) return first;
    const second = await this.once(call, true);
    if (second.ok && second.value.status === 401) return err(new AuthExpired());
    return second;
  }

  private async accessToken(
    signal: CancelSignal,
    refresh: boolean,
  ): AsyncResult<string, MailProviderError> {
    const { tokens } = this.deps;
    const token = refresh ? await tokens.refresh(signal) : await tokens.token(signal);
    if (token.ok) return ok(token.value.token);
    const error = token.error;
    // Without a token the request is never made.
    if (error instanceof Offline) return err(new Offline(true));
    if (error instanceof AuthExpired) return err(error);
    return err(new ProviderFailed("Could not get an access token"));
  }

  private async once(
    call: GraphRequest,
    refresh: boolean,
  ): AsyncResult<GraphReply, MailProviderError> {
    const token = await this.accessToken(call.signal, refresh);
    if (!token.ok) return token;
    const response = await this.deps.http.request({
      url: call.url,
      method: call.body === undefined ? "GET" : "POST",
      headers: {
        authorization: `Bearer ${token.value}`,
        prefer: call.prefer === undefined ? IMMUTABLE_IDS : `${IMMUTABLE_IDS}, ${call.prefer}`,
        ...(call.body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(call.body === undefined ? {} : { body: call.body }),
      ...(call.cost === undefined ? {} : { cost: call.cost }),
      signal: call.signal as AbortSignal,
      account: { id: this.deps.accountId },
    });
    if (!response.ok) return err(transportError(response.error));
    return answer(response.value);
  }
}
