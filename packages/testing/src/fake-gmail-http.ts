import { createServer, type Server } from "node:http";
import type { FakeGmailServer } from "./fake-gmail-server.ts";

export interface FakeGmailHttp {
  /** `http://127.0.0.1:<port>`: what stands in for `https://gmail.googleapis.com` when a separate process is under test. */
  readonly origin: string;
  close(): Promise<void>;
}

/** The invented Gmail behind a loopback HTTP port, for an app in another process (the real-mode E2E). Fake data only. */
export const startFakeGmailHttp = async (gmail: FakeGmailServer): Promise<FakeGmailHttp> => {
  const server: Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      const headers: Record<string, string> = {};
      for (const [name, value] of Object.entries(request.headers))
        if (typeof value === "string") headers[name] = value;
      void gmail
        .fetch(`https://gmail.googleapis.com${request.url ?? "/"}`, {
          signal: new AbortController().signal,
          redirect: "error",
          method: request.method ?? "GET",
          headers,
          ...(body === "" ? {} : { body }),
        })
        .then(async (reply) => {
          const retryAfter = reply.headers?.get("retry-after");
          response.writeHead(reply.status, {
            "content-type": "application/json",
            ...(retryAfter ? { "retry-after": retryAfter } : {}),
          });
          response.end(await reply.text());
        });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("fake Gmail did not listen");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
};
