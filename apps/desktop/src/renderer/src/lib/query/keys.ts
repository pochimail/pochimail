export const queryRoots = {
  review: ["review"],
  mailbox: ["mailbox"],
  overview: ["overview"],
  overviewAsk: ["overview", "ask"],
  connectionLists: ["overview", "connections", "list"],
  activity: ["activity"],
  scan: ["scan"],
  scanStatus: ["scan", "status"],
  syncStatus: ["sync", "status"],
} as const;

type Narrowed = {
  readonly mark?: string;
  readonly search?: string;
  readonly unopened?: readonly string[];
};

export const queryKeys = {
  storageStatus: () => ["storage", "status"] as const,
  updateState: () => ["updates", "state"] as const,
  needsReauth: () => ["needs-reauth"] as const,
  appState: () => ["app", "state"] as const,
  storageState: () => ["storage", "state"] as const,
  accounts: () => ["accounts", "list"] as const,
  providers: () => ["accounts", "providers"] as const,
  openableEmail: (accountIds: readonly string[]) => ["accounts", "openable", accountIds] as const,
  senderMail: (domain: string, accountIds: readonly string[]) =>
    ["mail", "sender", domain, accountIds] as const,
  passwordServer: (accountId: string) => ["accounts", "password-server", accountId] as const,
  passwordPreset: (address: string) => ["accounts", "password-preset", address] as const,
  typeCounts: (accountIds: readonly string[]) => ["mailbox", "types", accountIds] as const,
  arrivals: (windows: readonly { accountId: string; since: number }[]) =>
    ["mailbox", "arrivals", windows] as const,
  unclassified: (accountIds: readonly string[]) => ["mailbox", "unclassified", accountIds] as const,
  topicCounts: (accountIds: readonly string[]) => ["mailbox", "topics", accountIds] as const,
  overview: (accountId?: string) => ["overview", accountId ?? "all"] as const,
  overviewMailbox: (accountId?: string) => ["overview", "mailbox", accountId ?? "all"] as const,
  overviewAsk: (accountId?: string) => [...queryRoots.overviewAsk, accountId ?? "all"] as const,
  overviewWeek: (accountId?: string) => ["overview", "week", accountId ?? "all"] as const,
  connections: (kind: string, closed: boolean, accountId?: string, narrowed?: Narrowed) =>
    [...queryRoots.connectionLists, accountId ?? "all", kind, closed, narrowed ?? {}] as const,
  connectionCounts: (accountId?: string) =>
    ["overview", "connections", accountId ?? "all", "counts"] as const,
  connectionHistory: (domain: string, accountId?: string) =>
    ["overview", "connections", accountId ?? "all", "history", domain] as const,
  activity: (accountId?: string, show?: string) =>
    ["activity", accountId ?? "all", show ?? "all"] as const,
  followedSenders: (accountId?: string) => ["activity", "senders", accountId ?? "all"] as const,
  activityDetail: (id: string, accountId?: string) =>
    ["activity", "detail", id, accountId ?? "all"] as const,
  activityStarted: (accountId?: string) => ["activity", "started", accountId ?? "all"] as const,
  senderPages: (type: string, accountIds: readonly string[], confidence: string) =>
    ["review", "senders", type, accountIds, confidence] as const,
  companySenders: (domain: string, accountIds: readonly string[]) =>
    ["review", "senders", "company", domain, accountIds] as const,
  waiting: (filter: string, accountIds: readonly string[]) =>
    ["review", "waiting", filter, accountIds] as const,
  section: (type: string, accountIds: readonly string[]) =>
    ["review", "section", type, accountIds] as const,
  senderVolume: (accountId: string, type: string, senderKey: string) =>
    ["review", "volume", accountId, type, senderKey] as const,
  senderNames: (accountId: string, messageIds: readonly string[]) =>
    ["sender-names", accountId, messageIds] as const,
  digest: (accountId?: string) =>
    accountId === undefined ? (["digest"] as const) : (["digest", accountId] as const),
  documents: () => ["documents"] as const,
  documentKinds: (accountIds: readonly string[]) => ["documents", "kinds", accountIds] as const,
  documentOtherTypes: (accountIds: readonly string[]) =>
    ["documents", "other-types", accountIds] as const,
  documentFiles: (accountIds: readonly string[], of: { kind?: string; domain?: string }) =>
    ["documents", "files", accountIds, of] as const,
  settings: () => ["settings"] as const,
  modelsStatus: () => ["models", "status"] as const,
  scanStatus: (accountIds: readonly string[]) => ["scan", "status", accountIds] as const,
  syncStatus: (accountIds: readonly string[]) => ["sync", "status", accountIds] as const,
  readingAccounts: (accountIds: readonly string[]) => ["reading", "accounts", accountIds] as const,
  readingCount: (accountId: string) => ["reading", "count", accountId] as const,
  scanProgress: (accountId: string) => ["scan", "progress", accountId] as const,
};
