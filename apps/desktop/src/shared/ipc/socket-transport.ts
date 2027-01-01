import type { Socket } from "node:net";
import type { Transport } from "./transport.ts";

/** One JSON message per line. A line over `maxLineChars`, or not JSON, closes the socket. */
export const fromSocket = (socket: Socket, maxLineChars: () => number): Transport => {
  let buffered = "";
  let receive: (data: unknown) => void = () => undefined;
  const drop = (): void => {
    buffered = "";
    socket.destroy();
  };
  socket.setEncoding("utf8");
  socket.on("error", () => socket.destroy());
  socket.on("data", (chunk: string) => {
    const lines = (buffered + chunk).split("\n");
    buffered = lines.pop() ?? "";
    for (const line of lines) {
      if (socket.destroyed) return;
      if (line.length > maxLineChars()) return drop();
      let message: unknown;
      try {
        message = JSON.parse(line);
      } catch {
        return drop();
      }
      receive(message);
    }
    if (buffered.length > maxLineChars()) drop();
  });
  return {
    post: (message) => {
      if (!socket.destroyed) socket.write(`${JSON.stringify(message)}\n`);
    },
    onMessage: (handler) => {
      receive = handler;
    },
    onClose: (handler) => socket.once("close", handler),
    close: () => socket.destroy(),
  };
};
