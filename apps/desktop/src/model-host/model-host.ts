import { causeName } from "#shared/cause-name.ts";
import { hostControlSchema } from "#shared/model-host-protocol.ts";
import { loadEngine } from "./engine.ts";
import { log } from "./log.ts";
import { serveModelHost } from "./serve.ts";

const parent = process.parentPort;
const engine = loadEngine(process.env).catch((cause: unknown) => {
  log.error(`model engine failed to load (${causeName(cause)})`);
  return undefined;
});

parent.on("message", (event) => {
  const message = hostControlSchema.safeParse(event.data);
  if (!message.success) return;
  if (message.data.type === "ping") {
    parent.postMessage({ type: "pong", n: message.data.n });
    return;
  }
  const port = event.ports[0];
  if (port === undefined) return;
  void engine.then((ready) => {
    serveModelHost(
      {
        post: (reply) => port.postMessage(reply),
        onMessage: (handler) => port.on("message", (portEvent) => handler(portEvent.data)),
        onClose: (handler) => port.on("close", handler),
        close: () => port.close(),
      },
      ready,
    );
    port.start();
  });
});
