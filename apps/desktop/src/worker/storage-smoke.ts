import { runStorageProof } from "./storage-proof.ts";

process.parentPort.once(
  "message",
  ({ data }: { data: { path: string; keyHex: string; rows: number } }) => {
    try {
      const report = runStorageProof(data.path, Buffer.from(data.keyHex, "hex"), data.rows);
      process.parentPort.postMessage({ ok: true, report });
    } catch (error) {
      process.parentPort.postMessage({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
);
