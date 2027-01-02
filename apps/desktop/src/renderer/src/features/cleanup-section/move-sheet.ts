import { createContext, use } from "react";

/** The panel a move is shown in: how to close it, and the way back where there is one. */
export interface MoveSheet {
  readonly close: () => void;
  readonly back?: { readonly label: string; readonly onBack: () => void };
}

export const MoveSheetContext = createContext<MoveSheet | undefined>(undefined);

export function useMoveSheet(): MoveSheet {
  const sheet = use(MoveSheetContext);
  if (sheet === undefined) throw new Error("No move sheet above this move");
  return sheet;
}
