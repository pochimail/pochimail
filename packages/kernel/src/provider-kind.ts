export const PROVIDER_KINDS = ["gmail", "graph"] as const;
export type ProviderKind = (typeof PROVIDER_KINDS)[number];
