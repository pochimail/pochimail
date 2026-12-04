/** What a caught value is called, for a log line: the class of an Error, never its message. */
export const errorName = (cause: unknown): string =>
  cause instanceof Error ? cause.name : "unknown";
