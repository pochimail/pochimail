import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import { z } from "zod";
import { createFolderPicker } from "#shared/ipc/folder-picker.ts";
import { createBrowserOpener, createEmailApps, type EmailApps } from "#shared/ipc/open-browser.ts";
import { createSecretsClient, type ProtectionState } from "#shared/ipc/secrets.ts";
import type { Transport } from "#shared/ipc/transport.ts";

const startSchema = z.object({
  type: z.literal("start"),
  databasePath: z.string().min(1),
  appVersion: z.string().min(1),
  databaseKey: z.instanceof(Uint8Array).optional(),
});

export type WorkerStart = {
  readonly databasePath: string;
  readonly appVersion: string;
  databaseKey: Buffer | undefined;
  secrets: SecretStore & { protection: () => Promise<ProtectionState> };
  openBrowser: (url: string) => Promise<void>;
  chooseFolder: () => Promise<string | null>;
  emailApps: EmailApps;
};

type SecretsPort = {
  postMessage: (message: unknown) => void;
  on: (event: "message", listener: (event: { data: unknown }) => void) => void;
  start: () => void;
};

type WorkerTransport = Pick<Transport, "post" | "onMessage">;

const createWorkerSecretStore = (transport: WorkerTransport, timeoutMs?: number) => {
  const client = createSecretsClient(transport, timeoutMs);
  return client;
};

export const acceptStart = (
  parent: {
    on: (
      event: "message",
      listener: (event: { data: unknown; ports: SecretsPort[] }) => void,
    ) => void;
  },
  onStart: (start: WorkerStart) => void,
): void => {
  parent.on("message", (event) => {
    const parsed = startSchema.safeParse(event.data);
    const port = event.ports[0];
    if (!parsed.success || port === undefined) return;
    const transport: WorkerTransport = {
      post: (message) => port.postMessage(message),
      onMessage: (handler) => port.on("message", (messageEvent) => handler(messageEvent.data)),
    };
    port.start();
    onStart({
      databasePath: parsed.data.databasePath,
      appVersion: parsed.data.appVersion,
      databaseKey:
        parsed.data.databaseKey === undefined
          ? undefined
          : Buffer.from(
              parsed.data.databaseKey.buffer,
              parsed.data.databaseKey.byteOffset,
              parsed.data.databaseKey.byteLength,
            ),
      secrets: createWorkerSecretStore(transport),
      openBrowser: createBrowserOpener(transport),
      chooseFolder: createFolderPicker(transport),
      emailApps: createEmailApps(transport),
    });
  });
};
