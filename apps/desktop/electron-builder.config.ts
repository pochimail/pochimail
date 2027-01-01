import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Configuration } from "electron-builder";
import { applyFuses } from "./packaging/apply-fuses.ts";
import { RELEASE_ASSETS } from "./packaging/release-assets.ts";
import { signingFor } from "./packaging/signing-mode.ts";
import { sourceBuildOnly } from "./packaging/source-build-only.ts";

const rootManifest = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "..", "package.json"), "utf8"),
) as { repository: { url: string } };
const homepage = rootManifest.repository.url.replace(/^git\+/, "").replace(/\.git$/, "");

const linuxExecutableName = "pochimail";

// Every package that carries third-party notices ships them.
const packagesDir = join(import.meta.dirname, "..", "..", "packages");
const notices = readdirSync(packagesDir)
  .filter((name) => existsSync(join(packagesDir, name, "NOTICE")))
  .map((name) => ({ from: `../../packages/${name}/NOTICE`, to: `notices/${name}.txt` }));

const driverPrebuilds = "node_modules/better-sqlite3-multiple-ciphers/prebuilds";
const onlyPrebuild = (os: string): string[] => [`!${driverPrebuilds}/!(${os}-\${arch}).node`];

const runtimeBinaries = "node_modules/onnxruntime-node/bin/napi-v6";
const onlyRuntime = (os: string): string[] => [
  `!${runtimeBinaries}/!(${os})/**`,
  `!${runtimeBinaries}/${os}/!(\${arch})/**`,
];

// node-llama-cpp installs its Apple silicon package on Intel Macs too.
const onlyLlama = "!node_modules/@node-llama-cpp/mac-!(${arch}|${arch}-*)/**";

const entitlements = "build/entitlements.mac.plist";

const required = (env: NodeJS.ProcessEnv, name: string): string => env[name] ?? "";

export const buildConfig = (env: NodeJS.ProcessEnv): Configuration => {
  const mac = signingFor("mac", env);
  const windows = signingFor("windows", env);
  for (const status of [mac, windows])
    if (status.mode === "invalid")
      throw new Error(`Signing secrets are only partly set: missing ${status.missing.join(", ")}`);

  return {
    appId: "com.pochimail.desktop",
    productName: "Pochimail",
    directories: { buildResources: "build", output: "release" },
    files: [
      "out/**",
      "package.json",
      "!node_modules/onnxruntime-web/**",
      "!node_modules/node-llama-cpp/llama/gitRelease.bundle",
      "!node_modules/@node-llama-cpp/*-cuda*/**",
      "!node_modules/@node-llama-cpp/*-vulkan*/**",
      ...sourceBuildOnly.map((name) => `!node_modules/${name}/**`),
    ],
    asarUnpack: [
      "**/node_modules/better-sqlite3-multiple-ciphers/prebuilds/*.node",
      "**/node_modules/onnxruntime-node/bin/**",
      "**/node_modules/@node-llama-cpp/*/bins/**",
      "**/node_modules/@img/*/lib/**",
    ],
    extraMetadata: { homepage },
    asar: true,
    extraResources: [{ from: "resources/tray", to: "tray" }, ...notices],
    npmRebuild: true,
    afterPack: async (context) => {
      await applyFuses({
        platform: context.electronPlatformName,
        appOutDir: context.appOutDir,
        productFilename: context.packager.appInfo.productFilename,
        executableName: linuxExecutableName,
      });
    },
    mac: {
      category: "public.app-category.productivity",
      icon: "build/icon.icns",
      // No arch: each Mac builds for its own processor, so the installed native packages match.
      target: [{ target: "dmg" }],
      // No Dock icon until the app asks for one, so a hidden launch never shows it (ADR 0028).
      extendInfo: { LSUIElement: true },
      ...(mac.mode === "signed"
        ? {
            hardenedRuntime: true,
            notarize: true,
            entitlements,
            entitlementsInherit: entitlements,
          }
        : { identity: null }),
      files: [...onlyPrebuild("darwin"), ...onlyRuntime("darwin"), onlyLlama],
    },
    dmg: { artifactName: "Pochimail-mac-${arch}.dmg", writeUpdateInfo: false },
    win: {
      icon: "build/icon.ico",
      target: [{ target: "nsis", arch: "x64" }],
      files: [...onlyPrebuild("win32"), ...onlyRuntime("win32")],
      ...(windows.mode === "signed"
        ? {
            azureSignOptions: {
              publisherName: required(env, "AZURE_TS_PUBLISHER"),
              endpoint: required(env, "AZURE_TS_ENDPOINT"),
              codeSigningAccountName: required(env, "AZURE_TS_ACCOUNT"),
              certificateProfileName: required(env, "AZURE_TS_PROFILE"),
            },
          }
        : {}),
    },
    nsis: { artifactName: RELEASE_ASSETS.windows[0], differentialPackage: false },
    linux: {
      icon: "build/icons",
      executableName: linuxExecutableName,
      category: "Office",
      maintainer: "Pochimail contributors <noreply@users.noreply.github.com>",
      target: ["AppImage", "deb", "rpm"],
      files: [...onlyPrebuild("linux"), ...onlyRuntime("linux")],
    },
    appImage: { artifactName: RELEASE_ASSETS.linux[0] },
    deb: { artifactName: RELEASE_ASSETS.linux[1] },
    rpm: { artifactName: RELEASE_ASSETS.linux[2] },
  };
};

export default buildConfig(process.env);
