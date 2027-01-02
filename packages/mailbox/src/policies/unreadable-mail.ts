import { ProviderFailed } from "@pochimail/kernel/errors";

export const readFailed = (read: number, refused: number): boolean => read === 0 && refused > 1;

/** The provider will never hand this one over: asking again is no use, so a read may leave it out. */
export class RefusedForGood extends ProviderFailed {}

/** The provider's server failed on the request, still after the retries. */
export class ServerFailed extends ProviderFailed {}

/**
 * A message the server keeps failing on is left out only while it answers for the rest of the page.
 * Where most fail, the server or the account is in trouble and nothing is left out.
 */
export const serverFailureHolds = (answered: number, failed: number): boolean => failed > answered;

// These will not change on a second try.
const FOR_GOOD: ReadonlySet<number> = new Set([400, 403, 410, 422]);

// The statuses `net` retries; 503 is a throttle there.
const SERVER_FAILURE: ReadonlySet<number> = new Set([500, 502, 504]);

export function refusedByStatus(status: number, message: string): ProviderFailed {
  if (FOR_GOOD.has(status)) return new RefusedForGood(message, status);
  return SERVER_FAILURE.has(status)
    ? new ServerFailed(message, status)
    : new ProviderFailed(message, status);
}
