import { realpath } from "node:fs/promises";
import { isAbsolute, relative, sep } from "node:path";

const isInside = (root: string, path: string): boolean => {
  const rel = relative(root, path);
  return rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
};

export const realSavedPath = async (folders: readonly string[], path: string): Promise<string> => {
  const target = await realpath(path);
  const roots = await Promise.allSettled(folders.map((folder) => realpath(folder)));
  const inside = roots.some((root) => root.status === "fulfilled" && isInside(root.value, target));
  if (!inside) throw new Error("os call refused: not in a saved-document folder");
  return target;
};
