import { OAUTH_CONFIGS, PROVIDERS } from "@pochimail/providers/registry";
import { isReleaseBuild } from "./signing-mode.ts";

const NAMES = OAUTH_CONFIGS.flatMap(({ clientIdEnv, clientSecretEnv }) =>
  clientSecretEnv === undefined ? [clientIdEnv] : [clientIdEnv, clientSecretEnv],
);

const BROWSER_SIGN_INS = PROVIDERS.filter(({ oauth }) => oauth !== undefined)
  .map(({ name }) => name)
  .join(" or ");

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
      `A tagged release cannot sign in to ${BROWSER_SIGN_INS}: missing ${missing.join(", ")} (docs/release.md).`,
    );
  return { __POCHIMAIL_OAUTH_CLIENTS__: JSON.stringify(baked) };
};
