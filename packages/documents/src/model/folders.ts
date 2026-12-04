import { z } from "zod";
import { DOCUMENT_KINDS, type DocumentKind } from "./document-kind.ts";

const folder = z.string().min(1).max(1000);

/** Where saved documents go: one default folder, and a folder of its own for the kinds that have one. One rule per kind. */
export const documentFoldersSchema = z.object({
  default: folder.nullable(),
  kinds: z.partialRecord(z.enum(DOCUMENT_KINDS), folder),
});
export type DocumentFolders = z.infer<typeof documentFoldersSchema>;

export const NO_DOCUMENT_FOLDERS: DocumentFolders = { default: null, kinds: {} };

/** The folders with one rule changed: a kind's own folder, or the default when `kind` is null. A null folder removes the rule. */
export function withFolder(
  folders: DocumentFolders,
  kind: DocumentKind | null,
  chosen: string | null,
): DocumentFolders {
  if (kind === null) return { ...folders, default: chosen };
  const { [kind]: _replaced, ...others } = folders.kinds;
  return { ...folders, kinds: chosen === null ? others : { ...others, [kind]: chosen } };
}
