// Guards: a worker that serves the connect dead end instead of opening the database it was handed at startup.
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStorage } from "@pochimail/db/open-storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { realSavedPath } from "#main/saved-path.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

type WorkerPort = {
  postMessage: (message: unknown) => void;
  on: (event: "message", listener: (event: { data: unknown }) => void) => void;
  start: () => void;
  close: () => void;
};

const asWorkerPort = (port: MessagePort): WorkerPort => ({
  postMessage: (message) => port.postMessage(message),
  on: (event, listener) =>
    event === "message"
      ? port.addEventListener("message", (messageEvent) => listener({ data: messageEvent.data }))
      : port.addEventListener("close", () => listener({ data: undefined })),
  start: () => port.start(),
  close: () => port.close(),
});

const originalParentPort = process.parentPort;
const originalEnv = {
  POCHIMAIL_DEMO: process.env.POCHIMAIL_DEMO,
  TMPDIR: process.env.TMPDIR,
  POCHIMAIL_GOOGLE_CLIENT_ID: process.env.POCHIMAIL_GOOGLE_CLIENT_ID,
};
const dirs: string[] = [];

beforeEach(() => {
  vi.resetModules();
  delete process.env.POCHIMAIL_DEMO;
  delete process.env.POCHIMAIL_GOOGLE_CLIENT_ID;
});

