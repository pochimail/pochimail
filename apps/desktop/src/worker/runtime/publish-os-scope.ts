import type { Destinations } from "@pochimail/documents/policies/destination";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import type { OsScopeMessage } from "#shared/os-scope.ts";

interface OsScopeSources {
  readonly destinations: () => AsyncResult<Destinations, StorageError>;
  readonly post: (message: OsScopeMessage) => void;
  readonly logger: Logger;
}

const readScope = async (sources: OsScopeSources): Promise<OsScopeMessage> => {
  const destinations = await sources.destinations();
  if (!destinations.ok) throw destinations.error;
  const { fallback, of } = destinations.value;
  const folders = [fallback, ...Object.values(of).map((to) => to?.folder)].flatMap(
    (folder) => folder ?? [],
  );
  return { type: "os-scope", folders: [...new Set(folders)] };
};

export const publishOsScope = async (sources: OsScopeSources): Promise<void> => {
  try {
    sources.post(await readScope(sources));
  } catch (cause) {
    sources.logger.error(`saved folders not sent (${causeName(cause)})`, {
      operation: "os-scope",
    });
  }
};

/** Choosing a folder is the one thing that changes where documents may be shown from. */
export const republishingOsScope = (
  procedures: Handlers["procedures"],
  publish: () => Promise<void>,
): Handlers["procedures"] => {
  const chooseFolder = procedures["documents.chooseFolder"];
  if (chooseFolder === undefined) return procedures;
  return {
    ...procedures,
    "documents.chooseFolder": async (input) => {
      try {
        return await chooseFolder(input);
      } finally {
        await publish();
      }
    },
  };
};
