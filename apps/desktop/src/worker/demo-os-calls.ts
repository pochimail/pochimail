import { mkdir } from "node:fs/promises";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { Handlers } from "#shared/ipc/server.ts";
import type { OsScopeMessage } from "#shared/os-scope.ts";
import { createNodeFolderWriter } from "./documents/node-folder-writer.ts";
import { republishingOsScope } from "./runtime/publish-os-scope.ts";

const inDemoHome = (home: string, path: string): string => path.replace(/^~(?=[\\/])/u, () => home);

export const createDemoFolderWriter = (home: string): FolderWriter => {
  const files = createNodeFolderWriter(async () => undefined);
  const made = async (folder: string): Promise<string> => {
    const real = inDemoHome(home, folder);
    await mkdir(real, { recursive: true });
    return real;
  };
  return {
    write: async (folder, ...file) => files.write(await made(folder), ...file),
    reachable: async (folder) => files.reachable(await made(folder)),
    read: (folder, ...file) => files.read(inDemoHome(home, folder), ...file),
  };
};

export const withDemoOsCalls = async (
  demo: Handlers,
  home: string,
  post: (message: OsScopeMessage) => void,
): Promise<Handlers> => {
  const publish = async (): Promise<void> => {
    const accounts = (await demo.procedures["accounts.list"]?.(undefined)) ?? [];
    const message: OsScopeMessage = {
      type: "os-scope",
      folders: [home],
      gmailAccounts: accounts
        .filter((account) => account.provider === "google")
        .map((account) => account.displayName),
    };
    post(message);
  };
  await publish();
  const files = demo.procedures["documents.files"];
  const onDisk: Handlers["procedures"] = {
    ...demo.procedures,
    ...(files && {
      "documents.files": async (input) => {
        const page = await files(input);
        return {
          ...page,
          files: page.files.map((file) => ({
            ...file,
            path: file.path === null ? null : inDemoHome(home, file.path),
          })),
        };
      },
    }),
  };
  return { ...demo, procedures: republishingOsScope(onDisk, publish) };
};
