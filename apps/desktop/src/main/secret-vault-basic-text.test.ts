import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLogger } from "@pochimail/logger/logger";
import { describe, expect, it, vi } from "vitest";
import { basicTextVault, fakeVault } from "#test-support/fake-key-vault.ts";
import { createSecretVault } from "./secret-vault.ts";
import { setAsidePassphraseData } from "./set-aside.ts";
import { createStorageGate } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";

const SECRET = "tok-s3cret-VALUE-9f1c";
const logger = createLogger({ sink: { write: () => undefined } });

const computer = (safeStorage: KeyVault = basicTextVault()) => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-basic-text-"));
  const file = (name: string) => join(directory, name);
  const wrapCalls = vi.spyOn(safeStorage, "encryptStringAsync");
  const launch = () => {
    setAsidePassphraseData(directory, logger);
    return {
      gate: createStorageGate({
        vault: safeStorage,
        platform: "linux",
        directory,
        databaseFile: file("pochimail.db"),
        logger,
      }),
      secrets: createSecretVault({
        vault: safeStorage,
        file: file("secrets.json"),
        platform: "linux",
      }),
    };
  };
  return { directory, file, launch, wrapCalls };
};
const everything = (directory: string) =>
  readdirSync(directory)
    .map((name) => readFileSync(join(directory, name), "utf8"))
    .join("\n");

describe("a Linux computer with no password manager", () => {
  // Guards: a sign-in token written to disk, or a sign-in that fails because it cannot be written.
  it("keeps sign-ins in memory only, so they end with the process", async () => {
    const { directory, launch, wrapCalls } = computer();
    const first = launch();
    expect(await first.gate.status()).toBe("ready");
    expect((await first.secrets.set("refresh-token", SECRET)).ok).toBe(true);
    expect(await first.secrets.get("refresh-token")).toEqual({ ok: true, value: SECRET });
    expect(everything(directory)).not.toContain(SECRET);
    expect(wrapCalls).not.toHaveBeenCalled();
    expect(await launch().secrets.get("refresh-token")).toEqual({ ok: true, value: null });

    await first.secrets.remove("refresh-token");
    expect(await first.secrets.get("refresh-token")).toEqual({ ok: true, value: null });
  });

  // Guards: tokens an earlier install left on disk being used or kept, with no word to the person.
  it("removes a token file left by the unprotected choice and asks to reconnect", async () => {
    const { file, launch } = computer();
    writeFileSync(file("storage-protection.json"), '{"mode":"unprotected"}');
    writeFileSync(file("db.key.plain"), "ab".repeat(32));
    writeFileSync(file("secrets.json"), '{"version":1,"entries":{"refresh-token":"djEw"}}');
    const { gate, secrets } = launch();
    expect(await gate.status()).toBe("ready");
    expect(existsSync(file("secrets.json"))).toBe(false);
    expect(existsSync(file("reconnect-needed"))).toBe(true);
    expect(await secrets.get("refresh-token")).toEqual({ ok: true, value: null });
  });

  // Guards: passphrase data deleted, opened, or asked about again.
  it("sets passphrase data aside and starts fresh with a reconnect line", async () => {
    const { file, launch } = computer();
    const old = {
      "storage-protection.json": '{"mode":"passphrase","salt":"00"}',
      "pochimail.db": "locked data",
      "secrets.json": '{"version":1,"entries":{"refresh-token":"pp1:x"}}',
    };
    for (const [name, content] of Object.entries(old)) writeFileSync(file(name), content);
    const { gate } = launch();
    expect(await gate.status()).toBe("ready");
    for (const [name, content] of Object.entries(old))
      expect(readFileSync(file(join("set-aside", "1", name)), "utf8")).toBe(content);
    expect(existsSync(file("pochimail.db"))).toBe(false);
    expect(existsSync(file("reconnect-needed"))).toBe(true);
  });
});

describe("a Linux computer with a password manager", () => {
  // Guards: an unprotected choice now backed by a keyring losing the sign-ins it stores.
  it("keeps the stored sign-ins of the unprotected choice", async () => {
    const { file, launch } = computer(
      fakeVault({ getSelectedStorageBackend: () => "gnome_libsecret" }),
    );
    writeFileSync(file("storage-protection.json"), '{"mode":"unprotected"}');
    writeFileSync(file("db.key.plain"), "ab".repeat(32));
    await launch().secrets.set("refresh-token", SECRET);
    const second = launch();
    expect(await second.gate.status()).toBe("ready");
    expect(await second.secrets.get("refresh-token")).toEqual({ ok: true, value: SECRET });
  });
});
