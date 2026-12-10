export const errorName = (cause: unknown): string =>
  cause instanceof Error ? cause.name : "unknown";
