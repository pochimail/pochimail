import { z } from "zod";
import { DOCUMENT_KINDS, type DocumentKind } from "./document-kind.ts";

const folder = z.string().min(1).max(1000);

export const documentFoldersSchema = z.object({
  default: folder.nullable(),
  kinds: z.partialRecord(z.enum(DOCUMENT_KINDS), folder),
});
export type DocumentFolders = z.infer<typeof documentFoldersSchema>;

export const NO_DOCUMENT_FOLDERS: DocumentFolders = { default: null, kinds: {} };

export function withFolder(
  folders: DocumentFolders,
  kind: DocumentKind | null,
  chosen: string | null,
): DocumentFolders {
  if (kind === null) return { ...folders, default: chosen };
  const { [kind]: _replaced, ...others } = folders.kinds;
  return { ...folders, kinds: chosen === null ? others : { ...others, [kind]: chosen } };
}
