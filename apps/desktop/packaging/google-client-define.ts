import { isReleaseBuild } from "./signing-mode.ts";

const NAMES = ["POCHIMAIL_GOOGLE_CLIENT_ID", "POCHIMAIL_GOOGLE_CLIENT_SECRET"] as const;

export const googleClientDefine = (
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
      `A tagged release cannot sign in to Gmail: missing ${missing.join(", ")} (docs/release.md).`,
    );
  return { __POCHIMAIL_GOOGLE_CLIENT__: JSON.stringify(baked) };
};
