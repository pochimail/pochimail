import type { OAuthProviderConfig } from "@pochimail/net/oauth/providers";

/** Shaped like the app's registrations; adapter tests must not import the app. */
export const SAMPLE_HOSTS: readonly string[] = [
  "gmail.googleapis.com",
  "oauth2.googleapis.com",
  "graph.microsoft.com",
  "login.microsoftonline.com",
];

export const SAMPLE_OAUTH: Readonly<Record<"google" | "microsoft", OAuthProviderConfig>> = {
  google: {
    id: "google",
    accountProvider: "gmail",
    clientIdEnv: "POCHIMAIL_GOOGLE_CLIENT_ID",
    clientSecretEnv: "POCHIMAIL_GOOGLE_CLIENT_SECRET",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    authorizationParams: { access_type: "offline", prompt: "consent select_account" },
    scopes: {
      read: ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"],
      modify: ["openid", "email", "https://www.googleapis.com/auth/gmail.modify"],
    },
  },
  microsoft: {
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
  },
};
