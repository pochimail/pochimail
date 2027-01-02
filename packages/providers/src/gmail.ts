import type { ProviderDeclaration } from "./declaration-types.ts";

export const gmail = {
  id: "gmail",
  name: "Gmail",
  menuName: "Gmail",
  accountName: "Gmail",
  vendor: "Google",
  accessPage: "myaccount.google.com/linkedapps",
  addresses: /@(gmail|googlemail)\.com$/iu,
  hosts: ["gmail.googleapis.com", "oauth2.googleapis.com"],
  // 6,000 units a minute per user: the burst and a minute of refill together.
  // https://developers.google.com/workspace/gmail/api/reference/quota
  quota: { capacity: 1_000, refillPerMinute: 5_000 },
  oauth: {
    id: "google",
    accountProvider: "gmail",
    clientIdEnv: "POCHIMAIL_GOOGLE_CLIENT_ID",
    clientSecretEnv: "POCHIMAIL_GOOGLE_CLIENT_SECRET",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    // `select_account` makes the page ask which account, so a second one can be added.
    authorizationParams: { access_type: "offline", prompt: "consent select_account" },
    scopes: {
      read: ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"],
      modify: ["openid", "email", "https://www.googleapis.com/auth/gmail.modify"],
    },
    mailScope: "https://www.googleapis.com/auth/gmail.modify",
  },
  webHosts: ["mail.google.com"],
} as const satisfies ProviderDeclaration;
