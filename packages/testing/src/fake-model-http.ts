import { createServer, type Server } from "node:http";

export interface FakeModelHttp {
  /** `http://127.0.0.1:<port>`: what stands in for Hugging Face when the app is another process (the real-mode E2E). */
  readonly origin: string;
  /** Lets held responses go; until then every download waits after its first byte, so progress stays visible. */
  release(): void;
  close(): Promise<void>;
}

/** Invented model files behind a loopback port, with Range support. `files` are by URL path; the bytes are fake. */
export const startFakeModelHttp = async (
  files: Readonly<Record<string, Uint8Array>>,
  options: { readonly hold?: boolean } = {},
): Promise<FakeModelHttp> => {
  let release: () => void = () => undefined;
  const gate = options.hold
    ? new Promise<void>((resolve) => {
        release = resolve;
      })
    : Promise.resolve();
  const server: Server = createServer((request, response) => {
    const bytes = files[request.url ?? ""];
    if (bytes === undefined) {
      response.writeHead(404).end();
      return;
    }
    const start = Number(/^bytes=(\d+)-/.exec(String(request.headers.range ?? ""))?.[1] ?? 0);
    response.writeHead(start > 0 ? 206 : 200, {
      "content-length": bytes.length - start,
      ...(start > 0
        ? { "content-range": `bytes ${start}-${bytes.length - 1}/${bytes.length}` }
        : {}),
    });
    response.write(bytes.subarray(start, start + 1));
    void gate.then(() => response.end(bytes.subarray(start + 1)));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string")
    throw new Error("fake models did not listen");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    release: () => release(),
    close: () =>
      new Promise<void>((resolve) => {
        release();
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
};
