import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { AuthExpired, ProviderFailed } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { refusedByStatus } from "@pochimail/mailbox/policies/unreadable-mail";
import { createBearerSender } from "@pochimail/net/egress/bearer-request";
import type { HttpResponse } from "@pochimail/net/egress/http-client";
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

export class GmailClient {
  private readonly send: ReturnType<typeof createBearerSender>;

  constructor(deps: GmailClientDeps) {
    this.send = createBearerSender({ ...deps, blockedMessage: "Gmail host is not allowed" });
  }

  call(call: GmailCall): AsyncResult<GmailReply, MailProviderError> {
    return this.send(
      {
        url: urlOf(call),
        method: call.method ?? "GET",
        ...(call.body === undefined
          ? {}
          : { headers: { "content-type": "application/json" }, body: JSON.stringify(call.body) }),
        signal: call.signal,
        cost: call.cost,
      },
      answer,
    );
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
