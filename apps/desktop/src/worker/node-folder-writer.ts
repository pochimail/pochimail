import { writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";

const MAX_VARIANTS = 1000;

/** The person's own folder on disk: a file is created, never replaced; a taken name gets "name (1).ext". */
export const createNodeFolderWriter = (): FolderWriter => ({
  async write(folder, fileName, bytes) {
    const extension = extname(fileName);
    const stem = fileName.slice(0, fileName.length - extension.length);
    for (let n = 0; n < MAX_VARIANTS; n += 1) {
      const name = n === 0 ? fileName : `${stem} (${n})${extension}`;
      try {
        await writeFile(join(folder, name), bytes, { flag: "wx" });
        return ok(undefined);
      } catch (cause) {
        if ((cause as { code?: unknown }).code !== "EEXIST")
          return err(new StorageError("Could not write the file", { cause }));
      }
    }
    return err(new StorageError("Could not find a free file name"));
  },
});
