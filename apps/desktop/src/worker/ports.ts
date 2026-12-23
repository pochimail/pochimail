type Port = { close: () => void };
type Parent<P extends Port> = {
  on: (event: "message", listener: (event: { data?: unknown; ports: P[] }) => void) => void;
};

export const acceptPorts = <P extends Port>(
  parent: Parent<P>,
  serve: (port: P) => (() => void) | undefined,
): void => {
  let current: { port: P; dispose: (() => void) | undefined } | undefined;
  parent.on("message", (event) => {
    if ((event.data as { type?: unknown } | null | undefined)?.type !== "port") return;
    const port = event.ports[0];
    if (port === undefined) return;
    current?.dispose?.();
    current?.port.close();
    current = { port, dispose: serve(port) };
  });
};
