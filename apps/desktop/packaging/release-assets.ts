import { createHash } from "node:crypto";
import { join } from "node:path";

export const RELEASE_ASSETS = {
  mac: ["Pochimail-mac-arm64.dmg", "Pochimail-mac-x64.dmg"],
  windows: ["Pochimail-win-x64.exe"],
  linux: [
    "Pochimail-linux-x86_64.AppImage",
    "Pochimail-linux-amd64.deb",
    "Pochimail-linux-x86_64.rpm",
  ],
} as const;

export type ReleaseOs = keyof typeof RELEASE_ASSETS;

export const signingRecordOf = (releaseDir: string, os: keyof SigningModes): string =>
  join(releaseDir, `signing-${os}.txt`);

export const releaseOsOf = (platform: string): ReleaseOs => {
  const os = ({ darwin: "mac", win32: "windows", linux: "linux" } as const)[
    platform as "darwin" | "win32" | "linux"
  ];
  if (os === undefined) throw new Error(`Unsupported platform for a release: ${platform}`);
  return os;
};

// A macOS job builds only the dmg of its own processor.
export const builtAssets = (os: ReleaseOs, arch: string): string[] =>
  RELEASE_ASSETS[os].filter((name) => os !== "mac" || name.endsWith(`-${arch}.dmg`));

// The folder electron-builder leaves the unpacked app in.
export const unpackedDirOf = (os: ReleaseOs, arch: string): string =>
  ({
    mac: arch === "x64" ? "mac" : `mac-${arch}`,
    windows: "win-unpacked",
    linux: "linux-unpacked",
  })[os];

export const allReleaseAssets = (): string[] => Object.values(RELEASE_ASSETS).flat();

export const versionFromTag = (tag: string): string => {
  const match = /^v(\d+\.\d+\.\d+)$/.exec(tag);
  if (match?.[1] === undefined) throw new Error(`Not a release tag (expected vX.Y.Z): ${tag}`);
  return match[1];
};

export const latestJson = (version: string): string => `${JSON.stringify({ version })}\n`;

export const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

export const checksumFile = (entries: readonly { name: string; hash: string }[]): string =>
  `${[...entries]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ name, hash }) => `${hash}  ${name}`)
    .join("\n")}\n`;

export type SigningModes = Readonly<Record<"mac" | "windows", string>>;

const UNSIGNED = {
  mac: {
    name: "macOS",
    open: "Open the app once, then choose Open Anyway in System Settings → Privacy & Security. After each update, macOS will likely ask once for your login password, as the keychain sees a new app; Always Allow covers that version only.",
  },
  windows: { name: "Windows", open: "In the SmartScreen warning, choose More info → Run anyway." },
} as const;

export const releaseNotes = (version: string, modes: SigningModes): string => {
  const unsigned = (["mac", "windows"] as const).filter((os) => modes[os] !== "signed");
  const names = (os: "mac" | "windows"): string => RELEASE_ASSETS[os].join(", ");
  const lines = [`Pochimail ${version}`, ""];
  if (unsigned.length === 0) lines.push("All macOS and Windows installers are code-signed.");
  else {
    lines.push("**These builds are not code-signed.** Your OS will warn before the first launch.");
    for (const os of unsigned)
      lines.push(`- ${UNSIGNED[os].name}: ${names(os)}. ${UNSIGNED[os].open}`);
  }
  lines.push(
    "- Linux builds are never signed.",
    "",
    "Check a download against `SHA256SUMS` (`sha256sum -c SHA256SUMS --ignore-missing`).",
  );
  return `${lines.join("\n")}\n`;
};
