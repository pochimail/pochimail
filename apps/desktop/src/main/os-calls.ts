import { gmailMessageSchema, gmailMessageUrl } from "#shared/gmail-message.ts";
import { isGmailSearchUrl } from "#shared/gmail-search.ts";
import {
  chosenFolderSchema,
  folderPathSchema,
  mailAppLinkSchema,
  osChannels,
} from "#shared/os-calls.ts";
import { type IpcHandle, onlyFromAppPage } from "./ipc-guard.ts";
import type { OsScope } from "./os-scope.ts";
import { realSavedPath } from "./saved-path.ts";

export type OsCallDeps = {
  ipc: { handle: IpcHandle };
  openExternal: (url: string) => Promise<void>;
  showItemInFolder: (path: string) => void;
  chooseFolder: () => Promise<string | null>;
  isAppUrl: (url: string) => boolean;
  scope: () => OsScope;
  eraseEverything: () => void;
};

export const registerOsCalls = (deps: OsCallDeps): void => {
  const guarded = onlyFromAppPage(deps.isAppUrl);

  deps.ipc.handle(
    osChannels.openMailAppLink,
    guarded((link) => deps.openExternal(mailAppLinkSchema.parse(link))),
  );
  deps.ipc.handle(
    osChannels.openGmailSearch,
    guarded((url) => {
      if (typeof url !== "string" || !isGmailSearchUrl(url))
        throw new Error("os call refused: not a Gmail search link");
      return deps.openExternal(url);
    }),
  );
  deps.ipc.handle(
    osChannels.openGmailMessage,
    guarded((raw) => {
      const message = gmailMessageSchema.parse(raw);
      const account = message.account.toLowerCase();
      if (!deps.scope().gmailAccounts.some((known) => known.toLowerCase() === account))
        throw new Error("os call refused: not a connected Gmail account");
      return deps.openExternal(gmailMessageUrl(message));
    }),
  );
  deps.ipc.handle(
    osChannels.showInFinder,
    guarded(async (rawPath) => {
      const path = folderPathSchema.parse(rawPath);
      deps.showItemInFolder(await realSavedPath(deps.scope().folders, path));
    }),
  );
  deps.ipc.handle(
    osChannels.chooseFolder,
    guarded(async () => chosenFolderSchema.parse(await deps.chooseFolder())),
  );
  deps.ipc.handle(
    osChannels.eraseEverything,
    guarded(() => deps.eraseEverything()),
  );
};