afterEach(() => {
  process.parentPort = originalParentPort;
  for (const [name, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const boot = async (databasePath: string, key: Buffer | undefined) => {
  const parent = Object.assign(new EventEmitter(), {
    postMessage: (message: unknown) => void sent.push(message),
  });
  const sent: unknown[] = [];
  process.parentPort = parent as never;
  await import("./worker.ts");

  const secrets = new MessageChannel();
  secrets.port1.start();
  parent.emit("message", {
    data: {
      type: "start",
      databasePath,
      ...(key === undefined ? {} : { databaseKey: new Uint8Array(key) }),
    },
    ports: [asWorkerPort(secrets.port1)],
  });

  const rpc = new MessageChannel();
  const client = createRpcClient(fromDomPort(rpc.port1));
  rpc.port1.start();
  parent.emit("message", { data: { type: "port" }, ports: [asWorkerPort(rpc.port2)] });
  return {
    client,
    sent,
    close: () => {
      parent.emit("message", { data: { type: "shutdown" }, ports: [] });
      rpc.port1.close();
      rpc.port2.close();
      secrets.port1.close();
      secrets.port2.close();
    },
  };
};

const tempDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-entry-"));
  dirs.push(dir);
  return dir;
};

describe("worker entry", () => {
  // Guards: the connect handler being registered before the store exists, which answered storage-unavailable on a click.
  it("opens the handed database and reaches the real connect handler", async () => {
    const databasePath = join(tempDir(), "pochimail.db");
    const key = randomBytes(32);
    const { client, close } = await boot(databasePath, key);

    expect(await client.call("accounts.connect", { provider: "google" })).toEqual({
      status: "failed",
      reason: "not-configured",
    });

    const storage = openStorage(databasePath, key);
    if (!storage.ok) throw storage.error;
    try {
      expect(
        storage.value.reader.prepare("SELECT count(*) AS n FROM sqlite_master").get(),
      ).toMatchObject({ n: expect.any(Number) });
      expect(Number(storage.value.reader.pragma("user_version", { simple: true }))).toBeGreaterThan(
        0,
      );
    } finally {
      storage.value.close();
    }
    close();
  });

  // Guards: main killing the worker while the database handle is still open (or never learning it was released).
  it("tells main when a shutdown has released the database", async () => {
    const { client, sent, close } = await boot(join(tempDir(), "pochimail.db"), randomBytes(32));
    await client.call("accounts.connect", { provider: "google" });
    const closing = () =>
      sent.filter((message) => (message as { type: string }).type !== "os-scope");
    expect(closing()).toEqual([]);
    close();
    await vi.waitFor(() => expect(closing()).toEqual([{ type: "database-closed" }]));
  });

  // Guards: main waiting out the whole grace period on a worker that has no database open.
  it("tells main at once when a shutdown finds no database open", async () => {
    const { client, sent, close } = await boot(tempDir(), randomBytes(32));
    await client.call("accounts.connect", { provider: "google" });
    close();
    await vi.waitFor(() => expect(sent).toEqual([{ type: "database-closed" }]));
  });

  // Guards: a damaged database passing for a new install, or being replaced without being asked.
  it("says a database it cannot read is damaged, and leaves the file as it was", async () => {
    const databasePath = join(tempDir(), "pochimail.db");
    const bytes = randomBytes(8192);
    writeFileSync(databasePath, bytes);
    const { client, close } = await boot(databasePath, randomBytes(32));

    expect(await client.call("storage.state")).toEqual({ damaged: true });
    expect(readFileSync(databasePath)).toEqual(bytes);
    close();
  });

  // Guards: a genuinely unusable database still gets a clear, closed failure.
  it("answers storage-unavailable when the handed path cannot be opened", async () => {
    const databasePath = tempDir();
    const { client, close } = await boot(databasePath, randomBytes(32));

    expect(await client.call("accounts.connect", { provider: "google" })).toEqual({
      status: "failed",
      reason: "storage-unavailable",
    });
    expect(await client.call("storage.state")).toEqual({ damaged: false });
    close();
  });

  // Guards: a worker with no key serving made-up data, or throwing on a read instead of answering empty.
  it("without a database key answers every read empty and says storage is unavailable", async () => {
    const { client, close } = await boot(join(tempDir(), "pochimail.db"), undefined);
    expect(await client.call("accounts.connect", { provider: "google" })).toEqual({
      status: "failed",
      reason: "storage-unavailable",
    });
    expect(await client.call("app.state")).toEqual({
      status: "locked",
      hasConnectedAccount: false,
      needsReauth: [],
    });
    expect(await client.call("accounts.list")).toEqual([]);
    expect(await client.call("overview.get", {})).toMatchObject({ scanned: 0 });
    expect(await client.call("mailbox.topics", { accountIds: [] })).toEqual([]);
    expect(await client.call("scan.status", { accountIds: [] })).toEqual([]);
    expect(await client.call("digest.get", {})).toMatchObject({ ready: false });
    expect(await client.call("settings.get")).toMatchObject({ notifications: true });
    expect(Object.values(await client.call("mailbox.types", { accountIds: [] }))).toEqual([
      0, 0, 0, 0, 0,
    ]);
    close();
  });

  // Guards: a message main sends (model host state, power) crashing the worker or leaving a scan with no model.
  it("takes main's model-host and power messages without failing", async () => {
    const parent = Object.assign(new EventEmitter(), { postMessage: () => undefined });
    process.parentPort = parent as never;
    await import("./worker.ts");
    expect(() => {
      parent.emit("message", { data: { type: "model-host-unavailable" }, ports: [] });
      parent.emit("message", { data: { type: "power", onBattery: true }, ports: [] });
      parent.emit("message", { data: { type: "model-port" }, ports: [] });
      const model = new MessageChannel();
      parent.emit("message", { data: { type: "model-port" }, ports: [asWorkerPort(model.port1)] });
      parent.emit("message", { data: { type: "shutdown" }, ports: [] });
      model.port1.close();
      model.port2.close();
    }).not.toThrow();
  });

  // Guards: the demo build serving the empty answers instead of its fixture mailbox.
  it("serves the fixture mailbox in demo mode", async () => {
    process.env.POCHIMAIL_DEMO = "small";
    process.env.POCHIMAIL_DEMO_FIRST_RUN = "1";
    const { client, close } = await boot(join(tempDir(), "pochimail.db"), randomBytes(32));
    expect(await client.call("accounts.list")).toEqual([]);
    expect(await client.call("storage.state")).toEqual({ damaged: false });
    // Guards: the demo reading mail at launch before anyone connected, so the first check is over before a screen can show it.
    expect(await client.call("sync.now", {})).toEqual({ results: [] });
    const connected = await client.call("accounts.connect", { provider: "google" });
    expect(connected.status).toBe("connected");
    expect((await client.call("accounts.list")).length).toBeGreaterThan(0);
    expect((await client.call("sync.now", {})).results.length).toBeGreaterThan(0);
    delete process.env.POCHIMAIL_DEMO_FIRST_RUN;
    close();
  });

  // Guards: Open in Gmail doing nothing in the demo because main was never told which accounts are connected, or keeping one that was removed.
  it("tells main which demo accounts are connected", async () => {
    process.env.POCHIMAIL_DEMO = "small";
    process.env.POCHIMAIL_DEMO_FIRST_RUN = "1";
    const { client, sent, close } = await boot(join(tempDir(), "pochimail.db"), randomBytes(32));
    const connectedInMain = () => sent.at(-1);
    const listed = async () => ({
      type: "os-scope",
      folders: [expect.stringContaining("pochimail-demo-")],
      gmailAccounts: (await client.call("accounts.list"))
        .filter((account) => account.provider === "google")
        .map((account) => account.displayName),
    });
    expect(await client.call("accounts.list")).toEqual([]);
    expect(connectedInMain()).toEqual(await listed());
    await client.call("accounts.connect", { provider: "google" });
    expect(connectedInMain()).toEqual(await listed());
    const [first] = await client.call("accounts.list");
    await client.call("accounts.remove", { accountId: first?.id ?? "" });
    expect(connectedInMain()).toEqual(await listed());
    delete process.env.POCHIMAIL_DEMO_FIRST_RUN;
    close();
  });

  // Guards: Show in folder doing nothing in the demo because its saved documents are not real files in a folder main was told about.
  it("keeps every saved demo document where main can show it", async () => {
    process.env.POCHIMAIL_DEMO = "small";
    process.env.TMPDIR = tempDir();
    const { client, sent, close } = await boot(join(tempDir(), "pochimail.db"), randomBytes(32));
    const accountIds = (await client.call("accounts.list")).map((account) => account.id);
    const shown = async () => {
      const { files } = await client.call("documents.files", { accountIds });
      const { folders } = sent.at(-1) as { folders: string[] };
      const paths = files.flatMap((file) => file.path ?? []);
      await Promise.all(paths.map((path) => realSavedPath(folders, path)));
      return paths.length;
    };
    const seeded = await shown();
    expect(seeded).toBeGreaterThan(0);
    await client.call("documents.chooseFolder", { kind: null });
    await client.call("documents.save", { accountIds });
    expect(await shown()).toBeGreaterThan(seeded);
    close();
  });

  // Guards: a failed storage open reporting app.state as ready/empty instead of locked.
  it("reports app.state as locked when storage cannot be opened", async () => {
    const dir = tempDir();
    const { client, close } = await boot(dir, randomBytes(32));
    expect(await client.call("app.state")).toEqual({
      status: "locked",
      hasConnectedAccount: false,
      needsReauth: [],
    });
    expect(await client.call("accounts.connect", { provider: "google" })).toEqual({
      status: "failed",
      reason: "storage-unavailable",
    });
    close();
  });
});
