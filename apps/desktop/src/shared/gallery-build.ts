export const galleryEnabled = (
  command: "serve" | "build",
  env: { POCHIMAIL_E2E?: string | undefined },
): boolean => command === "serve" || env.POCHIMAIL_E2E === "1";

export const E2E_OUT_DIR = "out-e2e";

export const galleryDefine = (enabled: boolean): Record<string, string> => ({
  __POCHIMAIL_GALLERY__: JSON.stringify(enabled),
});

export const demoDefine = (enabled: boolean): Record<string, string> => ({
  __POCHIMAIL_DEMO__: JSON.stringify(enabled),
});
