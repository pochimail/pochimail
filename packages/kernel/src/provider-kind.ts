export const PROVIDER_KINDS = ["gmail", "graph", "imap"] as const;
export type ProviderKind = (typeof PROVIDER_KINDS)[number];
