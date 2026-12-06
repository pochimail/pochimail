/** Query keys for worker-backed data. Centralized so subscriptions can update the same caches without refetching. */
export const queryKeys = {
  /** Accounts that lost access, filled by worker events only (never invalidated: nothing could refetch it). */
  needsReauth: () => ["needs-reauth"] as const,
  appState: () => ["app", "state"] as const,
  accounts: () => ["accounts", "list"] as const,
  typeCounts: (accountIds: readonly string[]) => ["mailbox", "types", accountIds] as const,
  arrivals: (windows: readonly { accountId: string; since: number }[]) =>
    ["mailbox", "arrivals", windows] as const,
  unclassified: (accountIds: readonly string[]) => ["mailbox", "unclassified", accountIds] as const,
  topicCounts: (accountIds: readonly string[]) => ["mailbox", "topics", accountIds] as const,
  overview: (accountId?: string) => ["overview", accountId ?? "all"] as const,
  overviewMailbox: (accountId?: string) => ["overview", "mailbox", accountId ?? "all"] as const,
  overviewWeek: (accountId?: string) => ["overview", "week", accountId ?? "all"] as const,
  activity: (accountId?: string, show?: string) =>
    ["activity", accountId ?? "all", show ?? "all"] as const,
  /** Emails changed per day, under the activity root so every action refreshes it. */
  activityDays: (accountId?: string) => ["activity", "days", accountId ?? "all"] as const,
  /** Whether Pochi has applied anything yet, under the activity root so every action refreshes it. */
  activityStarted: (accountId?: string) => ["activity", "started", accountId ?? "all"] as const,
  /** One page walk of a section group's senders, by confidence. */
  senderPages: (type: string, accountIds: readonly string[], confidence: string) =>
    ["review", "senders", type, accountIds, confidence] as const,
  /** The senders an attention filter counts over every type, oldest first, for the Waiting on you sheet. */
  waiting: (filter: string, accountIds: readonly string[]) =>
    ["review", "waiting", filter, accountIds] as const,
  /** A section's totals per confidence. */
  section: (type: string, accountIds: readonly string[]) =>
    ["review", "section", type, accountIds] as const,
  /** The biggest senders of one account's type, for the map. */
  sectionMap: (type: string, accountId: string) => ["review", "map", type, accountId] as const,
  senderVolume: (accountId: string, type: string, senderKey: string) =>
    ["review", "volume", accountId, type, senderKey] as const,
  /** Live sender names: its own root, so refreshing the lists after an action never re-asks the provider. */
  senderNames: (accountId: string, messageIds: readonly string[]) =>
    ["sender-names", accountId, messageIds] as const,
  /** Without an account this is the prefix that invalidates every account's digest cache. */
  digest: (accountId?: string) =>
    accountId === undefined ? (["digest"] as const) : (["digest", accountId] as const),
  /** Every Documents read: the prefix that refreshes them after a save. */
  documents: () => ["documents"] as const,
  /** Reading attachments of mail not read yet: its own root, so refreshing the counts never restarts it. */
  documentsRead: (accountIds: readonly string[]) => ["document-reading", accountIds] as const,
  documentIssuers: (accountIds: readonly string[], kind: string, year: string | undefined) =>
    ["documents", "issuers", accountIds, kind, year ?? "newest"] as const,
  /** A drawn first page: its own root, so refreshing the counts never draws it again. */
  documentThumbnail: (accountId: string, id: string, width: number) =>
    ["document-thumbnail", accountId, id, width] as const,
  documentKinds: (accountIds: readonly string[]) => ["documents", "kinds", accountIds] as const,
  documentOtherTypes: (accountIds: readonly string[]) =>
    ["documents", "other-types", accountIds] as const,
  settings: () => ["settings"] as const,
  modelsStatus: () => ["models", "status"] as const,
  deviceName: () => ["device", "name"] as const,
  scanStatus: (accountIds: readonly string[]) => ["scan", "status", accountIds] as const,
  syncStatus: (accountIds: readonly string[]) => ["sync", "status", accountIds] as const,
  scanProgress: (accountId: string) => ["scan", "progress", accountId] as const,
};
