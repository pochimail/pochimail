/** The mail providers v1 talks to; accounts store one per row and net keys its limits and sign-in by it. */
export const PROVIDER_KINDS = ["gmail", "graph"] as const;
export type ProviderKind = (typeof PROVIDER_KINDS)[number];
