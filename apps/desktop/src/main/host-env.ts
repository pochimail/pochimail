import { join } from "node:path";
import { type DemoScale, demoSwitches } from "#shared/demo.ts";
import { e2eSeamEnv } from "#shared/e2e-seam.ts";

declare const __POCHIMAIL_OAUTH_CLIENTS__: Readonly<Record<string, string>> | undefined;

export const MODELS_DIR = "models";

const SYSTEM_ENV = [
  "PATH",
  "HOME",
  "TMPDIR",
  "TMP",
  "TEMP",
  "SystemRoot",
  "LANG",
  "LC_ALL",
] as const;

const pick = (
  env: Readonly<Record<string, string | undefined>>,
  names: readonly string[],
): Record<string, string> =>
  Object.fromEntries(
    names.flatMap((name) => {
      const value = env[name];
      return value === undefined ? [] : [[name, value] as const];
    }),
  );

/** A developer's own Google id drops the baked Google pair: an id never goes with another's secret. */
const bakedClients = (
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string> => {
  if (typeof __POCHIMAIL_OAUTH_CLIENTS__ === "undefined") return {};
  const { POCHIMAIL_GOOGLE_CLIENT_ID, POCHIMAIL_GOOGLE_CLIENT_SECRET, ...others } =
    __POCHIMAIL_OAUTH_CLIENTS__;
  return env.POCHIMAIL_GOOGLE_CLIENT_ID === undefined ? __POCHIMAIL_OAUTH_CLIENTS__ : others;
};

export const hostEnvironments = (
  demo: DemoScale | undefined,
  env: Readonly<Record<string, string | undefined>>,
  userData?: string,
): {
  readonly demoEnv: Record<string, string>;
  readonly workerEnv: () => Record<string, string>;
} => {
  const demoEnv = {
    ...pick(env, SYSTEM_ENV),
    ...demoSwitches(demo, env),
    ...(demo === undefined && userData !== undefined
      ? { POCHIMAIL_MODELS_DIR: join(userData, MODELS_DIR) }
      : {}),
    ...e2eSeamEnv(env),
  };
  return {
    demoEnv,
    workerEnv: () => ({
      ...demoEnv,
      ...bakedClients(env),
      ...pick(env, [
        "POCHIMAIL_GOOGLE_CLIENT_ID",
        "POCHIMAIL_GOOGLE_CLIENT_SECRET",
        "POCHIMAIL_MICROSOFT_CLIENT_ID",
      ]),
    }),
  };
};
