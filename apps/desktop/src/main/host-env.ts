import { join } from "node:path";
import { OAUTH_CONFIGS } from "@pochimail/providers/registry";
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

const CLIENT_NAMES = OAUTH_CONFIGS.flatMap(({ clientIdEnv, clientSecretEnv }) =>
  clientSecretEnv === undefined ? [clientIdEnv] : [clientIdEnv, clientSecretEnv],
);

/** A developer's own id drops the baked pair: an id never goes with another's secret. */
const bakedClients = (
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string> => {
  if (typeof __POCHIMAIL_OAUTH_CLIENTS__ === "undefined") return {};
  const replaced = new Set(
    OAUTH_CONFIGS.filter(({ clientIdEnv }) => env[clientIdEnv] !== undefined).flatMap(
      ({ clientIdEnv, clientSecretEnv = clientIdEnv }) => [clientIdEnv, clientSecretEnv],
    ),
  );
  return Object.fromEntries(
    Object.entries(__POCHIMAIL_OAUTH_CLIENTS__).filter(([name]) => !replaced.has(name)),
  );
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
      ...pick(env, CLIENT_NAMES),
    }),
  };
};
