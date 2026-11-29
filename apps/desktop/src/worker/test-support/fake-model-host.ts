import type { Classifier } from "@pochimail/classification/ports/classifier";
import {
  createFakeEmbedder,
  createFakeLlmProvider,
} from "@pochimail/classification/testing/fake-ai";
import type { MessagePortMain } from "electron";
import type { HostProcess } from "../../main/model-host-supervisor.ts";
import { type ModelHostEngine, serveModelHost } from "../../model-host/serve.ts";
import { fromDomPort } from "../../shared/ipc/transport.ts";

/** A model host process in memory: serves its engine on the port it is given, answers pings unless muted, dies on `kill`. */
export const createFakeHostFactory = (
  engineFor: (generation: number) => Classifier,
  extra?: (generation: number) => Pick<ModelHostEngine, "models">,
) => {
  const hosts: { kill: () => void; mute: () => void }[] = [];
  const fork = (): HostProcess => {
    const generation = hosts.length;
    const listeners = {
      message: [] as ((m: unknown) => void)[],
      exit: [] as ((c: number) => void)[],
    };
    let muted = false;
    let dead = false;
    let port: MessagePort | undefined;
    const host = {
      postMessage: (message: unknown, transfer?: MessagePortMain[]) => {
        const type = (message as { type: string }).type;
        if (type === "port") {
          port = transfer?.[0] as unknown as MessagePort;
          port.start();
          serveModelHost(fromDomPort(port), {
            classifier: engineFor(generation),
            llm: createFakeLlmProvider(),
            embedder: createFakeEmbedder(),
            ...extra?.(generation),
          });
        } else if (type === "ping" && !muted && !dead)
          for (const l of listeners.message) l({ type: "pong", n: (message as { n: number }).n });
      },
      on: ((event: "message" | "exit", listener: never) => {
        listeners[event].push(listener);
      }) as HostProcess["on"],
      kill: () => {
        if (dead) return;
        dead = true;
        port?.close();
        for (const l of listeners.exit) l(1);
      },
    };
    hosts.push({ kill: host.kill, mute: () => (muted = true) });
    return host;
  };
  return { fork, hosts };
};
