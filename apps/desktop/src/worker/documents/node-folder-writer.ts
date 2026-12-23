import { execFile } from "node:child_process";
import { mkdir, readFile, realpath, stat, unlink, writeFile } from "node:fs/promises";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { promisify } from "node:util";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import { StorageError } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";

const MAX_VARIANTS = 1000;
const run = promisify(execFile);

async function markDownloaded(path: string): Promise<void> {
  if (process.platform === "win32")
    await writeFile(`${path}:Zone.Identifier`, "[ZoneTransfer]\r\nZoneId=3\r\n");
  if (process.platform === "darwin") {
    const now = Math.floor(Date.now() / 1000).toString(16);
    await run("/usr/bin/xattr", ["-w", "com.apple.quarantine", `0081;${now};Pochimail;`, path]);
  }
}

const NOT_MARKED = "Could not mark the file as downloaded; this drive may not support it";

async function writeDownloaded(
  target: string,
  bytes: Uint8Array,
  mark: (path: string) => Promise<void>,
): Promise<void> {
  await writeFile(target, bytes, { flag: "wx" });
  try {
    await mark(target);
  } catch (cause) {
    const kept = await unlink(target).then(
      () => undefined,
      (failure: unknown) => failure,
    );
    throw kept === undefined
      ? new StorageError(NOT_MARKED, { cause })
      : new StorageError(`${NOT_MARKED}, and the unmarked file could not be removed`, {
          cause: new AggregateError([cause, kept]),
        });
  }
}

const failed = (message: string, cause?: unknown): Result<never, StorageError> =>
  err(new StorageError(message, { cause }));
const isExisting = (cause: unknown) => (cause as { code?: unknown }).code === "EEXIST";
const relativePath = (folder: string, path: string) => relative(folder, path).split(sep).join("/");

async function place(
  folder: string,
  segments: readonly string[],
  fileName: string,
  create: (target: string) => Promise<void>,
): Promise<Result<string, StorageError>> {
  const extension = extname(fileName);
  const stem = fileName.slice(0, fileName.length - extension.length);
  try {
    if (!(await stat(folder)).isDirectory()) return failed("The folder is not a folder");
    const directory = join(folder, ...segments);
    await mkdir(directory, { recursive: true });
    for (let n = 0; n < MAX_VARIANTS; n += 1) {
      const target = join(directory, n === 0 ? fileName : `${stem} (${n})${extension}`);
      try {
        await create(target);
        return ok(relativePath(folder, target));
      } catch (cause) {
        if (cause instanceof StorageError) return err(cause);
        if (!isExisting(cause)) return failed("Could not write the file", cause);
      }
    }
    return failed("Could not find a free file name");
  } catch (cause) {
    return failed("Could not write the file", cause);
  }
}

export const createNodeFolderWriter = (mark = markDownloaded): FolderWriter => ({
  write: (folder, segments, fileName, bytes) =>
    place(folder, segments, fileName, (target) => writeDownloaded(target, bytes, mark)),
  reachable: (folder) =>
    stat(folder).then(
      (info) => info.isDirectory(),
      () => false,
    ),
  async read(folder, path, maxBytes) {
    try {
      const target = await realpath(join(folder, path));
      const inside = relative(await realpath(folder), target);
      if (inside.startsWith("..") || isAbsolute(inside)) return ok(null);
      const info = await stat(target);
      if (!info.isFile() || info.size > maxBytes) return ok(null);
      return ok(new Uint8Array(await readFile(target)));
    } catch (cause) {
      if ((cause as { code?: unknown }).code === "ENOENT") return ok(null);
      return failed("Could not read the file", cause);
    }
  },
});
