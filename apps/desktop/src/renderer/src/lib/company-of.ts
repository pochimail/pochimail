/** The company a sender row stands for: a person at a free mail host is none. */
export const companyOf = (row: {
  readonly senderKey: string;
  readonly domain: string | null;
}): string | undefined => (row.senderKey.startsWith("d:") ? (row.domain ?? undefined) : undefined);
