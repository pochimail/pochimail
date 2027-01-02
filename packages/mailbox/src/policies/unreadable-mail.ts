import { ProviderFailed } from "@pochimail/kernel/errors";

export const readFailed = (read: number, refused: number): boolean => read === 0 && refused > 1;

/** The provider will never hand this one over: asking again is no use, so a read may leave it out. */
export class RefusedForGood extends ProviderFailed {}

// A server error or a timeout passes by itself; these do not.
const FOR_GOOD: ReadonlySet<number> = new Set([400, 403, 410, 422]);

export const refusedByStatus = (status: number, message: string): ProviderFailed =>
  FOR_GOOD.has(status) ? new RefusedForGood(message) : new ProviderFailed(message);
