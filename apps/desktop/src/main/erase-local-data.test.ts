import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { finishPendingErase, restartApp, restartToErase } from "./erase-local-data.ts";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-erase-"));
  made.push(dir);
  return dir;
};

const ERASED = [
  "pochimail.db",
  "pochimail.db-wal",
  "pochimail.db-shm",
  "pochimail.db-journal",
  "db.key",
  "db.key.tmp",
  "db.key.plain",
  "db.key.plain.tmp",
  "storage-protection.json",
  "storage-protection.json.tmp",
  "secrets.json",
  "secrets.json.tmp",
  "update-preferences.json",
  "update-preferences.json.tmp",
  "reconnect-needed",
  "reconnect-needed.tmp",
  "cli.json",
  "cli.sock",
];

const profile = () => {
  const userData = tempDir();
  const outside = tempDir();
  for (const name of ERASED) writeFileSync(join(userData, name), "x");
  mkdirSync(join(userData, "models", "a-model"), { recursive: true });
  writeFileSync(join(userData, "models", "a-model", "weights.bin"), "x");
  mkdirSync(join(userData, "set-aside", "1"), { recursive: true });
  writeFileSync(join(userData, "set-aside", "1", "secrets.json"), "x");
  writeFileSync(join(outside, "invoice.pdf"), "saved");
  symlinkSync(outside, join(userData, "models", "linked"), "junction");
  mkdirSync(join(userData, "Pochimail"));
  writeFileSync(join(userData, "Pochimail", "statement.pdf"), "saved");
  writeFileSync(join(userData, "notes.txt"), "unrelated");
  return { userData, outside };
};

const run = (userData: string) => {
  const deps = {
    app: { getPath: () => userData, quit: vi.fn(), getPreferredSystemLanguages: () => ["en-US"] },
    dialog: { showErrorBox: vi.fn() },
    browser: { clearStorageData: vi.fn(async () => {}), clearCache: vi.fn(async () => {}) },
    vault: { eraseKey: vi.fn(async () => {}) },
    logger: { error: vi.fn() },
  };
  return { deps, done: finishPendingErase(deps) };
};

const confirm = (userData: string) =>
  restartToErase({ getPath: () => userData, relaunch: vi.fn(), quit: vi.fn() }, undefined);

describe("erasing what is kept on this computer", () => {
  // Guards: a normal start, with nothing confirmed, deleting anything at all.
  it("deletes nothing without the confirmed step", async () => {
    const { userData } = profile();
    const before = readdirSync(userData, { recursive: true }).sort();
    const { deps, done } = run(userData);
    expect(await done).toBe(true);
    expect(readdirSync(userData, { recursive: true }).sort()).toEqual(before);
    expect(deps.browser.clearStorageData).not.toHaveBeenCalled();
  });

  // Guards: a kept token, key or model after erasing, or a saved document or unrelated file lost with them.
  it("deletes the named files and nothing else", async () => {
    const { userData, outside } = profile();
    confirm(userData);
    const { deps, done } = run(userData);
    expect(await done).toBe(true);
    expect(readdirSync(userData, { recursive: true }).sort()).toEqual(
      ["Pochimail", join("Pochimail", "statement.pdf"), "notes.txt"].sort(),
    );
    expect(existsSync(join(outside, "invoice.pdf"))).toBe(true);
    expect(deps.browser.clearStorageData).toHaveBeenCalled();
    expect(deps.browser.clearCache).toHaveBeenCalled();
  });

  // Guards: a restart from a hidden launch's window coming back with no window.
  it.each([undefined, "/apps/Pochimail.AppImage"])("restarts with a window (%s)", (appImage) => {
    const argv = process.argv;
    process.argv = ["pochimail", "--lang=fr", "--background"];
    const relaunch = vi.fn();
    try {
      restartApp({ relaunch, quit: vi.fn() }, appImage);
    } finally {
      process.argv = argv;
    }
    expect(relaunch.mock.calls[0]?.[0].args).toEqual(["--lang=fr"]);
  });

  // Guards: the erase failure being reported by a dialog nobody can find on a Mac.
  it("shows the Dock icon before saying the erase failed", async () => {
    const { userData } = profile();
    confirm(userData);
    const order: string[] = [];
    const deps = {
      app: {
        getPath: () => userData,
        quit: vi.fn(),
        getPreferredSystemLanguages: () => ["en-US"],
        dock: { show: async () => void order.push("dock") },
      },
      dialog: { showErrorBox: () => void order.push("dialog") },
      browser: { clearStorageData: vi.fn(async () => {}), clearCache: vi.fn(async () => {}) },
      vault: { eraseKey: vi.fn(async () => Promise.reject(new Error("locked"))) },
      logger: { error: vi.fn() },
    };
    expect(await finishPendingErase(deps)).toBe(false);
    expect(order).toEqual(["dock", "dialog"]);
  });

  // Guards: the app running half erased, or never finishing, after a file could not be deleted.
  it("stops the start and retries next time when a delete fails", async () => {
    const userData = tempDir();
    mkdirSync(join(userData, "secrets.json"));
    confirm(userData);
    const first = run(userData);
    expect(await first.done).toBe(false);
    expect(first.deps.app.quit).toHaveBeenCalled();
    expect(first.deps.dialog.showErrorBox).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining(userData),
    );

    rmSync(join(userData, "secrets.json"), { recursive: true });
    expect(await run(userData).done).toBe(true);
    expect(readdirSync(userData)).toEqual([]);
  });

  // Guards: a Linux AppImage that quits to erase and never comes back.
  it("restarts an AppImage from the image file", () => {
    const relaunch = vi.fn();
    const userData = tempDir();
    restartToErase(
      { getPath: () => userData, relaunch, quit: vi.fn() },
      "/apps/Pochimail.AppImage",
    );
    expect(relaunch).toHaveBeenCalledWith(
      expect.objectContaining({ execPath: "/apps/Pochimail.AppImage" }),
    );
  });
});

describe("erasing the data key", () => {
  // Guards: the keychain item outliving an erase, or a failed removal passing for a finished one.
  it("removes it with the files, and stays pending when it cannot", async () => {
    const { userData } = profile();
    confirm(userData);
    const first = run(userData);
    first.deps.vault.eraseKey.mockRejectedValueOnce(new Error("locked"));
    expect(await first.done).toBe(false);
    expect(existsSync(join(userData, "erase.pending"))).toBe(true);
    const second = run(userData);
    expect(await second.done).toBe(true);
    expect(second.deps.vault.eraseKey).toHaveBeenCalledOnce();
    expect(existsSync(join(userData, "erase.pending"))).toBe(false);
  });
});
