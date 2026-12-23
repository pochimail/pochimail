declare const __POCHIMAIL_RELEASE__: boolean | undefined;

export const isReleaseBuild = (): boolean =>
  typeof __POCHIMAIL_RELEASE__ !== "undefined" && __POCHIMAIL_RELEASE__;
