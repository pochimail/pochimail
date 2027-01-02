import type { CancelSignal } from "@pochimail/kernel/common";
import {
  AuthExpired,
  Cancelled,
  Offline,
  type ProviderError,
  ProviderFailed,
  RateLimited,
} from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { AccessTokenSource } from "../oauth/ports.ts";
import {
  type HttpClientError,
  type HttpRequest,
  type HttpResponse,
  RequestFailedError,
} from "./http-client.ts";
import type { RateLimitedClient } from "./rate-limit.ts";

interface BearerDeps {
  readonly http: RateLimitedClient;
  readonly tokens: AccessTokenSource;
  readonly account: { readonly id: AccountId };
  /** What to say when the allow-list stops a request. */
  readonly blockedMessage: string;
}

interface BearerRequest extends Omit<HttpRequest, "signal"> {
  readonly cost?: number;
  readonly signal: CancelSignal;
}

type Failure = ProviderError | Cancelled;

const transportError = (error: HttpClientError | RateLimited, blocked: string): Failure => {
  if (error instanceof RateLimited) return error;
  if (error.kind === "cancelled") return new Cancelled();
  if (error.kind === "blocked") return new ProviderFailed(blocked);
  return new Offline(error instanceof RequestFailedError && error.unsent);
};

/** Sends with the account's access token, and once more with a fresh one if the answer is 401. */
export const createBearerSender = (deps: BearerDeps) => {
  const accessToken = async (
    signal: CancelSignal,
    refresh: boolean,
  ): Promise<Result<string, Failure>> => {
    const token = await (refresh ? deps.tokens.refresh(signal) : deps.tokens.token(signal));
    if (token.ok) return ok(token.value.token);
    // Without a token the request is never made.
    if (token.error instanceof Offline) return err(new Offline(true));
    if (token.error instanceof AuthExpired) return err(token.error);
    return err(new ProviderFailed("Could not get an access token"));
  };
  return async <R extends { readonly status: number }>(
    request: BearerRequest,
    answer: (response: HttpResponse) => Result<R, Failure>,
  ): Promise<Result<R, Failure>> => {
    const once = async (refresh: boolean): Promise<Result<R, Failure>> => {
      const token = await accessToken(request.signal, refresh);
      if (!token.ok) return token;
      const response = await deps.http.request({
        ...request,
        headers: { authorization: `Bearer ${token.value}`, ...request.headers },
        signal: request.signal as AbortSignal,
        account: deps.account,
      });
      if (!response.ok) return err(transportError(response.error, deps.blockedMessage));
      return answer(response.value);
    };
    if (request.signal.aborted) return err(new Cancelled());
    const first = await once(false);
    if (!first.ok || first.value.status !== 401) return first;
    const second = await once(true);
    if (second.ok && second.value.status === 401) return err(new AuthExpired());
    return second;
  };
};
