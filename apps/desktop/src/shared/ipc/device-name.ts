import type { DeviceName } from "#shared/platform-port.ts";

const DEVICE_BY_OS: Readonly<Record<string, DeviceName>> = {
  darwin: "Mac",
  macos: "Mac",
  win32: "PC",
  windows: "PC",
};

export const deviceNameFromOS = (os: unknown): DeviceName =>
  typeof os === "string" ? (DEVICE_BY_OS[os.toLowerCase()] ?? "device") : "device";
