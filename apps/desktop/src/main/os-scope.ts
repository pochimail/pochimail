import { type OsScopeMessage, osScopeSchema } from "#shared/os-scope.ts";

export type OsScope = Pick<OsScopeMessage, "folders">;

export const createOsScope = () => {
  let scope: OsScope = { folders: [] };
  return {
    current: (): OsScope => scope,
    receive: (message: unknown): void => {
      const parsed = osScopeSchema.safeParse(message);
      if (parsed.success) scope = parsed.data;
    },
  };
};
