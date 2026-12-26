import { readFileSync } from "node:fs";
import { join } from "node:path";

type AsarNode = {
  files?: Record<string, AsarNode>;
  offset?: string;
  size?: number;
  unpacked?: boolean;
};

export const asarFilesUnder = (
  asar: Uint8Array,
  root: string,
  unpackedDir?: string,
): { readonly path: string; readonly bytes: Buffer }[] => {
  const buf = Buffer.from(asar);
  const headerSize = buf.readUInt32LE(4);
  const jsonLength = buf.readUInt32LE(12);
  const tree = JSON.parse(buf.subarray(16, 16 + jsonLength).toString("utf8")) as AsarNode;
  const dataStart = 8 + headerSize;
  const start = root
    .split("/")
    .reduce<AsarNode | undefined>((node, name) => node?.files?.[name], tree);
  const found: { path: string; bytes: Buffer }[] = [];
  const walk = (node: AsarNode, path: string) => {
    for (const [name, child] of Object.entries(node.files ?? {})) {
      const full = `${path}/${name}`;
      if (child.files !== undefined) walk(child, full);
      else if (child.unpacked === true && unpackedDir !== undefined)
        found.push({
          path: full,
          get bytes() {
            return readFileSync(join(unpackedDir, full));
          },
        });
      else if (child.offset !== undefined && child.size !== undefined) {
        const at = dataStart + Number(child.offset);
        found.push({ path: full, bytes: buf.subarray(at, at + child.size) });
      }
    }
  };
  if (start !== undefined) walk(start, root);
  return found;
};
