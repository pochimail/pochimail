export const OPERATING_SYSTEMS = ["macos", "windows", "linux"] as const;
export type OperatingSystem = (typeof OPERATING_SYSTEMS)[number];

export const DEVICE_NAMES = ["Mac", "PC", "device"] as const;
export type DeviceName = (typeof DEVICE_NAMES)[number];

export interface Platform {
  readonly os: OperatingSystem;
  deviceName(): DeviceName;
  dataDirectory(): string;
}
