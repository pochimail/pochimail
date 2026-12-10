import { deviceNameFromOS } from "./ipc/device-name.ts";
import type { OperatingSystem, Platform } from "./platform-port.ts";

const OS: Readonly<Record<string, OperatingSystem>> = {
  darwin: "macos",
  macos: "macos",
  win32: "windows",
  windows: "windows",
  linux: "linux",
};

export const operatingSystemFromOS = (os: unknown): OperatingSystem =>
  typeof os === "string" ? (OS[os.toLowerCase()] ?? "linux") : "linux";

export const createPlatformAdapter = (os: unknown, dataDirectory: string): Platform => ({
  os: operatingSystemFromOS(os),
  deviceName: () => deviceNameFromOS(os),
  dataDirectory: () => dataDirectory,
});
