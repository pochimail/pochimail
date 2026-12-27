import type { MessageChannelMain, MessagePortMain, WebContents } from "electron";

type ChannelPorts = Pick<MessageChannelMain, "port1" | "port2"> & {
  port2: Pick<MessagePortMain, "close">;
};

export const linkWorkerOnEveryLoad = (
  contents: Pick<WebContents, "on" | "off" | "postMessage"> & { isDestroyed?: () => boolean },
  worker: { postMessage: (message: unknown, transfer: MessagePortMain[]) => void },
  createChannel: () => ChannelPorts,
): (() => void) => {
  let previousRendererPort: Pick<MessagePortMain, "close"> | undefined;
  const link = (): void => {
    if (previousRendererPort) {
      previousRendererPort.close();
      (previousRendererPort as { __pochimailClosed?: boolean }).__pochimailClosed = true;
    }
    const { port1, port2 } = createChannel();
    previousRendererPort = port2;
    worker.postMessage({ type: "port" }, [port1]);
    contents.postMessage("worker-port", null, [port2]);
  };
  contents.on("did-finish-load", link);
  return () => {
    if (!contents.isDestroyed?.()) contents.off("did-finish-load", link);
  };
};
