import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { type FileHandle, mkdir, open, rename, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ModelFile } from "./manifest.ts";

export interface ModelTransportRequest {
  readonly url: string;
  readonly rangeStart: number;
  readonly signal: AbortSignal;
}

export interface ModelTransportResponse {
  readonly status: number;
  readonly contentRange?: string;
  readonly retryAfter?: string;
  readonly body: AsyncIterable<Uint8Array>;
}

export type ModelTransport = (
  request: ModelTransportRequest,
) => Promise<Result<ModelTransportResponse, "blocked" | "cancelled" | "unreachable">>;

export type DownloadFailure = "refused" | "cancelled" | "disk-full" | "hash-mismatch" | "failed";

export type FileState = "downloading" | "paused-offline" | "verifying";

export interface FileDownloadPorts {
  readonly transport: ModelTransport;
  readonly partialDir: string;
  readonly wait: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly report: (state: FileState, bytes: number) => void;
}

const FIRST_DELAY_MS = 2_000;
const MAX_DELAY_MS = 60_000;
const MAX_RETRY_AFTER_MS = 300_000;

export const sleep = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
  });

export const sizeOf = async (path: string): Promise<number | undefined> => {
  try {
    return (await stat(path)).size;
  } catch {
    return undefined;
  }
};

export const sha256Of = async (path: string): Promise<string> => {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Uint8Array);
  return hash.digest("hex");
};

const rangeStartOf = (contentRange: string | undefined): number | undefined => {
  const match = /^bytes (\d+)-\d+\/(?:\d+|\*)$/.exec(contentRange ?? "");
  return match?.[1] === undefined ? undefined : Number(match[1]);
};

const failureOf = (error: unknown): DownloadFailure => {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "ENOSPC" || code === "EDQUOT" ? "disk-full" : "failed";
};

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

const retryAfterMs = (header: string | undefined, now: number): number | undefined => {
  if (header === undefined) return undefined;
  const value = header.trim();
  const ms = /^\d+$/.test(value) ? Number(value) * 1_000 : Date.parse(value) - now;
  return Number.isNaN(ms) ? undefined : Math.min(Math.max(ms, 0), MAX_RETRY_AFTER_MS);
};

const release = (iterator: AsyncIterator<Uint8Array>): void => {
  void Promise.resolve(iterator.return?.()).catch(() => undefined);
};

const discard = (body: AsyncIterable<Uint8Array>): void => {
  void Promise.resolve(body[Symbol.asyncIterator]().return?.()).catch(() => undefined);
};

type Outcome = "progressed" | "interrupted" | "restart";
type Pull = Result<{ outcome: Outcome; retryAfterMs?: number }, DownloadFailure>;

const bodyStart = async (
  response: ModelTransportResponse,
  have: number,
  partial: string,
): Promise<Result<number | "restart" | "interrupted", DownloadFailure>> => {
  if (RETRYABLE_STATUSES.has(response.status)) return ok("interrupted");
  if (response.status === 206)
    return rangeStartOf(response.contentRange) === have ? ok(have) : err("failed");
  if (response.status === 200) return ok(0);
  if (response.status === 416 && have > 0) {
    await rm(partial, { force: true });
    return ok("restart");
  }
  return err("failed");
};

const writeBody = async (
  file: ModelFile,
  handle: FileHandle,
  body: AsyncIterable<Uint8Array>,
  from: number,
  ports: FileDownloadPorts,
  signal: AbortSignal,
): Promise<Result<number, DownloadFailure>> => {
  const iterator = body[Symbol.asyncIterator]();
  let offset = from;
  while (offset < file.bytes) {
    let next: IteratorResult<Uint8Array>;
    try {
      next = await iterator.next();
    } catch {
      return signal.aborted ? err("cancelled") : ok(offset);
    }
    if (next.done === true) return ok(offset);
    const slice = next.value.subarray(0, file.bytes - offset);
    if (slice.length > 0) {
      try {
        await handle.writeFile(slice);
      } catch (error) {
        release(iterator);
        return err(failureOf(error));
      }
    }
    offset += slice.length;
    ports.report("downloading", offset);
  }
  release(iterator);
  return ok(offset);
};

const openPartial = async (
  partial: string,
  start: number,
  body: AsyncIterable<Uint8Array>,
): Promise<FileHandle> => {
  try {
    return await open(partial, start === 0 ? "w" : "a");
  } catch (error) {
    discard(body);
    throw error;
  }
};

const paused = (outcome: Outcome, response: ModelTransportResponse): Pull => {
  const asked = RETRYABLE_STATUSES.has(response.status)
    ? retryAfterMs(response.retryAfter, Date.now())
    : undefined;
  return ok(asked === undefined ? { outcome } : { outcome, retryAfterMs: asked });
};

const pull = async (
  file: ModelFile,
  partial: string,
  have: number,
  ports: FileDownloadPorts,
  signal: AbortSignal,
): Promise<Pull> => {
  const response = await ports.transport({ url: file.url, rangeStart: have, signal });
  if (!response.ok) {
    if (response.error === "unreachable") return ok({ outcome: "interrupted" });
    return err(response.error === "blocked" ? "refused" : "cancelled");
  }
  const start = await bodyStart(response.value, have, partial);
  if (!start.ok || typeof start.value === "string") discard(response.value.body);
  if (!start.ok) return start;
  if (typeof start.value === "string") return paused(start.value, response.value);
  const handle = await openPartial(partial, start.value, response.value.body);
  try {
    const written = await writeBody(file, handle, response.value.body, start.value, ports, signal);
    if (!written.ok) return written;
    return ok({ outcome: written.value > have ? "progressed" : "interrupted" });
  } finally {
    await handle.close();
  }
};

const partialSize = async (partial: string, expected: number): Promise<number> => {
  const have = (await sizeOf(partial)) ?? 0;
  if (have <= expected) return have;
  await rm(partial, { force: true });
  return 0;
};

const verifyAndMove = async (
  file: ModelFile,
  partial: string,
  finalPath: string,
  ports: FileDownloadPorts,
): Promise<Result<void, DownloadFailure>> => {
  ports.report("verifying", file.bytes);
  if ((await sha256Of(partial)) !== file.sha256) {
    await rm(partial, { force: true });
    return err("hash-mismatch");
  }
  const handle = await open(partial, "r+");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
  await mkdir(dirname(finalPath), { recursive: true });
  await rename(partial, finalPath);
  return ok(undefined);
};

export const downloadFile = async (
  file: ModelFile,
  finalPath: string,
  ports: FileDownloadPorts,
  signal: AbortSignal,
): Promise<Result<void, DownloadFailure>> => {
  const partial = join(ports.partialDir, `${file.sha256}.part`);
  let delay = FIRST_DELAY_MS;
  try {
    await mkdir(ports.partialDir, { recursive: true });
    for (;;) {
      if (signal.aborted) return err("cancelled");
      const have = await partialSize(partial, file.bytes);
      if (have === file.bytes) return await verifyAndMove(file, partial, finalPath, ports);
      const pulled = await pull(file, partial, have, ports, signal);
      if (!pulled.ok) return pulled;
      const { outcome, retryAfterMs: asked } = pulled.value;
      if (outcome === "progressed") delay = FIRST_DELAY_MS;
      if (outcome === "interrupted") {
        ports.report("paused-offline", have);
        await ports.wait(asked ?? delay, signal);
        delay = Math.min(delay * 2, MAX_DELAY_MS);
      }
    }
  } catch (error) {
    return err(failureOf(error));
  }
};
