import { createServer, type Server, type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { InvalidCallback, SignInCancelled } from "./errors.ts";

const CALLBACK_PATH = "/callback";
export const SIGN_IN_TIMEOUT_MS = 5 * 60_000;
const CLOSE_GRACE_MS = 250;

const OAUTH_ERROR = /^[a-z_]{1,40}$/;
const AADSTS = /\bAADSTS\d{4,7}\b/;
/** Microsoft's refusals that only an administrator can lift: consent is theirs, or the app is deemed risky. */
const NEEDS_ADMIN = /\bAADSTS(?:90094|900941|900981)\b/;

/** Only these two shapes leave the callback: the rest of the query may name the person. */
const providerCodeOf = (error: string, description: string): string =>
  [OAUTH_ERROR.test(error) ? error : "unrecognised", AADSTS.exec(description)?.[0]]
    .filter(Boolean)
    .join(" ");

type LoopbackFailure = SignInCancelled | InvalidCallback;

interface WaitForCodeOptions {
  readonly state: string;
  readonly signal: CancelSignal;
  readonly timeoutMs?: number;
}

interface LoopbackReceiver {
  readonly redirectUri: string;
  waitForCode(options: WaitForCodeOptions): Promise<Result<string, LoopbackFailure>>;
  close(): Promise<void>;
}

const PAGE: Readonly<Record<"done" | "cancelled" | "failed", string>> = {
  done: "Signed in. You can close this tab and return to Pochimail.",
  cancelled: "Sign-in cancelled. You can close this tab and return to Pochimail.",
  failed: "Sign-in could not be completed. You can close this tab and try again in Pochimail.",
};

const reply = (res: ServerResponse, status: number, kind: keyof typeof PAGE): void => {
  res.writeHead(status, {
    "content-type": "text/html; charset=utf-8",
    "content-security-policy": "default-src 'none'",
    "cache-control": "no-store",
    connection: "close",
  });
  res.end(`<!doctype html><meta charset="utf-8"><title>Pochimail</title><p>${PAGE[kind]}</p>`);
};

export const openLoopbackReceiver = async (): AsyncResult<LoopbackReceiver, ProviderFailed> => {
  const sockets = new Set<Socket>();
  const server: Server = createServer();
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  const listening = await new Promise<Result<number, ProviderFailed>>((resolve) => {
    server.once("error", () => resolve(err(new ProviderFailed("Loopback listener failed"))));
    server.listen(0, "127.0.0.1", () => {
      server.removeAllListeners("error");
      const address = server.address();
      if (address === null || typeof address === "string") {
        resolve(err(new ProviderFailed("Loopback listener failed")));
        return;
      }
      resolve(ok(address.port));
    });
  });
  if (!listening.ok) {
    server.close();
    return listening;
  }

  let closedPromise: Promise<void> | undefined;
  let deliver: ((url: URL, response: ServerResponse) => void) | undefined;
  const queued: Array<{ readonly url: URL; readonly response: ServerResponse }> = [];
  server.on("request", (request, response) => {
    let url: URL;
    try {
      url = new URL(request.url ?? "/", "http://127.0.0.1");
    } catch {
      reply(response, 400, "failed");
      return;
    }
    if (deliver !== undefined) {
      deliver(url, response);
      return;
    }
    if (queued.length >= 8) {
      reply(response, 429, "failed");
      return;
    }
    queued.push({ url, response });
  });

  const close = (): Promise<void> => {
    if (closedPromise !== undefined) return closedPromise;
    closedPromise = new Promise<void>((resolve) => {
      if (!server.listening) {
        for (const socket of sockets) socket.destroy();
        resolve();
        return;
      }
      server.close(() => resolve());
      const force = setTimeout(() => {
        for (const socket of sockets) socket.destroy();
      }, CLOSE_GRACE_MS);
      if ("unref" in force) force.unref();
      server.once("close", () => clearTimeout(force));
    });
    return closedPromise;
  };

  return ok({
    redirectUri: `http://127.0.0.1:${listening.value}${CALLBACK_PATH}`,
    waitForCode: ({ state, signal, timeoutMs = SIGN_IN_TIMEOUT_MS }) =>
      new Promise<Result<string, LoopbackFailure>>((resolve) => {
        let answered = false;
        let settled = false;
        const finish = (result: Result<string, LoopbackFailure>): void => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          signal.removeEventListener("abort", onAbort);
          resolve(result);
          void close();
        };
        const onAbort = (): void => finish(err(new SignInCancelled()));
        const timer = setTimeout(() => finish(err(new SignInCancelled())), timeoutMs);
        if ("unref" in timer) timer.unref();
        signal.addEventListener("abort", onAbort, { once: true });
        if (signal.aborted) {
          onAbort();
          return;
        }

        const handle = (url: URL, response: ServerResponse): void => {
          if (url.pathname !== CALLBACK_PATH) {
            reply(response, 404, "failed");
            return;
          }
          if (url.searchParams.get("state") !== state) {
            reply(response, 400, "failed");
            return;
          }
          if (answered) {
            reply(response, 409, "failed");
            void close();
            return;
          }
          answered = true;
          const failure = url.searchParams.get("error");
          if (failure !== null) {
            const description = url.searchParams.get("error_description") ?? "";
            const needsAdmin = NEEDS_ADMIN.test(description);
            if (failure === "access_denied" && !needsAdmin) {
              reply(response, 200, "cancelled");
              finish(err(new SignInCancelled()));
            } else {
              reply(response, 400, "failed");
              const reason = needsAdmin ? "admin-approval" : "provider-error";
              finish(err(new InvalidCallback(reason, providerCodeOf(failure, description))));
            }
            return;
          }
          const code = url.searchParams.get("code");
          if (code === null || code.length === 0) {
            reply(response, 400, "failed");
            finish(err(new InvalidCallback("missing-code")));
            return;
          }
          reply(response, 200, "done");
          finish(ok(code));
        };

        deliver = handle;
        for (const waiting of queued.splice(0)) handle(waiting.url, waiting.response);
      }),
    close,
  });
};
