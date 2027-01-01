import type { App } from "electron";
import { type EmailApps, isWebMailPage } from "#shared/ipc/open-browser.ts";

export interface SystemMailApps {
  readonly platform: NodeJS.Platform;
  /** The name of the app registered for a URL's scheme; empty when there is none. */
  nameFor(url: string): string;
  /** Where that app is installed; asked on macOS only. */
  pathFor(url: string): Promise<string | undefined>;
  openExternal(url: string): Promise<void>;
}

// Longer than any real Message-ID, short enough to hand to another app.
const MAX_MESSAGE_ID = 512;

/** `%3C…%3E` is the form Apple Mail takes; `mid:` (RFC 2392) has no brackets and keeps its `@`. */
const LINKS = {
  message: (id: string) => `message://%3C${encodeURIComponent(id)}%3E`,
  mid: (id: string) => `mid:${encodeURIComponent(id).replaceAll("%40", "@")}`,
};

const bare = (messageId: string | undefined): string | undefined => {
  const id = messageId
    ?.trim()
    .replace(/^</, "")
    .replace(/>$/, "")
    .replace(/\p{Surrogate}/gu, "");
  return id !== undefined && id !== "" && id.length <= MAX_MESSAGE_ID ? id : undefined;
};

/** What Electron's `app` knows about the apps installed here. */
export const installedMailApps = (
  app: Pick<App, "getApplicationNameForProtocol" | "getApplicationInfoForProtocol">,
  openExternal: (url: string) => Promise<void>,
): SystemMailApps => ({
  platform: process.platform,
  nameFor: (url) => app.getApplicationNameForProtocol(url),
  pathFor: async (url) => (await app.getApplicationInfoForProtocol(url)).path,
  openExternal,
});

/** Opens one email in the mail app the user has, else in webmail. */
export const createEmailApps = (system: SystemMailApps): EmailApps => {
  const scheme = async (): Promise<keyof typeof LINKS | undefined> => {
    if (system.platform === "darwin") {
      // Electron refuses the question when no app is registered.
      const mailto = await system.pathFor("mailto:").catch(() => "");
      if (mailto?.endsWith("/Mail.app")) return "message";
    }
    return system.nameFor("mid:") === "" ? undefined : "mid";
  };
  return {
    hasMailApp: async () => (await scheme()) !== undefined,
    open: async ({ messageId, web }) => {
      const id = bare(messageId);
      const app = id === undefined ? undefined : await scheme();
      if (id !== undefined && app !== undefined) {
        await system.openExternal(LINKS[app](id));
        return true;
      }
      if (web === undefined || !isWebMailPage(web)) return false;
      await system.openExternal(new URL(web).href);
      return true;
    },
  };
};
