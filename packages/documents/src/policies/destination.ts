import type { DocumentKind } from "../model/document-kind.ts";
import type { DocumentFolders } from "../model/folders.ts";

export interface Destination {
  readonly folder: string;
  readonly own: boolean;
}

export interface Destinations {
  readonly folders: DocumentFolders;
  readonly fallback: string | null;
  readonly of: Readonly<Record<DocumentKind, Destination | null>>;
}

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
