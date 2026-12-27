import { join } from "node:path";
import { type DemoScale, demoSwitches } from "#shared/demo.ts";
import { e2eSeamEnv } from "#shared/e2e-seam.ts";

declare const __POCHIMAIL_GOOGLE_CLIENT__: Readonly<Record<string, string>> | undefined;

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
      ...(env.POCHIMAIL_GOOGLE_CLIENT_ID === undefined &&
      typeof __POCHIMAIL_GOOGLE_CLIENT__ !== "undefined"
        ? __POCHIMAIL_GOOGLE_CLIENT__
        : {}),
      ...pick(env, [
        "POCHIMAIL_GOOGLE_CLIENT_ID",
        "POCHIMAIL_GOOGLE_CLIENT_SECRET",
        "POCHIMAIL_MICROSOFT_CLIENT_ID",
      ]),
    }),
  };
};
