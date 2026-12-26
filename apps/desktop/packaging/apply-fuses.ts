import { join } from "node:path";
import { flipFuses } from "@electron/fuses";
import { fuses } from "../src/main/fuses.ts";

export type PackagedApp = {
  platform: string;
  appOutDir: string;
  productFilename: string;
  executableName: string;
};

export const electronBinaryPath = (app: PackagedApp): string => {
  switch (app.platform) {
    case "darwin":
      return join(
        app.appOutDir,
        `${app.productFilename}.app`,
        "Contents",
        "MacOS",
        app.productFilename,
      );
    case "win32":
      return join(app.appOutDir, `${app.productFilename}.exe`);
    case "linux":
      return join(app.appOutDir, app.executableName);
    default:
      throw new Error(`Unsupported platform for fuses: ${app.platform}`);
  }
};

export const applyFuses = async (app: PackagedApp): Promise<void> => {
  await flipFuses(electronBinaryPath(app), fuses);
};
