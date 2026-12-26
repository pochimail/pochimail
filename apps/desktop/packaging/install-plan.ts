import { join } from "node:path";
import { builtAssets, RELEASE_ASSETS, type ReleaseOs } from "./release-assets.ts";
import type { Command } from "./signature-plan.ts";

export type Install = {
  readonly artifact: string;
  readonly setup: readonly Command[];
  readonly binary: string;
  readonly signatureTarget: string | undefined;
  readonly env: Readonly<Record<string, string>>;
  readonly teardown: readonly Command[];
};

const bash = (script: string): Command => ({ file: "bash", args: ["-c", script] });

export const installPlan = (
  os: ReleaseOs,
  arch: string,
  artifactDir: string,
  root: string,
): Install[] => {
  const path = (name: string): string => join(artifactDir, name);
  if (os === "mac") {
    const [dmg] = builtAssets(os, arch);
    if (dmg === undefined) throw new Error(`No macOS installer for ${arch}`);
    const mount = join(root, "mount");
    const app = join(root, "Pochimail.app");
    return [
      {
        artifact: dmg,
        setup: [
          { file: "mkdir", args: [mount] },
          {
            file: "hdiutil",
            args: ["attach", "-nobrowse", "-readonly", "-mountpoint", mount, path(dmg)],
          },
          { file: "ditto", args: [join(mount, "Pochimail.app"), app] },
          { file: "hdiutil", args: ["detach", "-force", mount] },
        ],
        binary: join(app, "Contents", "MacOS", "Pochimail"),
        signatureTarget: app,
        env: {},
        teardown: [],
      },
    ];
  }
  if (os === "windows") {
    const [installer] = RELEASE_ASSETS.windows;
    const dir = join(root, "Pochimail");
    return [
      {
        artifact: installer,
        setup: [{ file: path(installer), args: ["/S", `/D=${dir}`] }],
        binary: join(dir, "Pochimail.exe"),
        signatureTarget: path(installer),
        env: {},
        teardown: [],
      },
    ];
  }
  const [appImage, deb, rpm] = RELEASE_ASSETS.linux;
  const installed = "/opt/Pochimail/pochimail";
  return [
    {
      artifact: appImage,
      setup: [{ file: "chmod", args: ["+x", path(appImage)] }],
      binary: path(appImage),
      signatureTarget: undefined,
      env: { APPIMAGE_EXTRACT_AND_RUN: "1" },
      teardown: [],
    },
    {
      artifact: deb,
      setup: [{ file: "sudo", args: ["apt-get", "install", "-y", path(deb)] }],
      binary: installed,
      signatureTarget: undefined,
      env: {},
      teardown: [bash(`sudo apt-get remove -y "$(dpkg-deb -f '${path(deb)}' Package)"`)],
    },
    {
      artifact: rpm,
      setup: [{ file: "sudo", args: ["rpm", "-i", "--nodeps", "--nosignature", path(rpm)] }],
      binary: installed,
      signatureTarget: undefined,
      env: {},
      teardown: [bash(`sudo rpm -e --nodeps "$(rpm -qp --qf '%{NAME}' '${path(rpm)}')"`)],
    },
  ];
};
