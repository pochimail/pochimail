import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

export type SigningMode = "signed" | "unsigned" | "invalid";
export type SigningOs = "mac" | "windows";

export type SigningStatus = { readonly mode: SigningMode; readonly missing: readonly string[] };

export const SIGNING_SECRETS: Readonly<Record<SigningOs, readonly string[]>> = {
  mac: ["CSC_LINK", "CSC_KEY_PASSWORD", "APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID"],
  windows: [
    "AZURE_TENANT_ID",
    "AZURE_CLIENT_ID",
    "AZURE_CLIENT_SECRET",
    "AZURE_TS_ENDPOINT",
    "AZURE_TS_ACCOUNT",
    "AZURE_TS_PROFILE",
    "AZURE_TS_PUBLISHER",
  ],
};

type Env = Readonly<Record<string, string | undefined>>;

export const isReleaseBuild = (env: Env): boolean => env["POCHIMAIL_RELEASE_BUILD"] === "1";

export const signingStatus = (os: SigningOs, env: Env): SigningStatus => {
  const names = SIGNING_SECRETS[os];
  const missing = names.filter((name) => (env[name] ?? "") === "");
  if (missing.length === 0) return { mode: "signed", missing };
  return { mode: missing.length === names.length ? "unsigned" : "invalid", missing };
};

export const signingFor = (os: SigningOs, env: Env): SigningStatus =>
  isReleaseBuild(env) ? signingStatus(os, env) : { mode: "unsigned", missing: [] };

export const signingRecordOf = (releaseDir: string, os: SigningOs): string =>
  join(releaseDir, `signing-${os}.txt`);

export const recordedSigningMode = (releaseDir: string, os: SigningOs, env: Env): SigningMode =>
  isReleaseBuild(env)
    ? z
        .enum(["signed", "unsigned"])
        .parse(readFileSync(signingRecordOf(releaseDir, os), "utf8").trim())
    : "unsigned";

const OS_LABEL: Record<SigningOs, string> = { mac: "macOS", windows: "Windows" };

export const signingLine = (os: SigningOs, status: SigningStatus): string => {
  const label = OS_LABEL[os];
  if (status.mode === "signed") return `${label} signing enabled: all secrets are set`;
  if (status.mode === "unsigned")
    return `${label} signing skipped: secrets not set, building an unsigned app`;
  return `${label} signing misconfigured: missing ${status.missing.join(", ")}`;
};
