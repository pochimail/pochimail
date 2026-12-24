import { type OsScopeMessage, osScopeSchema } from "#shared/os-scope.ts";

export type OsScope = Pick<OsScopeMessage, "folders" | "gmailAccounts">;

export const createOsScope = () => {
  let scope: OsScope = { folders: [], gmailAccounts: [] };
  return {
    current: (): OsScope => scope,
    receive: (message: unknown): void => {
      const parsed = osScopeSchema.safeParse(message);
      if (parsed.success) scope = parsed.data;
    },
  };
};
