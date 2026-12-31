import { isReleaseBuild } from "./signing-mode.ts";

const NAMES = [
  "POCHIMAIL_GOOGLE_CLIENT_ID",
  "POCHIMAIL_GOOGLE_CLIENT_SECRET",
  "POCHIMAIL_MICROSOFT_CLIENT_ID",
] as const;

export const oauthClientDefine = (
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string> => {
  const baked = Object.fromEntries(
    NAMES.flatMap((name) => {
      const value = env[name]?.trim();
      return value ? [[name, value] as const] : [];
    }),
  );
  const tagged = isReleaseBuild(env) && env["GITHUB_REF_TYPE"] === "tag";
  const missing = NAMES.filter((name) => baked[name] === undefined);
  if (tagged && missing.length > 0)
    throw new Error(
      `A tagged release cannot sign in to Gmail or Outlook: missing ${missing.join(", ")} (docs/release.md).`,
    );
  return { __POCHIMAIL_OAUTH_CLIENTS__: JSON.stringify(baked) };
};
