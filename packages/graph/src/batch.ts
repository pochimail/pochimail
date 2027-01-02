import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { CancelSignal } from "@pochimail/kernel/common";
import { AuthExpired, Cancelled, ProviderFailed, RateLimited } from "@pochimail/kernel/errors";
import type { Sleep } from "@pochimail/net/egress/rate-limit";
import { batchSchema, IMMUTABLE_IDS } from "./api.ts";
import type { GraphClient } from "./client.ts";

const BATCH_MAX = 20;
const MAX_ATTEMPTS = 3;
const MAX_WAIT_MS = 60_000;

export interface BatchItem {
  readonly method: "GET" | "POST" | "PATCH";
  /** Relative to the Graph root. */
  readonly url: string;
  readonly body?: object;
}

interface BatchOutcome {
  /** In the order of the items; null where the request did not succeed. */
  readonly replies: readonly ({ readonly body: unknown } | null)[];
  readonly error: MailProviderError | null;
}

interface Round {
  readonly throttled: number[];
  readonly waitMs: number;
  readonly error: MailProviderError | null;
}

const itemError = (status: number | undefined): MailProviderError => {
  if (status === 401) return new AuthExpired();
  if (status === 404) return new ProviderFailed("A message no longer exists", status);
  return new ProviderFailed(
    `Graph answered ${status ?? "nothing"} for a request of a batch`,
    status,
  );
};

const request = (item: BatchItem, index: number) => ({
  id: String(index),
  method: item.method,
  url: item.url,
  headers: {
    prefer: IMMUTABLE_IDS,
    ...(item.body === undefined ? {} : { "content-type": "application/json" }),
  },
  ...(item.body === undefined ? {} : { body: item.body }),
});

const retryAfterMs = (headers: Readonly<Record<string, string>> = {}): number => {
  const value = Object.entries(headers).find(([name]) => name.toLowerCase() === "retry-after")?.[1];
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0;
};

export class GraphBatch {
  constructor(
    private readonly client: GraphClient,
    private readonly sleep: Sleep,
  ) {}

  /** Stops after the first chunk with a failure. */
  async send(items: readonly BatchItem[], signal: CancelSignal): Promise<BatchOutcome> {
    const replies: ({ body: unknown } | null)[] = items.map(() => null);
    for (let start = 0; start < items.length; start += BATCH_MAX) {
      const chunk = items.slice(start, start + BATCH_MAX).map((_, i) => start + i);
      const error = await this.chunk(items, chunk, replies, signal);
      if (error !== null) return { replies, error };
    }
    return { replies, error: null };
  }

  /** A throttled request is retried on its own. */
  private async chunk(
    items: readonly BatchItem[],
    chunk: readonly number[],
    replies: ({ body: unknown } | null)[],
    signal: CancelSignal,
  ): Promise<MailProviderError | null> {
    let pending = chunk;
    let failure: MailProviderError | null = null;
    for (let attempt = 1; ; attempt++) {
      const round = await this.round(items, pending, replies, signal);
      failure ??= round.error;
      pending = round.throttled;
      if (pending.length === 0) return failure;
      const waitMs = round.waitMs || 1000 * 2 ** (attempt - 1);
      if (attempt === MAX_ATTEMPTS || waitMs > MAX_WAIT_MS)
        return new RateLimited({ retryAfterMs: waitMs });
      if (!(await this.sleep(waitMs, signal))) return new Cancelled();
    }
  }

  private async round(
    items: readonly BatchItem[],
    pending: readonly number[],
    replies: ({ body: unknown } | null)[],
    signal: CancelSignal,
  ): Promise<Round> {
    const sent = pending.map((index) => request(items[index] as BatchItem, index));
    const reply = await this.client.batch(sent, signal);
    if (!reply.ok) return { throttled: [], waitMs: 0, error: reply.error };
    const parsed = batchSchema.safeParse(reply.value.json);
    if (!parsed.success)
      return { throttled: [], waitMs: 0, error: new ProviderFailed("Unexpected Graph batch") };
    const answers = new Map(parsed.data.responses.map((r) => [r.id, r]));
    const throttled: number[] = [];
    let waitMs = 0;
    let error: MailProviderError | null = null;
    for (const index of pending) {
      const answer = answers.get(String(index));
      if (answer !== undefined && answer.status >= 200 && answer.status < 300)
        replies[index] = { body: answer.body };
      else if (answer?.status === 429) {
        throttled.push(index);
        waitMs = Math.max(waitMs, retryAfterMs(answer.headers));
      } else error ??= itemError(answer?.status);
    }
    return { throttled, waitMs, error };
  }
}
