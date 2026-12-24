import type { Account } from "@pochimail/accounts/model/account";
import type { Destinations } from "@pochimail/documents/policies/destination";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import type { OsScopeMessage } from "#shared/os-scope.ts";

export interface OsScopeSources {
  readonly accounts: () => AsyncResult<readonly Account[], StorageError>;
  readonly destinations: () => AsyncResult<Destinations, StorageError>;
  readonly post: (message: OsScopeMessage) => void;
  readonly logger: Logger;
}

const readScope = async (sources: OsScopeSources): Promise<OsScopeMessage> => {
  const accounts = await sources.accounts();
  if (!accounts.ok) throw accounts.error;
  const destinations = await sources.destinations();
  if (!destinations.ok) throw destinations.error;
  const { fallback, of } = destinations.value;
  const folders = [fallback, ...Object.values(of).map((to) => to?.folder)].flatMap(
    (folder) => folder ?? [],
  );
  return {
    type: "os-scope",
    folders: [...new Set(folders)],
    gmailAccounts: accounts.value
      .filter((account) => account.provider === "gmail")
      .map((account) => account.address),
  };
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

export const republishingOsScope = (
  procedures: Handlers["procedures"],
  publish: () => Promise<void>,
): Handlers["procedures"] => {
  const after = <I, O>(run: ((input: I) => O | Promise<O>) | undefined) =>
    run &&
    (async (input: I): Promise<O> => {
      try {
        return await run(input);
      } finally {
        await publish();
      }
    });
  const chooseFolder = after(procedures["documents.chooseFolder"]);
  const connect = after(procedures["accounts.connect"]);
  const remove = after(procedures["accounts.remove"]);
  return {
    ...procedures,
    ...(chooseFolder && { "documents.chooseFolder": chooseFolder }),
    ...(connect && { "accounts.connect": connect }),
    ...(remove && { "accounts.remove": remove }),
  };
};
