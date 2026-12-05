import type { DocumentKind } from "../model/document-kind.ts";
import type { DocumentFolders } from "../model/folders.ts";

/** The folder a kind is saved to, and whether it is that kind's own (then the kind needs no sub-folder of its name). */
export interface Destination {
  readonly folder: string;
  readonly own: boolean;
}

export interface Destinations {
  /** The rules as the person set them, to change one rule and keep the others. */
  readonly folders: DocumentFolders;
  /** The folder of every kind without one of its own; null until one is chosen. */
  readonly fallback: string | null;
  readonly of: Readonly<Record<DocumentKind, Destination | null>>;
}

/** A kind's own folder, else the default, else the folder of the last save (what people had before kinds had folders). */
export function destinationsOf(folders: DocumentFolders, lastSaved: string | null): Destinations {
  const fallback = folders.default ?? lastSaved;
  const destinationOf = (kind: DocumentKind): Destination | null => {
    const own = folders.kinds[kind];
    if (own !== undefined) return { folder: own, own: true };
    return fallback === null ? null : { folder: fallback, own: false };
  };
  return {
    folders,
    fallback,
    of: {
      invoice: destinationOf("invoice"),
      payslip: destinationOf("payslip"),
      id: destinationOf("id"),
      contract: destinationOf("contract"),
      ticket: destinationOf("ticket"),
      other: destinationOf("other"),
    },
  };
}
