import type { ProviderDeclaration } from "#providers/declaration-types.ts";

export const graph = {
  id: "graph",
  name: "Outlook",
  menuName: "Outlook",
  accountName: "Outlook",
  vendor: "Microsoft",
  addresses: /@((outlook|hotmail|live)(\.[a-z]{2,3}){1,2}|msn\.com)$/iu,
  hiddenUntilConfigured: true,
  hosts: ["graph.microsoft.com", "login.microsoftonline.com"],
  quota: { capacity: 1_000, refillPerMinute: 1_000 },
  oauth: {
    id: "microsoft",
    accountProvider: "graph",
    clientIdEnv: "POCHIMAIL_MICROSOFT_CLIENT_ID",
    authorizeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    revokeUrl: null,
    authorizationParams: { response_mode: "query", prompt: "select_account" },
    scopes: {
      read: ["openid", "offline_access", "User.Read", "Mail.Read"],
      modify: ["openid", "offline_access", "User.Read", "Mail.ReadWrite"],
    },
    mailScope: "Mail.ReadWrite",
  },
  // Work or school accounts, then personal ones.
  webHosts: ["outlook.office365.com", "outlook.office.com", "outlook.live.com"],
} as const satisfies ProviderDeclaration;
