import { createContext, type ReactNode, useContext } from "react";

export type UpdatesApi = Window["pochimail"]["updates"];

const UpdatesContext = createContext<UpdatesApi | null>(null);

export const useUpdates = (): UpdatesApi | null => useContext(UpdatesContext);

export function UpdatesProvider({
  api,
  children,
}: {
  api: UpdatesApi | undefined;
  children: ReactNode;
}) {
  return <UpdatesContext.Provider value={api ?? null}>{children}</UpdatesContext.Provider>;
}
