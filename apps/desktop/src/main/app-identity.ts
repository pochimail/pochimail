import type { DemoScale } from "#shared/demo.ts";

/**
 * Electron names the profile folder and the keychain item after the app, so only a release build
 * keeps the package name. Call before anything reads a path.
 */
export const separateFromRelease = (
  app: { setName: (name: string) => void },
  releaseBuild: boolean,
  demo: DemoScale | undefined,
): void => {
  if (releaseBuild) return;
  app.setName(demo === undefined ? "Pochimail Dev" : "Pochimail Demo");
};
