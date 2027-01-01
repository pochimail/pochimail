import { pathToFileURL } from "node:url";
import { createHostAllowlist, matchesAllowlistEntry } from "@pochimail/net/egress/allowlist";
import { MAIL_HOSTS } from "@pochimail/providers/registry";
import type { Session, WebContents, WebPreferences } from "electron";

export const allowedHosts: readonly string[] = [];

export const sessionEgress = createHostAllowlist(MAIL_HOSTS);

export const webPreferences = {
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  nodeIntegrationInWorker: false,
  nodeIntegrationInSubFrames: false,
  webSecurity: true,
  allowRunningInsecureContent: false,
  webviewTag: false,
  experimentalFeatures: false,
} as const satisfies WebPreferences;

const localSchemes = new Set(["file:", "devtools:", "data:", "blob:"]);

export const isRequestAllowed = (
  rawUrl: string,
  options: { devServerOrigin?: string | undefined; allowlist?: readonly string[] } = {},
): boolean => {
  const allowlist = options.allowlist ?? allowedHosts;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (localSchemes.has(url.protocol)) return true;
  if (options.devServerOrigin !== undefined && url.origin === options.devServerOrigin) return true;
  if (
    options.devServerOrigin !== undefined &&
    url.protocol === "ws:" &&
    url.host === new URL(options.devServerOrigin).host
  )
    return true;
  if (url.protocol === "http:") return false;
  return allowlist.some((entry) => matchesAllowlistEntry(entry, url));
};

export const blockedRequestHost = (rawUrl: string): string =>
  URL.parse(rawUrl)?.host || "invalid-url";

const logBlockedRequest = (rawUrl: string): void => {
  console.warn(
    JSON.stringify({
      level: "warn",
      event: "request-blocked",
      host: blockedRequestHost(rawUrl),
    }),
  );
};

export const lockDownSession = (target: Session, devServerOrigin: string | undefined): void => {
  target.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  target.setPermissionCheckHandler(() => false);
  target.setDevicePermissionHandler(() => false);
  target.webRequest.onBeforeRequest((details, callback) => {
    const allowed = isRequestAllowed(details.url, {
      devServerOrigin,
      allowlist: sessionEgress.hosts(),
    });
    if (!allowed) logBlockedRequest(details.url);
    callback({ cancel: !allowed });
  });
};

export const hardenWebContents = (
  contents: WebContents,
  appOrigin: (url: string) => boolean,
): void => {
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  const blockExternal = (event: { preventDefault: () => void }, url: string) => {
    if (!appOrigin(url)) event.preventDefault();
  };
  contents.on("will-navigate", blockExternal);
  contents.on("will-redirect", blockExternal);
  contents.on("will-attach-webview", (event) => event.preventDefault());
};

export const isAppUrl = (
  rawUrl: string,
  options: { devServerOrigin?: string | undefined; rendererFile?: string | undefined } = {},
): boolean => {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (options.devServerOrigin !== undefined) return url.origin === options.devServerOrigin;
  if (options.rendererFile === undefined || url.protocol !== "file:") return false;
  return url.pathname === pathToFileURL(options.rendererFile).pathname;
};
